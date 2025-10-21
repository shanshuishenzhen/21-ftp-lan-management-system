// FTP服务统一导出
export { FTPServer, FTPServerOptions } from './ftp-server';
export { FTPCommandHandler, FTPSession } from './ftp-commands';
export { TransferController, TransferProgress, TransferOptions } from './transfer-controller';
export { TransferQueueManager, QueuedTransfer, BandwidthAllocation, QueueStats } from './transfer-queue';

// FTP服务管理器
import { FTPServer } from './ftp-server';
import { TransferQueueManager } from './transfer-queue';
import { logger } from '@/utils';
import config from '@/config';

export class FTPServiceManager {
  private static instance: FTPServiceManager;
  private ftpServer: FTPServer;
  private transferQueue: TransferQueueManager;
  private isInitialized = false;

  private constructor() {
    this.ftpServer = new FTPServer({
      port: config.ftp.port,
      maxConnections: config.ftp.maxConnections,
      timeout: config.ftp.timeout
    });

    this.transferQueue = new TransferQueueManager();
    this.setupEventHandlers();
  }

  public static getInstance(): FTPServiceManager {
    if (!FTPServiceManager.instance) {
      FTPServiceManager.instance = new FTPServiceManager();
    }
    return FTPServiceManager.instance;
  }

  /**
   * 初始化FTP服务
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    try {
      await this.ftpServer.start();
      this.isInitialized = true;
      
      logger.info('FTP服务管理器初始化完成');
    } catch (error) {
      logger.error('FTP服务管理器初始化失败:', error);
      throw error;
    }
  }

  /**
   * 停止FTP服务
   */
  async shutdown(): Promise<void> {
    if (!this.isInitialized) {
      return;
    }

    try {
      await this.ftpServer.stop();
      this.transferQueue.destroy();
      this.isInitialized = false;
      
      logger.info('FTP服务管理器已关闭');
    } catch (error) {
      logger.error('FTP服务管理器关闭失败:', error);
      throw error;
    }
  }

  /**
   * 获取FTP服务器实例
   */
  getFTPServer(): FTPServer {
    return this.ftpServer;
  }

  /**
   * 获取传输队列管理器实例
   */
  getTransferQueue(): TransferQueueManager {
    return this.transferQueue;
  }

  /**
   * 获取服务状态
   */
  getStatus(): {
    ftpServer: any;
    transferQueue: any;
    isInitialized: boolean;
  } {
    return {
      ftpServer: this.ftpServer.getStats(),
      transferQueue: this.transferQueue.getQueueStats(),
      isInitialized: this.isInitialized
    };
  }

  /**
   * 设置事件处理器
   */
  private setupEventHandlers(): void {
    // FTP服务器事件
    this.ftpServer.on('clientConnected', (data) => {
      logger.info('FTP客户端连接', data);
    });

    this.ftpServer.on('clientDisconnected', (data) => {
      logger.info('FTP客户端断开', data);
    });

    this.ftpServer.on('error', (error) => {
      logger.error('FTP服务器错误:', error);
    });

    // 传输队列事件
    this.transferQueue.on('transferQueued', (data) => {
      logger.debug('传输任务已排队', data);
    });

    this.transferQueue.on('transferCompleted', (data) => {
      logger.info('传输任务完成', data);
    });

    this.transferQueue.on('transferFailed', (data) => {
      logger.error('传输任务失败', data);
    });
  }
}