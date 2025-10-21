// 文件传输控制器
import { EventEmitter } from 'events';
import { createReadStream, createWriteStream, promises as fs } from 'fs';
import { pipeline } from 'stream/promises';
import { Transform } from 'stream';
import * as path from 'path';
import { ITransferController } from '@/interfaces/services';
import { FileTransfer } from '@/types';
import { RepositoryFactory } from '@/repositories';
import { logger, formatBytes } from '@/utils';

export interface TransferProgress {
  transferId: string;
  bytesTransferred: number;
  totalBytes: number;
  progress: number;
  speed: number; // bytes per second
  estimatedTimeRemaining: number; // seconds
  status: 'pending' | 'in_progress' | 'paused' | 'completed' | 'failed' | 'cancelled';
}

export interface TransferOptions {
  rateLimit?: number; // bytes per second, 0 = unlimited
  chunkSize?: number; // bytes
  timeout?: number; // milliseconds
  retryAttempts?: number;
  checksumValidation?: boolean;
}

export class TransferController extends EventEmitter implements ITransferController {
  private activeTransfers = new Map<string, TransferProgress>();
  private transferStreams = new Map<string, NodeJS.ReadableStream | NodeJS.WritableStream>();
  private rateLimiters = new Map<string, RateLimiter>();
  private fileTransferRepository = RepositoryFactory.getFileTransferRepository();

  constructor() {
    super();
    this.setupCleanupInterval();
  }

  /**
   * 开始文件传输
   */
  async startTransfer(transfer: FileTransfer, options: TransferOptions = {}): Promise<void> {
    try {
      logger.info('开始文件传输', {
        transferId: transfer.id,
        direction: transfer.direction,
        filePath: transfer.filePath,
        clientId: transfer.clientId
      });

      // 检查传输是否已存在
      if (this.activeTransfers.has(transfer.id)) {
        throw new Error('传输任务已存在');
      }

      // 初始化传输进度
      const progress: TransferProgress = {
        transferId: transfer.id,
        bytesTransferred: 0,
        totalBytes: 0,
        progress: 0,
        speed: 0,
        estimatedTimeRemaining: 0,
        status: 'pending'
      };

      this.activeTransfers.set(transfer.id, progress);

      // 更新数据库状态
      await this.fileTransferRepository.startTransfer(transfer.id);

      // 根据传输方向执行不同逻辑
      if (transfer.direction === 'upload') {
        await this.handleUpload(transfer, options);
      } else {
        await this.handleDownload(transfer, options);
      }

    } catch (error) {
      logger.error('开始传输失败:', error);
      await this.handleTransferError(transfer.id, error as Error);
      throw error;
    }
  }

  /**
   * 暂停传输
   */
  async pauseTransfer(transferId: string): Promise<void> {
    try {
      const progress = this.activeTransfers.get(transferId);
      if (!progress) {
        throw new Error('传输任务不存在');
      }

      if (progress.status !== 'in_progress') {
        throw new Error('只能暂停进行中的传输');
      }

      progress.status = 'paused';
      
      // 暂停流
      const stream = this.transferStreams.get(transferId);
      if (stream && 'pause' in stream) {
        (stream as any).pause();
      }

      logger.info('传输已暂停', { transferId });
      this.emit('transferPaused', { transferId, progress });

    } catch (error) {
      logger.error('暂停传输失败:', error);
      throw error;
    }
  }

  /**
   * 恢复传输
   */
  async resumeTransfer(transferId: string): Promise<void> {
    try {
      const progress = this.activeTransfers.get(transferId);
      if (!progress) {
        throw new Error('传输任务不存在');
      }

      if (progress.status !== 'paused') {
        throw new Error('只能恢复暂停的传输');
      }

      progress.status = 'in_progress';
      
      // 恢复流
      const stream = this.transferStreams.get(transferId);
      if (stream && 'resume' in stream) {
        (stream as any).resume();
      }

      logger.info('传输已恢复', { transferId });
      this.emit('transferResumed', { transferId, progress });

    } catch (error) {
      logger.error('恢复传输失败:', error);
      throw error;
    }
  }

  /**
   * 取消传输
   */
  async cancelTransfer(transferId: string): Promise<void> {
    try {
      const progress = this.activeTransfers.get(transferId);
      if (!progress) {
        throw new Error('传输任务不存在');
      }

      progress.status = 'cancelled';
      
      // 停止流
      const stream = this.transferStreams.get(transferId);
      if (stream) {
        if ('destroy' in stream) {
          (stream as any).destroy();
        }
        this.transferStreams.delete(transferId);
      }

      // 清理速率限制器
      this.rateLimiters.delete(transferId);

      // 更新数据库
      await this.fileTransferRepository.failTransfer(transferId, '用户取消传输');

      this.activeTransfers.delete(transferId);

      logger.info('传输已取消', { transferId });
      this.emit('transferCancelled', { transferId });

    } catch (error) {
      logger.error('取消传输失败:', error);
      throw error;
    }
  }

