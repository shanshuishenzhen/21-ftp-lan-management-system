// 传输队列和速率控制管理器
import { EventEmitter } from 'events';
import { FileTransfer } from '@/types';
import { TransferController, TransferOptions } from './transfer-controller';
import { RepositoryFactory } from '@/repositories';
import { logger, formatBytes } from '@/utils';

export interface QueuedTransfer {
  transfer: FileTransfer;
  options: TransferOptions;
  priority: number;
  queuedAt: Date;
  retryCount: number;
  maxRetries: number;
}

export interface BandwidthAllocation {
  clientId: string;
  allocatedBandwidth: number; // bytes per second
  usedBandwidth: number;
  priority: number;
}

export interface QueueStats {
  totalQueued: number;
  totalActive: number;
  totalCompleted: number;
  totalFailed: number;
  averageWaitTime: number;
  totalBandwidthUsed: number;
  availableBandwidth: number;
}

export class TransferQueueManager extends EventEmitter {
  private transferQueue: QueuedTransfer[] = [];
  private activeTransfers = new Map<string, QueuedTransfer>();
  private transferController: TransferController;
  private fileTransferRepository = RepositoryFactory.getFileTransferRepository();
  
  // 带宽管理
  private totalBandwidth: number; // bytes per second
  private bandwidthAllocations = new Map<string, BandwidthAllocation>();
  private globalRateLimit: number = 0; // 0 = unlimited
  
  // 队列配置
  private maxConcurrentTransfers: number = 5;
  private maxQueueSize: number = 100;
  private processingInterval: NodeJS.Timeout | null = null;

  constructor(totalBandwidth: number = 0) {
    super();
    this.totalBandwidth = totalBandwidth;
    this.transferController = new TransferController();
    this.setupTransferControllerEvents();
    this.startQueueProcessor();
  }

  /**
   * 添加传输到队列
   */
  async enqueueTransfer(
    transfer: FileTransfer, 
    options: TransferOptions = {}, 
    priority: number = 5
  ): Promise<void> {
    try {
      // 检查队列大小限制
      if (this.transferQueue.length >= this.maxQueueSize) {
        throw new Error('传输队列已满');
      }

      // 检查是否已在队列中
      const existingIndex = this.transferQueue.findIndex(qt => qt.transfer.id === transfer.id);
      if (existingIndex >= 0) {
        throw new Error('传输任务已在队列中');
      }

      // 检查是否正在传输
      if (this.activeTransfers.has(transfer.id)) {
        throw new Error('传输任务正在进行中');
      }

      // 应用客户端速率限制
      const clientBandwidth = this.getBandwidthAllocation(transfer.clientId);
      if (clientBandwidth && clientBandwidth.allocatedBandwidth > 0) {
        options.rateLimit = Math.min(
          options.rateLimit || clientBandwidth.allocatedBandwidth,
          clientBandwidth.allocatedBandwidth
        );
      }

      // 应用全局速率限制
      if (this.globalRateLimit > 0) {
        options.rateLimit = Math.min(
          options.rateLimit || this.globalRateLimit,
          this.globalRateLimit
        );
      }

      const queuedTransfer: QueuedTransfer = {
        transfer,
        options,
        priority,
        queuedAt: new Date(),
        retryCount: 0,
        maxRetries: options.retryAttempts || 3
      };

      // 按优先级插入队列
      this.insertByPriority(queuedTransfer);

      logger.info('传输任务已加入队列', {
        transferId: transfer.id,
        priority,
        queuePosition: this.transferQueue.length,
        rateLimit: options.rateLimit ? formatBytes(options.rateLimit) + '/s' : 'unlimited'
      });

      this.emit('transferQueued', {
        transferId: transfer.id,
        queuePosition: this.transferQueue.length,
        estimatedWaitTime: this.calculateEstimatedWaitTime()
      });

    } catch (error) {
      logger.error('添加传输到队列失败:', error);
      throw error;
    }
  }

