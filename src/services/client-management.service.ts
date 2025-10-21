// 客户端管理服务
import { IClientManagementService } from '@/interfaces/services';
import { Client, ClientConfig, Session, ClientInfo, ClientStatus } from '@/types';
import { RepositoryFactory } from '@/repositories';
import { DatabaseManager } from '@/database/connection';
import { Validator } from '@/utils/validation';
import { 
  ValidationError, 
  ClientNotConnectedError,
  DatabaseError 
} from '@/utils/errors';
import { logger, generateId } from '@/utils';

export interface HeartbeatData {
  clientId: string;
  timestamp: Date;
  systemInfo?: {
    cpuUsage: number;
    memoryUsage: number;
    diskUsage: number;
    networkStatus: string;
  };
  activeProcesses?: string[];
  lastError?: string;
}

export class ClientManagementService implements IClientManagementService {
  private clientRepository = RepositoryFactory.getClientRepository();
  private redisClient = DatabaseManager.getInstance().getRedisClient();
  private heartbeatInterval = 30000; // 30秒心跳间隔
  private connectionTimeout = 120000; // 2分钟连接超时

  constructor() {
    this.startHeartbeatMonitor();
    this.startConnectionCleanup();
  }

  /**
   * 获取连接的客户端列表
   */
  async getConnectedClients(): Promise<ClientInfo[]> {
    try {
      const clients = await this.clientRepository.getConnectedClients();
      
      const clientInfos: ClientInfo[] = clients.map(client => ({
        id: client.id,
        ipAddress: client.ipAddress,
        hostname: client.hostname,
        status: client.status,
        lastSeen: client.lastSeen,
        connectedAt: client.lastSeen // 使用lastSeen作为连接时间的近似值
      }));

      logger.debug('查询连接客户端成功', { count: clientInfos.length });
      return clientInfos;
    } catch (error) {
      logger.error('查询连接客户端失败:', error);
      throw new DatabaseError('查询连接客户端失败');
    }
  }

  /**
   * 断开客户端连接
   */
  async disconnectClient(clientId: string): Promise<boolean> {
    try {
      Validator.validateRequired(clientId, '客户端ID');

      // 检查客户端是否存在
      const client = await this.clientRepository.findById(clientId);
      if (!client) {
        throw new ClientNotConnectedError('客户端不存在');
      }

      // 更新客户端状态为断开
      await this.clientRepository.updateStatus(clientId, 'disconnected');

      // 清理Redis中的会话信息
      await this.cleanupClientSessions(clientId);

      // 发送断开连接通知（如果客户端仍然连接）
      await this.sendDisconnectNotification(clientId);

      logger.info('客户端连接已断开', { 
        clientId, 
        ipAddress: client.ipAddress,
        hostname: client.hostname 
      });

      return true;
    } catch (error) {
      if (error instanceof ValidationError || error instanceof ClientNotConnectedError) {
        throw error;
      }
      logger.error('断开客户端连接失败:', error);
      throw new DatabaseError('断开客户端连接失败');
    }
  }

  /**
   * 获取客户端状态
   */
  async getClientStatus(clientId: string): Promise<ClientStatus> {
    try {
      Validator.validateRequired(clientId, '客户端ID');

      const client = await this.clientRepository.findById(clientId);
      if (!client) {
        throw new ClientNotConnectedError('客户端不存在');
      }

      // 从Redis获取实时状态信息
      const heartbeatData = await this.getClientHeartbeat(clientId);
      const activeSessions = await this.getClientActiveSessions(clientId);
      const activeTransfers = await this.getClientActiveTransfers(clientId);

      const status: ClientStatus = {
        id: client.id,
        isConnected: client.status === 'connected',
        lastHeartbeat: heartbeatData?.timestamp || client.lastSeen,
        activeTransfers: activeTransfers.length,
        runningSoftware: [] // 将在软件控制服务中实现
      };

      logger.debug('查询客户端状态成功', { clientId, status: status.isConnected });
      return status;
    } catch (error) {
      if (error instanceof ValidationError || error instanceof ClientNotConnectedError) {
        throw error;
      }
      logger.error('查询客户端状态失败:', error);
      throw new DatabaseError('查询客户端状态失败');
    }
  }

