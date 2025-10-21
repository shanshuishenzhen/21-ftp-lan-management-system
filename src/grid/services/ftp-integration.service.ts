// FTP服务器集成服务
import { EventEmitter } from 'events';
import { GridManagerService } from './grid-manager.service';
import { ClientStatus } from '../types';
import { FTPServiceManager } from '@/ftp';
import { logger } from '@/utils';

/**
 * FTP服务器集成服务
 * 监听FTP服务器事件并更新网格状态
 */
export class FTPIntegrationService extends EventEmitter {
  private static instance: FTPIntegrationService;
  private gridManagerService: GridManagerService;
  private isInitialized = false;

  private constructor() {
    super();
    // 延迟初始化GridManagerService以避免循环依赖
    this.gridManagerService = null as any;
  }

  /**
   * 获取单例实例
   */
  static getInstance(): FTPIntegrationService {
    if (!FTPIntegrationService.instance) {
      FTPIntegrationService.instance = new FTPIntegrationService();
    }
    return FTPIntegrationService.instance;
  }

  /**
   * 初始化FTP集成服务
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    // 延迟获取GridManagerService以避免循环依赖
    this.gridManagerService = GridManagerService.getInstance();

    // 获取FTP服务管理器并设置事件监听器
    const ftpServiceManager = FTPServiceManager.getInstance();
    const ftpServer = ftpServiceManager.getFTPServer();
    
    if (ftpServer) {
      this.setupFTPServerEventHandlers(ftpServer);
    }

    // 设置内部事件监听器
    this.setupFTPEventHandlers();
    
    this.isInitialized = true;
    logger.info('FTP集成服务已初始化');
  }

  /**
   * 设置FTP服务器事件处理器
   */
  private setupFTPServerEventHandlers(ftpServer: any): void {
    // 监听客户端连接事件
    ftpServer.on('clientConnected', (data: any) => {
      logger.debug('FTP客户端连接事件', data);
      this.emit('ftp:client-connected', {
        clientId: data.sessionId,
        ipAddress: data.clientIP,
        port: data.clientPort || 21,
        timestamp: new Date()
      });
    });

    // 监听客户端断开连接事件
    ftpServer.on('clientDisconnected', (data: any) => {
      logger.debug('FTP客户端断开事件', data);
      this.emit('ftp:client-disconnected', {
        clientId: data.sessionId,
        reason: data.reason,
        timestamp: new Date()
      });
    });

    logger.info('FTP服务器事件监听器已设置');
  }

  /**
   * 设置FTP事件处理器
   */
  private setupFTPEventHandlers(): void {
    // 监听客户端连接事件
    this.on('ftp:client-connected', async (data) => {
      await this.handleClientConnected(data);
    });

    // 监听客户端断开连接事件
    this.on('ftp:client-disconnected', async (data) => {
      await this.handleClientDisconnected(data);
    });

    // 监听文件传输开始事件
    this.on('ftp:transfer-started', async (data) => {
      await this.handleTransferStarted(data);
    });

    // 监听文件传输完成事件
    this.on('ftp:transfer-completed', async (data) => {
      await this.handleTransferCompleted(data);
    });

    // 监听文件传输失败事件
    this.on('ftp:transfer-failed', async (data) => {
      await this.handleTransferFailed(data);
    });

    // 监听客户端空闲事件
    this.on('ftp:client-idle', async (data) => {
      await this.handleClientIdle(data);
    });

    // 监听认证事件
    this.on('ftp:client-authenticated', async (data) => {
      await this.handleClientAuthenticated(data);
    });

    // 监听认证失败事件
    this.on('ftp:authentication-failed', async (data) => {
      await this.handleAuthenticationFailed(data);
    });
  }

  /**
   * 处理客户端连接
   */
  private async handleClientConnected(data: {
    clientId: string;
    ipAddress: string;
    port: number;
    timestamp: Date;
  }): Promise<void> {
    try {
      const { clientId, ipAddress, port, timestamp } = data;

      logger.info('FTP客户端连接', { clientId, ipAddress, port });

      // 通过网格管理器处理客户端连接
      const result = await this.gridManagerService.handleClientConnection(
        clientId,
        ipAddress,
        {
          connectedAt: timestamp,
          lastSeen: timestamp,
          status: ClientStatus.CONNECTING
        }
      );

      if (result.success) {
        logger.debug('客户端已添加到网格', { clientId });
      } else {
        logger.error('添加客户端到网格失败', { 
          clientId, 
          error: result.error 
        });
      }
    } catch (error) {
      logger.error('处理FTP客户端连接失败:', error);
    }
  }