  /**
   * 从队列中移除传输
   */
  async dequeueTransfer(transferId: string): Promise<boolean> {
    try {
      // 从队列中移除
      const queueIndex = this.transferQueue.findIndex(qt => qt.transfer.id === transferId);
      if (queueIndex >= 0) {
        this.transferQueue.splice(queueIndex, 1);
        logger.info('传输任务已从队列移除', { transferId });
        this.emit('transferDequeued', { transferId });
        return true;
      }

      // 取消活动传输
      if (this.activeTransfers.has(transferId)) {
        await this.transferController.cancelTransfer(transferId);
        this.activeTransfers.delete(transferId);
        return true;
      }

      return false;
    } catch (error) {
      logger.error('从队列移除传输失败:', error);
      throw error;
    }
  }

  /**
   * 设置客户端带宽分配
   */
  setBandwidthAllocation(clientId: string, bandwidth: number, priority: number = 5): void {
    const allocation: BandwidthAllocation = {
      clientId,
      allocatedBandwidth: bandwidth,
      usedBandwidth: 0,
      priority
    };

    this.bandwidthAllocations.set(clientId, allocation);

    logger.info('客户端带宽分配已设置', {
      clientId,
      bandwidth: formatBytes(bandwidth) + '/s',
      priority
    });

    this.emit('bandwidthAllocated', { clientId, bandwidth, priority });

    // 重新计算活动传输的速率限制
    this.recalculateActiveTransferRates();
  }

  /**
   * 移除客户端带宽分配
   */
  removeBandwidthAllocation(clientId: string): void {
    this.bandwidthAllocations.delete(clientId);
    logger.info('客户端带宽分配已移除', { clientId });
    this.emit('bandwidthDeallocated', { clientId });
  }

  /**
   * 设置全局速率限制
   */
  setGlobalRateLimit(rateLimit: number): void {
    this.globalRateLimit = rateLimit;
    logger.info('全局速率限制已设置', { 
      rateLimit: formatBytes(rateLimit) + '/s' 
    });

    // 重新计算活动传输的速率限制
    this.recalculateActiveTransferRates();
  }

  /**
   * 设置最大并发传输数
   */
  setMaxConcurrentTransfers(max: number): void {
    this.maxConcurrentTransfers = max;
    logger.info('最大并发传输数已设置', { max });
  }

  /**
   * 获取队列统计信息
   */
  getQueueStats(): QueueStats {
    const totalBandwidthUsed = Array.from(this.bandwidthAllocations.values())
      .reduce((sum, allocation) => sum + allocation.usedBandwidth, 0);

    const completedTransfers = this.getCompletedTransfersCount();
    const failedTransfers = this.getFailedTransfersCount();

    return {
      totalQueued: this.transferQueue.length,
      totalActive: this.activeTransfers.size,
      totalCompleted: completedTransfers,
      totalFailed: failedTransfers,
      averageWaitTime: this.calculateAverageWaitTime(),
      totalBandwidthUsed,
      availableBandwidth: Math.max(0, this.totalBandwidth - totalBandwidthUsed)
    };
  }

  /**
   * 获取队列中的传输列表
   */
  getQueuedTransfers(): QueuedTransfer[] {
    return [...this.transferQueue];
  }

  /**
   * 获取活动传输列表
   */
  getActiveTransfers(): QueuedTransfer[] {
    return Array.from(this.activeTransfers.values());
  }