  /**
   * 注册客户端
   */
  async registerClient(clientInfo: Partial<Client>): Promise<Client> {
    try {
      // 验证必需字段
      Validator.validateRequired(clientInfo.ipAddress, 'IP地址');
      
      if (!Validator.isValidIPAddress(clientInfo.ipAddress!)) {
        throw new ValidationError('IP地址格式无效');
      }

      if (clientInfo.macAddress && !Validator.isValidMACAddress(clientInfo.macAddress)) {
        throw new ValidationError('MAC地址格式无效');
      }

      // 注册或更新客户端
      const client = await this.clientRepository.registerClient({
        ipAddress: clientInfo.ipAddress!,
        macAddress: clientInfo.macAddress,
        hostname: clientInfo.hostname,
        userId: clientInfo.userId
      });

      // 初始化客户端会话
      await this.initializeClientSession(client.id);

      logger.info('客户端注册成功', {
        clientId: client.id,
        ipAddress: client.ipAddress,
        hostname: client.hostname
      });

      return client;
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      logger.error('注册客户端失败:', error);
      throw new DatabaseError('注册客户端失败');
    }
  }

  /**
   * 更新客户端配置
   */
  async updateClientConfig(clientId: string, config: ClientConfig): Promise<boolean> {
    try {
      Validator.validateRequired(clientId, '客户端ID');
      this.validateClientConfig(config);

      // 检查客户端是否存在
      const client = await this.clientRepository.findById(clientId);
      if (!client) {
        throw new ClientNotConnectedError('客户端不存在');
      }

      // 更新配置
      await this.clientRepository.updateClientConfig(clientId, config);

      // 通知客户端配置更新
      await this.notifyConfigUpdate(clientId, config);

      logger.info('客户端配置更新成功', { clientId });
      return true;
    } catch (error) {
      if (error instanceof ValidationError || error instanceof ClientNotConnectedError) {
        throw error;
      }
      logger.error('更新客户端配置失败:', error);
      throw new DatabaseError('更新客户端配置失败');
    }
  }

  /**
   * 获取客户端配置
   */
  async getClientConfig(clientId: string): Promise<ClientConfig> {
    try {
      Validator.validateRequired(clientId, '客户端ID');

      const client = await this.clientRepository.findById(clientId);
      if (!client) {
        throw new ClientNotConnectedError('客户端不存在');
      }

      return client.config;
    } catch (error) {
      if (error instanceof ValidationError || error instanceof ClientNotConnectedError) {
        throw error;
      }
      logger.error('获取客户端配置失败:', error);
      throw new DatabaseError('获取客户端配置失败');
    }
  }

  /**
   * 创建会话
   */
  async createSession(clientId: string): Promise<Session> {
    try {
      Validator.validateRequired(clientId, '客户端ID');

      const client = await this.clientRepository.findById(clientId);
      if (!client) {
        throw new ClientNotConnectedError('客户端不存在');
      }

      const sessionId = generateId();
      const expiresAt = new Date(Date.now() + client.config.sessionTimeout * 1000);

      const session: Session = {
        id: sessionId,
        clientId,
        userId: client.userId,
        createdAt: new Date(),
        expiresAt,
        isActive: true
      };

      // 存储会话到Redis
      await this.storeSession(session);

      logger.info('客户端会话创建成功', { 
        sessionId, 
        clientId, 
        expiresAt 
      });

      return session;
    } catch (error) {
      if (error instanceof ValidationError || error instanceof ClientNotConnectedError) {
        throw error;
      }
      logger.error('创建客户端会话失败:', error);
      throw new DatabaseError('创建客户端会话失败');
    }
  }

  /**
   * 终止会话
   */
  async terminateSession(sessionId: string): Promise<boolean> {
    try {
      Validator.validateRequired(sessionId, '会话ID');

      // 从Redis删除会话
      const deleted = await this.redisClient.del(`session:${sessionId}`);

      if (deleted > 0) {
        logger.info('客户端会话已终止', { sessionId });
        return true;
      }

      return false;
    } catch (error) {
      logger.error('终止客户端会话失败:', error);
      throw new DatabaseError('终止客户端会话失败');
    }
  }

  /**
   * 验证会话
   */
  async validateSession(sessionId: string): Promise<boolean> {
    try {
      Validator.validateRequired(sessionId, '会话ID');

      const sessionData = await this.redisClient.get(`session:${sessionId}`);
      if (!sessionData) {
        return false;
      }

      const session: Session = JSON.parse(sessionData);
      
      // 检查会话是否过期
      if (new Date() > new Date(session.expiresAt)) {
        await this.terminateSession(sessionId);
        return false;
      }

      return session.isActive;
    } catch (error) {
      logger.error('验证客户端会话失败:', error);
      return false;
    }
  }