  /**
   * 获取传输进度
   */
  async getTransferProgress(transferId: string): Promise<number> {
    const progress = this.activeTransfers.get(transferId);
    return progress ? progress.progress : 0;
  }

  /**
   * 设置传输速率限制
   */
  async setRateLimit(transferId: string, rateLimit: number): Promise<void> {
    try {
      let rateLimiter = this.rateLimiters.get(transferId);
      
      if (!rateLimiter) {
        rateLimiter = new RateLimiter(rateLimit);
        this.rateLimiters.set(transferId, rateLimiter);
      } else {
        rateLimiter.setRate(rateLimit);
      }

      logger.info('传输速率限制已设置', { 
        transferId, 
        rateLimit: formatBytes(rateLimit) + '/s' 
      });

    } catch (error) {
      logger.error('设置速率限制失败:', error);
      throw error;
    }
  }

  /**
   * 处理文件上传
   */
  private async handleUpload(transfer: FileTransfer, options: TransferOptions): Promise<void> {
    const progress = this.activeTransfers.get(transfer.id)!;
    progress.status = 'in_progress';

    try {
      // 创建写入流
      const writeStream = createWriteStream(transfer.filePath);
      this.transferStreams.set(transfer.id, writeStream);

      // 创建进度跟踪流
      const progressStream = this.createProgressStream(transfer.id, options);

      // 设置速率限制
      if (options.rateLimit && options.rateLimit > 0) {
        await this.setRateLimit(transfer.id, options.rateLimit);
      }

      // 这里需要从FTP数据连接读取数据
      // 实际实现中需要与FTP服务器集成
      
      writeStream.on('finish', async () => {
        await this.handleTransferComplete(transfer.id);
      });

      writeStream.on('error', async (error) => {
        await this.handleTransferError(transfer.id, error);
      });

      this.emit('transferStarted', { transferId: transfer.id, direction: 'upload' });

    } catch (error) {
      await this.handleTransferError(transfer.id, error as Error);
    }
  }

  /**
   * 处理文件下载
   */
  private async handleDownload(transfer: FileTransfer, options: TransferOptions): Promise<void> {
    const progress = this.activeTransfers.get(transfer.id)!;
    progress.status = 'in_progress';

    try {
      // 检查文件是否存在
      const stats = await fs.stat(transfer.filePath);
      progress.totalBytes = stats.size;

      // 创建读取流
      const readStream = createReadStream(transfer.filePath);
      this.transferStreams.set(transfer.id, readStream);

      // 创建进度跟踪流
      const progressStream = this.createProgressStream(transfer.id, options);

      // 设置速率限制
      if (options.rateLimit && options.rateLimit > 0) {
        await this.setRateLimit(transfer.id, options.rateLimit);
      }

      // 创建传输管道
      await pipeline(
        readStream,
        progressStream,
        // 这里需要连接到FTP数据连接
        // 实际实现中需要与FTP服务器集成
      );

      await this.handleTransferComplete(transfer.id);

    } catch (error) {
      await this.handleTransferError(transfer.id, error as Error);
    }
  }

  /**
   * 创建进度跟踪流
   */
  private createProgressStream(transferId: string, options: TransferOptions): Transform {
    const progress = this.activeTransfers.get(transferId)!;
    const rateLimiter = this.rateLimiters.get(transferId);
    const fileTransferRepository = this.fileTransferRepository;
    
    let lastUpdateTime = Date.now();
    let lastBytes = 0;

    return new Transform({
      transform(chunk: Buffer, encoding, callback) {
        const now = Date.now();
        progress.bytesTransferred += chunk.length;

        // 计算传输速度
        const timeDiff = (now - lastUpdateTime) / 1000;
        if (timeDiff >= 1) { // 每秒更新一次速度
          const bytesDiff = progress.bytesTransferred - lastBytes;
          progress.speed = bytesDiff / timeDiff;
          
          lastUpdateTime = now;
          lastBytes = progress.bytesTransferred;

          // 计算进度和剩余时间
          if (progress.totalBytes > 0) {
            progress.progress = Math.round((progress.bytesTransferred / progress.totalBytes) * 100);
            
            if (progress.speed > 0) {
              const remainingBytes = progress.totalBytes - progress.bytesTransferred;
              progress.estimatedTimeRemaining = Math.round(remainingBytes / progress.speed);
            }
          }

          // 发送进度事件
          this.emit('transferProgress', {
            transferId,
            progress: { ...progress }
          });

          // 更新数据库
          fileTransferRepository.updateProgress(
            transferId,
            progress.progress,
            progress.bytesTransferred,
            progress.speed
          ).catch((error: any) => {
            logger.error('更新传输进度失败:', error);
          });
        }

        // 应用速率限制
        if (rateLimiter) {
          rateLimiter.consume(chunk.length).then(() => {
            callback(null, chunk);
          }).catch(() => {
            // 速率限制，延迟处理
            setTimeout(() => callback(null, chunk), 10);
          });
        } else {
          callback(null, chunk);
        }
      }
    });
  }