  /**
   * 暂停队列处理
   */
  pauseQueue(): void {
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
      this.processingInterval = null;
      logger.info('传输队列处理已暂停');
      this.emit('queuePaused');
    }
  }

  /**
   * 恢复队列处理
   */
  resumeQueue(): void {
    if (!this.processingInterval) {
      this.startQueueProcessor();
      logger.info('传输队列处理已恢复');
      this.emit('queueResumed');
    }
  }

  /**
   * 清空队列
   */
  clearQueue(): void {
    const queuedCount = this.transferQueue.length;
    this.transferQueue = [];
    
    logger.info('传输队列已清空', { clearedCount: queuedCount });
    this.emit('queueCleared', { clearedCount: queuedCount });
  }

  /**
   * 按优先级插入队列
   */
  private insertByPriority(queuedTransfer: QueuedTransfer): void {
    let insertIndex = this.transferQueue.length;
    
    // 找到合适的插入位置（优先级高的在前面）
    for (let i = 0; i < this.transferQueue.length; i++) {
      if (queuedTransfer.priority > this.transferQueue[i].priority) {
        insertIndex = i;
        break;
      }
    }

    this.transferQueue.splice(insertIndex, 0, queuedTransfer);
  }

  /**
   * 启动队列处理器
   */
  private startQueueProcessor(): void {
    this.processingInterval = setInterval(() => {
      this.processQueue();
    }, 1000); // 每秒检查一次队列
  }

  /**
   * 处理队列
   */
  private async processQueue(): Promise<void> {
    try {
      // 检查是否可以启动新的传输
      if (this.activeTransfers.size >= this.maxConcurrentTransfers) {
        return;
      }

      // 检查是否有可用带宽
      if (!this.hasAvailableBandwidth()) {
        return;
      }

      // 获取下一个传输任务
      const nextTransfer = this.getNextTransfer();
      if (!nextTransfer) {
        return;
      }

      // 从队列中移除
      const index = this.transferQueue.indexOf(nextTransfer);
      this.transferQueue.splice(index, 1);

      // 添加到活动传输
      this.activeTransfers.set(nextTransfer.transfer.id, nextTransfer);

      // 更新带宽使用
      this.updateBandwidthUsage(nextTransfer.transfer.clientId, nextTransfer.options.rateLimit || 0);

      // 启动传输
      await this.transferController.startTransfer(nextTransfer.transfer, nextTransfer.options);

      logger.info('传输任务已启动', {
        transferId: nextTransfer.transfer.id,
        waitTime: Date.now() - nextTransfer.queuedAt.getTime()
      });

    } catch (error) {
      logger.error('处理传输队列失败:', error);
    }
  }

  /**
   * 获取下一个传输任务
   */
  private getNextTransfer(): QueuedTransfer | null {
    if (this.transferQueue.length === 0) {
      return null;
    }

    // 按优先级和等待时间选择
    return this.transferQueue.reduce((best, current) => {
      const bestScore = this.calculateTransferScore(best);
      const currentScore = this.calculateTransferScore(current);
      return currentScore > bestScore ? current : best;
    });
  }

  /**
   * 计算传输任务评分
   */
  private calculateTransferScore(queuedTransfer: QueuedTransfer): number {
    const waitTime = Date.now() - queuedTransfer.queuedAt.getTime();
    const priorityWeight = queuedTransfer.priority * 1000;
    const waitTimeWeight = waitTime / 1000; // 等待时间越长分数越高
    
    return priorityWeight + waitTimeWeight;
  }

  /**
   * 检查是否有可用带宽
   */
  private hasAvailableBandwidth(): boolean {
    if (this.totalBandwidth <= 0) {
      return true; // 无限制
    }

    const usedBandwidth = Array.from(this.bandwidthAllocations.values())
      .reduce((sum, allocation) => sum + allocation.usedBandwidth, 0);

    return usedBandwidth < this.totalBandwidth;
  }

  /**
   * 更新带宽使用情况
   */
  private updateBandwidthUsage(clientId: string, bandwidth: number): void {
    const allocation = this.bandwidthAllocations.get(clientId);
    if (allocation) {
      allocation.usedBandwidth += bandwidth;
    }
  }

  /**
   * 获取客户端带宽分配
   */
  private getBandwidthAllocation(clientId: string): BandwidthAllocation | undefined {
    return this.bandwidthAllocations.get(clientId);
  }

  /**
   * 重新计算活动传输的速率限制
   */
  private recalculateActiveTransferRates(): void {
    for (const [transferId, queuedTransfer] of this.activeTransfers) {
      const clientId = queuedTransfer.transfer.clientId;
      const allocation = this.getBandwidthAllocation(clientId);
      
      let newRateLimit = queuedTransfer.options.rateLimit || 0;
      
      if (allocation && allocation.allocatedBandwidth > 0) {
        newRateLimit = Math.min(newRateLimit || allocation.allocatedBandwidth, allocation.allocatedBandwidth);
      }
      
      if (this.globalRateLimit > 0) {
        newRateLimit = Math.min(newRateLimit || this.globalRateLimit, this.globalRateLimit);
      }

      // 更新传输控制器的速率限制
      this.transferController.setRateLimit(transferId, newRateLimit);
    }
  }

  /**
   * 设置传输控制器事件监听
   */
  private setupTransferControllerEvents(): void {
    this.transferController.on('transferCompleted', ({ transferId }) => {
      this.handleTransferCompleted(transferId);
    });

    this.transferController.on('transferFailed', ({ transferId, error }) => {
      this.handleTransferFailed(transferId, error);
    });

    this.transferController.on('transferProgress', ({ transferId, progress }) => {
      this.emit('transferProgress', { transferId, progress });
    });
  }

  /**
   * 处理传输完成
   */
  private handleTransferCompleted(transferId: string): void {
    const queuedTransfer = this.activeTransfers.get(transferId);
    if (queuedTransfer) {
      // 释放带宽
      this.releaseBandwidth(queuedTransfer.transfer.clientId, queuedTransfer.options.rateLimit || 0);
      
      this.activeTransfers.delete(transferId);
      
      logger.info('传输任务完成并从活动列表移除', { transferId });
      this.emit('transferCompleted', { transferId });
    }
  }

  /**
   * 处理传输失败
   */
  private handleTransferFailed(transferId: string, error: string): void {
    const queuedTransfer = this.activeTransfers.get(transferId);
    if (queuedTransfer) {
      // 释放带宽
      this.releaseBandwidth(queuedTransfer.transfer.clientId, queuedTransfer.options.rateLimit || 0);
      
      this.activeTransfers.delete(transferId);

      // 检查是否需要重试
      if (queuedTransfer.retryCount < queuedTransfer.maxRetries) {
        queuedTransfer.retryCount++;
        queuedTransfer.queuedAt = new Date();
        
        // 重新加入队列
        this.insertByPriority(queuedTransfer);
        
        logger.info('传输任务失败，已重新加入队列', {
          transferId,
          retryCount: queuedTransfer.retryCount,
          maxRetries: queuedTransfer.maxRetries
        });
      } else {
        logger.error('传输任务失败且已达最大重试次数', { transferId, error });
        this.emit('transferFailed', { transferId, error });
      }
    }
  }

  /**
   * 释放带宽
   */
  private releaseBandwidth(clientId: string, bandwidth: number): void {
    const allocation = this.bandwidthAllocations.get(clientId);
    if (allocation) {
      allocation.usedBandwidth = Math.max(0, allocation.usedBandwidth - bandwidth);
    }
  }

  /**
   * 计算预估等待时间
   */
  private calculateEstimatedWaitTime(): number {
    if (this.transferQueue.length === 0) {
      return 0;
    }

    // 简单估算：基于当前队列长度和平均传输时间
    const averageTransferTime = 60; // 假设平均60秒
    const position = this.transferQueue.length;
    const availableSlots = Math.max(1, this.maxConcurrentTransfers - this.activeTransfers.size);
    
    return Math.ceil(position / availableSlots) * averageTransferTime;
  }

  /**
   * 计算平均等待时间
   */
  private calculateAverageWaitTime(): number {
    // 这里需要统计历史数据，暂时返回估算值
    return this.calculateEstimatedWaitTime();
  }

  /**
   * 获取已完成传输数量
   */
  private getCompletedTransfersCount(): number {
    // 这里需要查询数据库，暂时返回0
    return 0;
  }

  /**
   * 获取失败传输数量
   */
  private getFailedTransfersCount(): number {
    // 这里需要查询数据库，暂时返回0
    return 0;
  }

  /**
   * 销毁队列管理器
   */
  destroy(): void {
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
      this.processingInterval = null;
    }

    // 取消所有活动传输
    for (const transferId of this.activeTransfers.keys()) {
      this.transferController.cancelTransfer(transferId).catch(error => {
        logger.error('取消传输失败:', error);
      });
    }

    this.transferQueue = [];
    this.activeTransfers.clear();
    this.bandwidthAllocations.clear();

    logger.info('传输队列管理器已销毁');
  }
}