  /**
   * 处理客户端心跳
   */
  async handleHeartbeat(heartbeatData: HeartbeatData): Promise<void> {
    try {
      const { clientId, timestamp, systemInfo, activeProcesses, lastError } = heartbeatData;

      // 更新客户端最后活动时间
      await this.clientRepository.updateHeartbeat(clientId);

      // 存储心跳数据到Redis
      if (this.redisClient) {
        const heartbeatKey = `heartbeat:${clientId}`;
        const heartbeatInfo = {
          timestamp: timestamp.toISOString(),
          systemInfo,
          activeProcesses,
          lastError
        };

        await this.redisClient.setEx(heartbeatKey, 300, JSON.stringify(heartbeatInfo)); // 5分钟过期
      }

      logger.debug('客户端心跳处理成功', { clientId, timestamp });
    } catch (error) {
      logger.error('处理客户端心跳失败:', error);
    }
  }

  /**
   * 获取客户端统计信息
   */
  async getClientStats(): Promise<{
    totalClients: number;
    connectedClients: number;
    disconnectedClients: number;
    activeSessions: number;
  }> {
    try {
      const allClients = await this.clientRepository.findAll();
      const connectedClients = allClients.filter(c => c.status === 'connected');
      const disconnectedClients = allClients.filter(c => c.status === 'disconnected');

      // 统计活动会话数
      let activeSessions = 0;
      if (this.redisClient) {
        const sessionKeys = await this.redisClient.keys('session:*');
        activeSessions = sessionKeys.length;
      }

      return {
        totalClients: allClients.length,
        connectedClients: connectedClients.length,
        disconnectedClients: disconnectedClients.length,
        activeSessions
      };
    } catch (error) {
      logger.error('获取客户端统计信息失败:', error);
      throw new DatabaseError('获取客户端统计信息失败');
    }
  }

  /**
   * 验证客户端配置
   */
  private validateClientConfig(config: ClientConfig): void {
    Validator.validateArray(config.allowedPaths, '允许路径列表');
    Validator.validateArray(config.allowedSoftware, '允许软件列表');
    Validator.validatePositiveNumber(config.sessionTimeout, '会话超时时间');

    // 验证路径格式
    config.allowedPaths.forEach((path, index) => {
      if (!Validator.isValidPath(path)) {
        throw new ValidationError(`路径${index + 1}格式无效: ${path}`);
      }
    });

    // 验证传输速率限制
    if (config.transferRateLimit < 0) {
      throw new ValidationError('传输速率限制不能为负数');
    }
  }

  /**
   * 初始化客户端会话
   */
  private async initializeClientSession(clientId: string): Promise<void> {
    try {
      // 清理旧会话
      await this.cleanupClientSessions(clientId);

      // 创建新会话
      await this.createSession(clientId);
    } catch (error) {
      logger.error('初始化客户端会话失败:', error);
    }
  }

  /**
   * 清理客户端会话
   */
  private async cleanupClientSessions(clientId: string): Promise<void> {
    try {
      const sessionKeys = await this.redisClient.keys(`session:*`);
      
      for (const key of sessionKeys) {
        const sessionData = await this.redisClient.get(key);
        if (sessionData) {
          const session: Session = JSON.parse(sessionData);
          if (session.clientId === clientId) {
            await this.redisClient.del(key);
          }
        }
      }
    } catch (error) {
      logger.error('清理客户端会话失败:', error);
    }
  }

  /**
   * 存储会话到Redis
   */
  private async storeSession(session: Session): Promise<void> {
    const sessionKey = `session:${session.id}`;
    const ttl = Math.floor((session.expiresAt.getTime() - Date.now()) / 1000);
    
    await this.redisClient.setEx(sessionKey, ttl, JSON.stringify(session));
  }