  /**
   * 处理传输完成
   */
  private async handleTransferComplete(transferId: string): Promise<void> {
    try {
      const progress = this.activeTransfers.get(transferId);
      if (!progress) return;

      progress.status = 'completed';
      progress.progress = 100;

      // 更新数据库
      await this.fileTransferRepository.completeTransfer(transferId);

      // 清理资源
      this.transferStreams.delete(transferId);
      this.rateLimiters.delete(transferId);
      this.activeTransfers.delete(transferId);

      logger.info('文件传输完成', {
        transferId,
        bytesTransferred: formatBytes(progress.bytesTransferred),
        averageSpeed: formatBytes(progress.speed) + '/s'
      });

      this.emit('transferCompleted', { transferId, progress });

    } catch (error) {
      logger.error('处理传输完成失败:', error);
    }
  }

  /**
   * 处理传输错误
   */
  private async handleTransferError(transferId: string, error: Error): Promise<void> {
    try {
      const progress = this.activeTransfers.get(transferId);
      if (progress) {
        progress.status = 'failed';
      }

      // 更新数据库
      await this.fileTransferRepository.failTransfer(transferId, error.message);

      // 清理资源
      this.transferStreams.delete(transferId);
      this.rateLimiters.delete(transferId);
      this.activeTransfers.delete(transferId);

      logger.error('文件传输失败', { transferId, error: error.message });

      this.emit('transferFailed', { transferId, error: error.message });

    } catch (dbError) {
      logger.error('处理传输错误失败:', dbError);
    }
  }

  /**
   * 获取所有活动传输
   */
  getActiveTransfers(): TransferProgress[] {
    return Array.from(this.activeTransfers.values());
  }

  /**
   * 获取传输统计信息
   */
  getTransferStats(): {
    activeTransfers: number;
    totalBytesTransferred: number;
    averageSpeed: number;
  } {
    const transfers = this.getActiveTransfers();
    const totalBytes = transfers.reduce((sum, t) => sum + t.bytesTransferred, 0);
    const averageSpeed = transfers.length > 0 
      ? transfers.reduce((sum, t) => sum + t.speed, 0) / transfers.length 
      : 0;

    return {
      activeTransfers: transfers.length,
      totalBytesTransferred: totalBytes,
      averageSpeed
    };
  }

  /**
   * 设置清理定时器
   */
  private setupCleanupInterval(): void {
    setInterval(() => {
      this.cleanupCompletedTransfers();
    }, 60000); // 每分钟清理一次
  }

  /**
   * 清理已完成的传输
   */
  private cleanupCompletedTransfers(): void {
    const now = Date.now();
    const maxAge = 5 * 60 * 1000; // 5分钟

    for (const [transferId, progress] of this.activeTransfers) {
      if (progress.status === 'completed' || progress.status === 'failed') {
        // 这里需要检查传输的创建时间，暂时跳过
        // 实际实现中应该记录传输开始时间
      }
    }
  }
}

/**
 * 速率限制器
 */
class RateLimiter {
  private rate: number; // bytes per second
  private tokens: number;
  private lastRefill: number;
  private capacity: number;

  constructor(rate: number) {
    this.rate = rate;
    this.capacity = rate; // 1秒的容量
    this.tokens = this.capacity;
    this.lastRefill = Date.now();
  }

  /**
   * 设置速率
   */
  setRate(rate: number): void {
    this.rate = rate;
    this.capacity = rate;
  }

  /**
   * 消费令牌
   */
  async consume(bytes: number): Promise<void> {
    if (this.rate <= 0) {
      return; // 无限制
    }

    this.refillTokens();

    if (this.tokens >= bytes) {
      this.tokens -= bytes;
      return;
    }

    // 需要等待
    const waitTime = ((bytes - this.tokens) / this.rate) * 1000;
    await new Promise(resolve => setTimeout(resolve, waitTime));
    
    this.refillTokens();
    this.tokens = Math.max(0, this.tokens - bytes);
  }

  /**
   * 补充令牌
   */
  private refillTokens(): void {
    const now = Date.now();
    const timePassed = (now - this.lastRefill) / 1000;
    const tokensToAdd = timePassed * this.rate;
    
    this.tokens = Math.min(this.capacity, this.tokens + tokensToAdd);
    this.lastRefill = now;
  }
}