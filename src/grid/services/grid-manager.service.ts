// 网格管理器服务 - 整个网格系统的协调器
import { EventEmitter } from 'events';
import { ClientGridService } from './client-grid.service';
import { GridConfigService } from './grid-config.service';
import { FTPIntegrationService } from './ftp-integration.service';
import { ClientData, ClientStatus, GridConfig, GridOperationResult, GridEventType, ClientOperation, ClientOperationRequest } from '../types';
import { logger } from '@/utils';

/**
 * 网格管理器服务
 * 协调客户机网格服务和配置服务，提供统一的管理接口
 */
export class GridManagerService extends EventEmitter {
  private static instance: GridManagerService;
  private clientGridService: ClientGridService;
  private configService: GridConfigService;
  private ftpIntegrationService: FTPIntegrationService;
  private isInitialized = false;

  private constructor() {
    super();
    this.clientGridService = ClientGridService.getInstance();
    this.configService = GridConfigService.getInstance();
    this.ftpIntegrationService = FTPIntegrationService.getInstance();
    this.setupEventHandlers();
  }

  /**
   * 获取单例实例
   */
  static getInstance(): GridManagerService {
    if (!GridManagerService.instance) {
      GridManagerService.instance = new GridManagerService();
    }
    return GridManagerService.instance;
  }