  /**
   * 处理客户端断开连接
   */
  private async handleClientDisconnected(data: {
    clientId: string;
    reason?: string;
    timestamp: Date;
  }): Promise<void> {
    try {
      const { clientId, reason, timestamp } = data;

      logger.info('FTP客户端断开连接', { clientId, reason });

      // 通过网格管理器处理客户端断开连接
      const result = await this.gridManagerService.handleClientDisconnection(clientId);

      if (result.success) {
        logger.debug('客户端已从网格移除', { clientId });
      } else {
        logger.error('从网格移除客户端失败', { 
          clientId, 
          error: result.error 
        });
      }
    } catch (error) {
      logger.error('处理FTP客户端断开连接失败:', error);
    }
  }

  /**
   * 处理传输开始
   */
  private async handleTransferStarted(data: {
    clientId: string;
    fileName: string;
    fileSize: number;
    direction: 'upload' | 'download';
    timestamp: Date;
  }): Promise<void> {
    try {
      const { clientId, fileName, fileSize, direction } = data;

      logger.info('文件传输开始', { 
        clientId, 
        fileName, 
        fileSize, 
        direction 
      });

      // 更新客户端状态为传输中
      await this.gridManagerService.updateClientStatus(
        clientId, 
        ClientStatus.TRANSFERRING,
        {
          currentTransfer: {
            fileName,
            fileSize,
            direction,
            startTime: data.timestamp
          }
        }
      );
    } catch (error) {
      logger.error('处理传输开始事件失败:', error);
    }
  }

  /**
   * 处理传输完成
   */
  private async handleTransferCompleted(data: {
    clientId: string;
    fileName: string;
    fileSize: number;
    direction: 'upload' | 'download';
    duration: number;
    timestamp: Date;
  }): Promise<void> {
    try {
      const { clientId, fileName, fileSize, direction, duration } = data;

      logger.info('文件传输完成', { 
        clientId, 
        fileName, 
        fileSize, 
        direction, 
        duration 
      });

      // 更新传输统计
      const stats = direction === 'upload' 
        ? { uploadBytes: fileSize, fileCount: 1 }
        : { downloadBytes: fileSize, fileCount: 1 };

      await this.gridManagerService.updateClientTransferStats(clientId, stats);

      // 更新客户端状态为在线
      await this.gridManagerService.updateClientStatus(
        clientId, 
        ClientStatus.ONLINE,
        {
          lastTransfer: {
            fileName,
            fileSize,
            direction,
            duration,
            completedAt: data.timestamp
          }
        }
      );
    } catch (error) {
      logger.error('处理传输完成事件失败:', error);
    }
  }

  /**
   * 处理传输失败
   */
  private async handleTransferFailed(data: {
    clientId: string;
    fileName: string;
    direction: 'upload' | 'download';
    error: string;
    timestamp: Date;
  }): Promise<void> {
    try {
      const { clientId, fileName, direction, error } = data;

      logger.warn('文件传输失败', { 
        clientId, 
        fileName, 
        direction, 
        error 
      });

      // 更新客户端状态为在线（传输失败后回到在线状态）
      await this.gridManagerService.updateClientStatus(
        clientId, 
        ClientStatus.ONLINE,
        {
          lastTransferError: {
            fileName,
            direction,
            error,
            timestamp: data.timestamp
          }
        }
      );
    } catch (error) {
      logger.error('处理传输失败事件失败:', error);
    }
  }

  /**
   * 处理客户端空闲
   */
  private async handleClientIdle(data: {
    clientId: string;
    idleDuration: number;
    timestamp: Date;
  }): Promise<void> {
    try {
      const { clientId, idleDuration } = data;

      logger.debug('客户端进入空闲状态', { clientId, idleDuration });

      // 如果空闲时间超过阈值，更新状态为空闲
      if (idleDuration > 300000) { // 5分钟
        await this.gridManagerService.updateClientStatus(
          clientId, 
          ClientStatus.IDLE,
          {
            idleSince: data.timestamp,
            idleDuration
          }
        );
      }
    } catch (error) {
      logger.error('处理客户端空闲事件失败:', error);
    }
  }