  /**
   * 获取客户端心跳数据
   */
  private async getClientHeartbeat(clientId: string): Promise<HeartbeatData | null> {
    try {
      const heartbeatData = await this.redisClient.get(`heartbeat:${clientId}`);
      if (!heartbeatData) {
        return null;
      }

      const data = JSON.parse(heartbeatData);
      return {
        clientId,
        timestamp: new Date(data.timestamp),
        systemInfo: data.systemInfo,
        activeProcesses: data.activeProcesses,
        lastError: data.lastError
      };
    } catch (error) {
      logger.error('获取客户端心跳数据失败:', error);
      return null;
    }
  }

  /**
   * 获取客户端活动会话
   */
  private async getClientActiveSessions(clientId: string): Promise<Session[]> {
    try {
      const sessionKeys = await this.redisClient.keys('session:*');
      const sessions: Session[] = [];

      for (const key of sessionKeys) {
        const sessionData = await this.redisClient.get(key);
        if (sessionData) {
          const session: Session = JSON.parse(sessionData);
          if (session.clientId === clientId && session.isActive) {
            sessions.push(session);
          }
        }
      }

      return sessions;
    } catch (error) {
      logger.error('获取客户端活动会话失败:', error);
      return [];
    }
  }

  /**
   * 获取客户端活动传输
   */
  private async getClientActiveTransfers(clientId: string): Promise<any[]> {
    try {
      const fileTransferRepository = RepositoryFactory.getFileTransferRepository();
      return await fileTransferRepository.findByClientId(clientId, 'in_progress');
    } catch (error) {
      logger.error('获取客户端活动传输失败:', error);
      return [];
    }
  }

  /**
   * 发送断开连接通知
   */
  private async sendDisconnectNotification(clientId: string): Promise<void> {
    try {
      // 这里可以通过WebSocket或其他方式通知客户端
      // 暂时只记录日志
      logger.info('发送断开连接通知', { clientId });
    } catch (error) {
      logger.error('发送断开连接通知失败:', error);
    }
  }

  /**
   * 通知配置更新
   */
  private async notifyConfigUpdate(clientId: string, config: ClientConfig): Promise<void> {
    try {
      // 这里可以通过WebSocket或其他方式通知客户端配置更新
      // 暂时只记录日志
      logger.info('通知客户端配置更新', { clientId });
    } catch (error) {
      logger.error('通知客户端配置更新失败:', error);
    }
  }

  /**
   * 启动心跳监控
   */
  private startHeartbeatMonitor(): void {
    setInterval(async () => {
      try {
        await this.checkClientHeartbeats();
      } catch (error) {
        logger.error('心跳监控检查失败:', error);
      }
    }, this.heartbeatInterval);
  }

  /**
   * 检查客户端心跳
   */
  private async checkClientHeartbeats(): Promise<void> {
    try {
      const connectedClients = await this.clientRepository.getConnectedClients();
      const now = Date.now();

      for (const client of connectedClients) {
        const timeSinceLastSeen = now - client.lastSeen.getTime();
        
        if (timeSinceLastSeen > this.connectionTimeout) {
          // 客户端超时，标记为断开连接
          await this.clientRepository.updateStatus(client.id, 'disconnected');
          await this.cleanupClientSessions(client.id);
          
          logger.warn('客户端心跳超时，已标记为断开连接', {
            clientId: client.id,
            ipAddress: client.ipAddress,
            lastSeen: client.lastSeen
          });
        }
      }
    } catch (error) {
      logger.error('检查客户端心跳失败:', error);
    }
  }

  /**
   * 启动连接清理
   */
  private startConnectionCleanup(): void {
    setInterval(async () => {
      try {
        await this.cleanupExpiredSessions();
      } catch (error) {
        logger.error('连接清理失败:', error);
      }
    }, 60000); // 每分钟清理一次
  }

  /**
   * 清理过期会话
   */
  private async cleanupExpiredSessions(): Promise<void> {
    try {
      if (!this.redisClient) {
        logger.debug('Redis不可用，跳过会话清理');
        return;
      }

      const sessionKeys = await this.redisClient.keys('session:*');
      let cleanedCount = 0;

      for (const key of sessionKeys) {
        const sessionData = await this.redisClient.get(key);
        if (sessionData) {
          const session: Session = JSON.parse(sessionData);
          if (new Date() > new Date(session.expiresAt)) {
            await this.redisClient.del(key);
            cleanedCount++;
          }
        }
      }

      if (cleanedCount > 0) {
        logger.info('清理过期会话完成', { cleanedCount });
      }
    } catch (error) {
      logger.error('清理过期会话失败:', error);
    }
  }
}