  /**
   * 初始化网格管理器
   */
  async initialize(): Promise<GridOperationResult> {
    try {
      if (this.isInitialized) {
        return {
          success: true,
          message: '网格管理器已初始化'
        };
      }

      // 初始化配置服务
      await this.configService.initialize();

      // 初始化FTP集成服务
      await this.ftpIntegrationService.initialize();

      // 启动客户机网格服务的自动更新
      this.clientGridService.startAutoUpdate();

      this.isInitialized = true;

      logger.info('网格管理器初始化成功');

      return {
        success: true,
        message: '网格管理器初始化成功'
      };
    } catch (error) {
      logger.error('网格管理器初始化失败:', error);
      return {
        success: false,
        message: '网格管理器初始化失败',
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 设置事件处理器
   */
  private setupEventHandlers(): void {
    // 监听客户机网格事件并转发
    this.clientGridService.on('gridEvent', (event) => {
      this.emit('gridEvent', event);
    });

    // 监听特定事件类型
    this.clientGridService.on(GridEventType.CLIENT_CONNECTED, (data) => {
      this.emit(GridEventType.CLIENT_CONNECTED, data);
      logger.debug('客户机连接事件', { clientId: data.id });
    });

    this.clientGridService.on(GridEventType.CLIENT_DISCONNECTED, (data) => {
      this.emit(GridEventType.CLIENT_DISCONNECTED, data);
      logger.debug('客户机断开事件', { clientId: data.clientId });
    });

    this.clientGridService.on(GridEventType.CLIENT_STATUS_CHANGED, (data) => {
      this.emit(GridEventType.CLIENT_STATUS_CHANGED, data);
      logger.debug('客户机状态变化事件', { 
        clientId: data.clientId, 
        status: data.status 
      });
    });

    this.clientGridService.on(GridEventType.GRID_CONFIG_CHANGED, (data) => {
      this.emit(GridEventType.GRID_CONFIG_CHANGED, data);
      logger.debug('网格配置变化事件');
    });

    this.clientGridService.on(GridEventType.GRID_UPDATED, (data) => {
      this.emit(GridEventType.GRID_UPDATED, data);
    });
  }

  /**
   * 处理FTP客户机连接
   */
  async handleClientConnection(
    clientId: string,
    ipAddress: string,
    additionalData?: Partial<ClientData>
  ): Promise<GridOperationResult> {
    try {
      const clientData: Partial<ClientData> = {
        id: clientId,
        ipAddress,
        status: ClientStatus.CONNECTING,
        connectedAt: new Date(),
        lastSeen: new Date(),
        transferStats: {
          uploadBytes: 0,
          downloadBytes: 0,
          fileCount: 0
        },
        ...additionalData
      };

      const result = await this.clientGridService.addOrUpdateClient(clientData);
      
      if (result.success) {
        // 连接成功后，更新状态为在线
        setTimeout(async () => {
          await this.updateClientStatus(clientId, ClientStatus.ONLINE);
        }, 1000);
      }

      return result;
    } catch (error) {
      logger.error('处理客户机连接失败:', error);
      return {
        success: false,
        message: '处理客户机连接失败',
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 处理FTP客户机断开连接
   */
  async handleClientDisconnection(clientId: string): Promise<GridOperationResult> {
    try {
      // 先更新状态为离线
      await this.updateClientStatus(clientId, ClientStatus.OFFLINE);
      
      // 延迟移除客户机（给用户一些时间查看离线状态）
      setTimeout(async () => {
        await this.clientGridService.removeClient(clientId);
      }, 5000);

      return {
        success: true,
        message: '客户机断开连接处理成功'
      };
    } catch (error) {
      logger.error('处理客户机断开连接失败:', error);
      return {
        success: false,
        message: '处理客户机断开连接失败',
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 更新客户机状态
   */
  async updateClientStatus(
    clientId: string, 
    status: ClientStatus, 
    metadata?: any
  ): Promise<GridOperationResult> {
    return await this.clientGridService.updateClientStatus(clientId, status, metadata);
  }

  /**
   * 更新客户机传输统计
   */
  async updateClientTransferStats(
    clientId: string,
    stats: { uploadBytes?: number; downloadBytes?: number; fileCount?: number }
  ): Promise<GridOperationResult> {
    try {
      const client = this.clientGridService.getClientById(clientId);
      if (!client) {
        return {
          success: false,
          message: '客户机不存在',
          error: `客户机 ${clientId} 未找到`
        };
      }

      // 更新传输统计
      if (stats.uploadBytes !== undefined) {
        client.transferStats.uploadBytes += stats.uploadBytes;
      }
      if (stats.downloadBytes !== undefined) {
        client.transferStats.downloadBytes += stats.downloadBytes;
      }
      if (stats.fileCount !== undefined) {
        client.transferStats.fileCount += stats.fileCount;
      }

      // 更新客户机数据
      const result = await this.clientGridService.addOrUpdateClient(client);
      
      if (result.success) {
        logger.debug('客户机传输统计已更新', {
          clientId,
          stats: client.transferStats
        });
      }

      return result;
    } catch (error) {
      logger.error('更新客户机传输统计失败:', error);
      return {
        success: false,
        message: '更新传输统计失败',
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 执行客户机操作
   */
  async executeClientOperation(
    request: ClientOperationRequest
  ): Promise<GridOperationResult> {
    try {
      const { clientId, operation, parameters } = request;
      const client = this.clientGridService.getClientById(clientId);
      
      if (!client) {
        return {
          success: false,
          message: '客户机不存在',
          error: `客户机 ${clientId} 未找到`
        };
      }

      switch (operation) {
        case ClientOperation.DISCONNECT:
          return await this.handleClientDisconnection(clientId);

        case ClientOperation.VIEW_DETAILS:
          return {
            success: true,
            message: '获取客户机详情成功',
            data: client
          };

        case ClientOperation.VIEW_HISTORY:
          // TODO: 实现传输历史查询
          return {
            success: true,
            message: '获取传输历史成功',
            data: {
              clientId,
              history: [] // 暂时返回空数组
            }
          };

        case ClientOperation.ASSIGN_POSITION:
          if (!parameters?.position) {
            return {
              success: false,
              message: '缺少位置参数',
              error: '执行位置分配操作需要提供position参数'
            };
          }
          return await this.clientGridService.assignClientPosition(
            clientId, 
            parameters.position
          );

        default:
          return {
            success: false,
            message: '不支持的操作',
            error: `操作 ${operation} 不被支持`
          };
      }
    } catch (error) {
      logger.error('执行客户机操作失败:', error);
      return {
        success: false,
        message: '执行客户机操作失败',
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 获取网格数据
   */
  getGridData() {
    return this.clientGridService.getGridData();
  }

  /**
   * 获取所有客户机
   */
  getAllClients(): ClientData[] {
    return this.clientGridService.getAllClients();
  }

  /**
   * 根据ID获取客户机
   */
  getClientById(clientId: string): ClientData | undefined {
    return this.clientGridService.getClientById(clientId);
  }

  /**
   * 根据状态获取客户机
   */
  getClientsByStatus(status: ClientStatus): ClientData[] {
    return this.clientGridService.getClientsByStatus(status);
  }

  /**
   * 获取网格统计信息
   */
  getGridStats() {
    return this.clientGridService.getGridStats();
  }

  /**
   * 获取网格配置
   */
  getGridConfig(): GridConfig {
    return this.configService.getConfig();
  }

  /**
   * 更新网格配置
   */
  async updateGridConfig(newConfig: Partial<GridConfig>): Promise<GridOperationResult> {
    try {
      // 更新配置服务
      const configResult = await this.configService.updateConfig(newConfig);
      if (!configResult.success) {
        return configResult;
      }

      // 重新配置网格
      const gridResult = await this.clientGridService.reconfigureGrid(
        configResult.data as GridConfig
      );

      return gridResult;
    } catch (error) {
      logger.error('更新网格配置失败:', error);
      return {
        success: false,
        message: '更新网格配置失败',
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 搜索和过滤客户机
   */
  searchClients(filter: {
    status?: ClientStatus;
    ipAddress?: string;
    hostname?: string;
    userId?: string;
  }): ClientData[] {
    let clients = this.getAllClients();

    if (filter.status) {
      clients = clients.filter(client => client.status === filter.status);
    }

    if (filter.ipAddress) {
      clients = clients.filter(client => 
        client.ipAddress.includes(filter.ipAddress!)
      );
    }

    if (filter.hostname) {
      clients = clients.filter(client => 
        client.hostname?.includes(filter.hostname!) || false
      );
    }

    if (filter.userId) {
      clients = clients.filter(client => 
        client.userId === filter.userId
      );
    }

    return clients;
  }

  /**
   * 获取在线客户机数量
   */
  getOnlineClientCount(): number {
    return this.getClientsByStatus(ClientStatus.ONLINE).length;
  }

  /**
   * 检查网格是否已满
   */
  isGridFull(): boolean {
    const stats = this.getGridStats();
    return stats.occupiedCells >= stats.totalCells;
  }

  /**
   * 获取网格使用率
   */
  getGridUsageRate(): number {
    const stats = this.getGridStats();
    return stats.totalCells > 0 ? (stats.occupiedCells / stats.totalCells) * 100 : 0;
  }

  /**
   * 清理离线客户机
   */
  async cleanupOfflineClients(olderThanMinutes: number = 30): Promise<GridOperationResult> {
    try {
      const cutoffTime = new Date(Date.now() - olderThanMinutes * 60 * 1000);
      const offlineClients = this.getClientsByStatus(ClientStatus.OFFLINE)
        .filter(client => client.lastSeen < cutoffTime);

      let removedCount = 0;
      for (const client of offlineClients) {
        const result = await this.clientGridService.removeClient(client.id);
        if (result.success) {
          removedCount++;
        }
      }

      logger.info('离线客户机清理完成', {
        removedCount,
        cutoffTime
      });

      return {
        success: true,
        message: `清理了 ${removedCount} 个离线客户机`,
        data: { removedCount }
      };
    } catch (error) {
      logger.error('清理离线客户机失败:', error);
      return {
        success: false,
        message: '清理离线客户机失败',
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 关闭网格管理器
   */
  async shutdown(): Promise<void> {
    try {
      this.clientGridService.stopAutoUpdate();
      this.clientGridService.cleanup();
      this.removeAllListeners();
      this.isInitialized = false;
      
      logger.info('网格管理器已关闭');
    } catch (error) {
      logger.error('关闭网格管理器失败:', error);
    }
  }
}