  /**
   * 处理客户端认证成功
   */
  private async handleClientAuthenticated(data: {
    clientId: string;
    username: string;
    timestamp: Date;
  }): Promise<void> {
    try {
      const { clientId, username } = data;

      logger.info('客户端认证成功', { clientId, username });

      // 更新客户端状态为在线，并记录用户信息
      await this.gridManagerService.updateClientStatus(
        clientId, 
        ClientStatus.ONLINE,
        {
          authenticatedUser: username,
          authenticatedAt: data.timestamp
        }
      );

      // 更新客户端的用户ID
      const client = this.gridManagerService.getClientById(clientId);
      if (client) {
        client.userId = username;
        await this.gridManagerService.handleClientConnection(
          clientId,
          client.ipAddress,
          client
        );
      }
    } catch (error) {
      logger.error('处理客户端认证成功事件失败:', error);
    }
  }

  /**
   * 处理认证失败
   */
  private async handleAuthenticationFailed(data: {
    clientId: string;
    username: string;
    reason: string;
    timestamp: Date;
  }): Promise<void> {
    try {
      const { clientId, username, reason } = data;

      logger.warn('客户端认证失败', { clientId, username, reason });

      // 更新客户端状态，记录认证失败信息
      await this.gridManagerService.updateClientStatus(
        clientId, 
        ClientStatus.CONNECTING,
        {
          authenticationError: {
            username,
            reason,
            timestamp: data.timestamp
          }
        }
      );
    } catch (error) {
      logger.error('处理认证失败事件失败:', error);
    }
  }

  /**
   * 手动触发客户端连接事件（用于测试或手动集成）
   */
  public emitClientConnected(
    clientId: string, 
    ipAddress: string, 
    port: number = 21
  ): void {
    this.emit('ftp:client-connected', {
      clientId,
      ipAddress,
      port,
      timestamp: new Date()
    });
  }

  /**
   * 手动触发客户端断开连接事件
   */
  public emitClientDisconnected(
    clientId: string, 
    reason?: string
  ): void {
    this.emit('ftp:client-disconnected', {
      clientId,
      reason,
      timestamp: new Date()
    });
  }

  /**
   * 手动触发传输开始事件
   */
  public emitTransferStarted(
    clientId: string,
    fileName: string,
    fileSize: number,
    direction: 'upload' | 'download'
  ): void {
    this.emit('ftp:transfer-started', {
      clientId,
      fileName,
      fileSize,
      direction,
      timestamp: new Date()
    });
  }

  /**
   * 手动触发传输完成事件
   */
  public emitTransferCompleted(
    clientId: string,
    fileName: string,
    fileSize: number,
    direction: 'upload' | 'download',
    duration: number
  ): void {
    this.emit('ftp:transfer-completed', {
      clientId,
      fileName,
      fileSize,
      direction,
      duration,
      timestamp: new Date()
    });
  }

  /**
   * 手动触发传输失败事件
   */
  public emitTransferFailed(
    clientId: string,
    fileName: string,
    direction: 'upload' | 'download',
    error: string
  ): void {
    this.emit('ftp:transfer-failed', {
      clientId,
      fileName,
      direction,
      error,
      timestamp: new Date()
    });
  }

  /**
   * 手动触发客户端认证成功事件
   */
  public emitClientAuthenticated(
    clientId: string,
    username: string
  ): void {
    this.emit('ftp:client-authenticated', {
      clientId,
      username,
      timestamp: new Date()
    });
  }

  /**
   * 手动触发认证失败事件
   */
  public emitAuthenticationFailed(
    clientId: string,
    username: string,
    reason: string
  ): void {
    this.emit('ftp:authentication-failed', {
      clientId,
      username,
      reason,
      timestamp: new Date()
    });
  }

  /**
   * 获取集成统计信息
   */
  public getIntegrationStats() {
    return {
      isInitialized: this.isInitialized,
      eventListeners: this.listenerCount('ftp:client-connected'),
      gridClientCount: this.gridManagerService.getAllClients().length,
      onlineClientCount: this.gridManagerService.getOnlineClientCount()
    };
  }

  /**
   * 关闭FTP集成服务
   */
  public shutdown(): void {
    this.removeAllListeners();
    this.isInitialized = false;
    logger.info('FTP集成服务已关闭');
  }
}