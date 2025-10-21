// 客户机网格状态管理服务
import { EventEmitter } from 'events';
import { 
  ClientData, 
  ClientStatus, 
  GridData, 
  GridConfig, 
  GridPosition, 
  GridCell,
  ClientStatusUpdate,
  GridEvent,
  GridEventType,
  GridOperationResult,
  ClientDetails
} from '../types';
import { GridCalculator } from '../utils/grid-calculator';
import { StatusMapper } from '../utils/status-mapper';
import { GridValidator } from '../utils/validation';
import { GridConfigService } from './grid-config.service';
import { FTPServiceManager } from '@/ftp';
import { ClientManagementService } from '@/services/client-management.service';
import { logger } from '@/utils';

/**
 * 客户机网格状态管理服务
 */
export class ClientGridService extends EventEmitter {
  private static instance: ClientGridService;
  private gridData: GridData;
  private configService: GridConfigService;
  private clientManagementService: ClientManagementService;
  private ftpServiceManager: FTPServiceManager;
  private updateInterval: NodeJS.Timeout | null = null;
  private isInitialized = false;

  private constructor() {
    super();
    this.configService = GridConfigService.getInstance();
    this.clientManagementService = new ClientManagementService();
    this.ftpServiceManager = FTPServiceManager.getInstance();
    
    // 初始化网格数据
    this.gridData = {
      config: this.configService.getConfig(),
      cells: [],
      clients: new Map(),
      lastUpdated: new Date()
    };

    this.initializeGrid();
  }

  /**
   * 获取单例实例
   */
  static getInstance(): ClientGridService {
    if (!ClientGridService.instance) {
      ClientGridService.instance = new ClientGridService();
    }
    return ClientGridService.instance;
  }

  /**
   * 初始化服务
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    try {
      // 初始化网格
      await this.refreshGridData();
      
      // 启动定时更新
      this.startPeriodicUpdate();
      
      // 设置事件监听
      this.setupEventListeners();
      
      this.isInitialized = true;
      logger.info('客户机网格服务初始化完成');
    } catch (error) {
      logger.error('客户机网格服务初始化失败:', error);
      throw error;
    }
  }

  /**
   * 停止服务
   */
  async shutdown(): Promise<void> {
    if (!this.isInitialized) {
      return;
    }

    try {
      // 停止定时更新
      if (this.updateInterval) {
        clearInterval(this.updateInterval);
        this.updateInterval = null;
      }

      // 移除事件监听
      this.removeAllListeners();

      this.isInitialized = false;
      logger.info('客户机网格服务已停止');
    } catch (error) {
      logger.error('客户机网格服务停止失败:', error);
    }
  }

  /**
   * 获取网格数据
   */
  getGridData(): GridData {
    return {
      ...this.gridData,
      cells: this.gridData.cells.map(row => [...row]), // 深拷贝
      clients: this.gridData.clients // 保持Map对象
    };
  }

  /**
   * 获取客户机数据
   */
  getClientData(clientId: string): ClientData | undefined {
    return this.gridData.clients.get(clientId);
  }

  /**
   * 获取所有客户机数据
   */
  getAllClients(): ClientData[] {
    return Array.from(this.gridData.clients.values());
  }

  /**
   * 更新客户机状态
   */
  async updateClientStatus(
    clientId: string, 
    status: ClientStatus, 
    metadata?: any
  ): Promise<GridOperationResult> {
    try {
      const client = this.gridData.clients.get(clientId);
      if (!client) {
        return {
          success: false,
          message: '客户机不存在',
          error: `客户机 ${clientId} 未找到`
        };
      }

      const oldStatus = client.status;
      client.status = status;
      client.lastSeen = new Date();

      // 更新网格单元格
      if (client.gridPosition) {
        const cell = this.gridData.cells[client.gridPosition.row][client.gridPosition.col];
        if (cell && cell.clientData) {
          cell.clientData.status = status;
          cell.clientData.lastSeen = new Date();
        }
      }

      // 发送状态更新事件
      const statusUpdate: ClientStatusUpdate = {
        clientId,
        status,
        timestamp: new Date(),
        metadata
      };

      this.emitGridEvent(GridEventType.CLIENT_STATUS_CHANGED, statusUpdate);

      logger.info('客户机状态已更新', {
        clientId,
        oldStatus,
        newStatus: status,
        position: client.gridPosition
      });

      return {
        success: true,
        message: '客户机状态更新成功',
        data: client
      };
    } catch (error) {
      logger.error('更新客户机状态失败:', error);
      return {
        success: false,
        message: '更新客户机状态失败',
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 添加客户机到网格
   */
  async addClientToGrid(clientData: ClientData): Promise<GridOperationResult> {
    try {
      // 验证客户机数据
      const validation = GridValidator.validateClientData(clientData);
      if (!validation.isValid) {
        return {
          success: false,
          message: '客户机数据验证失败',
          error: validation.errors.join(', ')
        };
      }

      // 检查客户机是否已存在
      if (this.gridData.clients.has(clientData.id)) {
        return {
          success: false,
          message: '客户机已存在',
          error: `客户机 ${clientData.id} 已在网格中`
        };
      }

      // 分配网格位置
      let position = clientData.gridPosition;
      if (!position || !this.isPositionAvailable(position)) {
        const availablePosition = this.findAvailablePosition();
        if (!availablePosition) {
          return {
            success: false,
            message: '网格已满',
            error: '没有可用的网格位置'
          };
        }
        position = availablePosition;
      }

      // 添加客户机到网格
      clientData.gridPosition = position;
      this.gridData.clients.set(clientData.id, clientData);

      // 更新网格单元格
      const cell = this.gridData.cells[position.row][position.col];
      cell.clientData = clientData;
      cell.isEmpty = false;

      // 更新最后更新时间
      this.gridData.lastUpdated = new Date();

      // 发送客户机连接事件
      this.emitGridEvent(GridEventType.CLIENT_CONNECTED, clientData);

      logger.info('客户机已添加到网格', {
        clientId: clientData.id,
        position,
        status: clientData.status
      });

      return {
        success: true,
        message: '客户机添加成功',
        data: clientData
      };
    } catch (error) {
      logger.error('添加客户机到网格失败:', error);
      return {
        success: false,
        message: '添加客户机失败',
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 从网格移除客户机
   */
  async removeClientFromGrid(clientId: string): Promise<GridOperationResult> {
    try {
      const client = this.gridData.clients.get(clientId);
      if (!client) {
        return {
          success: false,
          message: '客户机不存在',
          error: `客户机 ${clientId} 未找到`
        };
      }

      // 清空网格位置
      if (client.gridPosition) {
        const cell = this.gridData.cells[client.gridPosition.row][client.gridPosition.col];
        cell.clientData = undefined;
        cell.isEmpty = true;
      }

      // 从客户机映射中移除
      this.gridData.clients.delete(clientId);

      // 更新最后更新时间
      this.gridData.lastUpdated = new Date();

      // 发送客户机断开事件
      this.emitGridEvent(GridEventType.CLIENT_DISCONNECTED, { clientId });

      logger.info('客户机已从网格移除', {
        clientId,
        position: client.gridPosition
      });

      return {
        success: true,
        message: '客户机移除成功',
        data: { clientId }
      };
    } catch (error) {
      logger.error('从网格移除客户机失败:', error);
      return {
        success: false,
        message: '移除客户机失败',
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 手动分配客户机位置
   */
  async assignClientPosition(
    clientId: string, 
    position: GridPosition
  ): Promise<GridOperationResult> {
    try {
      // 验证位置
      const positionValidation = GridValidator.validateGridPosition(
        position, 
        this.gridData.config
      );
      if (!positionValidation.isValid) {
        return {
          success: false,
          message: '位置验证失败',
          error: positionValidation.errors.join(', ')
        };
      }

      const client = this.gridData.clients.get(clientId);
      if (!client) {
        return {
          success: false,
          message: '客户机不存在',
          error: `客户机 ${clientId} 未找到`
        };
      }

      // 检查目标位置是否可用
      if (!this.isPositionAvailable(position)) {
        return {
          success: false,
          message: '位置不可用',
          error: `位置 (${position.row}, ${position.col}) 已被占用`
        };
      }

      // 清空原位置
      if (client.gridPosition) {
        const oldCell = this.gridData.cells[client.gridPosition.row][client.gridPosition.col];
        oldCell.clientData = undefined;
        oldCell.isEmpty = true;
      }

      // 设置新位置
      client.gridPosition = position;
      const newCell = this.gridData.cells[position.row][position.col];
      newCell.clientData = client;
      newCell.isEmpty = false;

      // 更新最后更新时间
      this.gridData.lastUpdated = new Date();

      logger.info('客户机位置已更新', {
        clientId,
        newPosition: position
      });

      return {
        success: true,
        message: '位置分配成功',
        data: client
      };
    } catch (error) {
      logger.error('分配客户机位置失败:', error);
      return {
        success: false,
        message: '位置分配失败',
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 获取客户机详细信息
   */
  async getClientDetails(clientId: string): Promise<GridOperationResult> {
    try {
      const client = this.gridData.clients.get(clientId);
      if (!client) {
        return {
          success: false,
          message: '客户机不存在',
          error: `客户机 ${clientId} 未找到`
        };
      }

      // 获取额外的详细信息
      const clientStatus = await this.clientManagementService.getClientStatus(clientId);
      
      const details: ClientDetails = {
        ...client,
        sessionInfo: {
          sessionId: `session-${clientId}`,
          startTime: client.connectedAt,
          duration: Date.now() - client.connectedAt.getTime()
        },
        transferHistory: [] // TODO: 从传输历史服务获取
      };

      return {
        success: true,
        message: '获取客户机详情成功',
        data: details
      };
    } catch (error) {
      logger.error('获取客户机详情失败:', error);
      return {
        success: false,
        message: '获取客户机详情失败',
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 刷新网格数据
   */
  async refreshGridData(): Promise<void> {
    try {
      // 获取当前连接的客户机
      const connectedClients = await this.clientManagementService.getConnectedClients();
      
      // 获取FTP服务器的客户机信息
      const ftpClients = this.ftpServiceManager.getFTPServer().getConnectedClients();
      
      // 合并客户机信息
      const allClients = this.mergeClientData(connectedClients, ftpClients);
      
      // 更新网格数据
      await this.updateGridWithClients(allClients);
      
      logger.debug('网格数据刷新完成', { 
        clientCount: allClients.length 
      });
    } catch (error) {
      logger.error('刷新网格数据失败:', error);
    }
  }

  /**
   * 重新配置网格
   */
  async reconfigureGrid(newConfig: GridConfig): Promise<GridOperationResult> {
    try {
      // 验证配置
      const validation = GridValidator.validateGridConfig(newConfig);
      if (!validation.isValid) {
        return {
          success: false,
          message: '配置验证失败',
          error: validation.errors.join(', ')
        };
      }

      const oldConfig = this.gridData.config;
      this.gridData.config = newConfig;

      // 重新初始化网格
      this.initializeGrid();

      // 重新分配现有客户机
      await this.redistributeClients();

      // 发送配置更改事件
      this.emitGridEvent(GridEventType.GRID_CONFIG_CHANGED, {
        oldConfig,
        newConfig
      });

      logger.info('网格配置已更新', {
        oldSize: `${oldConfig.rows}x${oldConfig.cols}`,
        newSize: `${newConfig.rows}x${newConfig.cols}`
      });

      return {
        success: true,
        message: '网格配置更新成功',
        data: this.gridData
      };
    } catch (error) {
      logger.error('重新配置网格失败:', error);
      return {
        success: false,
        message: '网格配置更新失败',
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 初始化网格
   */
  private initializeGrid(): void {
    this.gridData.cells = GridCalculator.initializeEmptyGrid(this.gridData.config);
    this.gridData.lastUpdated = new Date();
  }

  /**
   * 查找可用位置
   */
  private findAvailablePosition(): GridPosition | null {
    if (this.gridData.config.autoAssign) {
      return GridCalculator.findOptimalPosition(
        this.gridData.cells,
        this.gridData.config,
        'center'
      );
    } else {
      return GridCalculator.findNextEmptyPosition(
        this.gridData.cells,
        this.gridData.config
      );
    }
  }

  /**
   * 检查位置是否可用
   */
  private isPositionAvailable(position: GridPosition): boolean {
    if (!GridCalculator.isValidPosition(position, this.gridData.config)) {
      return false;
    }

    const cell = this.gridData.cells[position.row][position.col];
    return cell && cell.isEmpty;
  }

  /**
   * 合并客户机数据
   */
  private mergeClientData(connectedClients: any[], ftpClients: any[]): ClientData[] {
    const clientMap = new Map<string, ClientData>();

    // 处理连接的客户机
    for (const client of connectedClients) {
      const clientData: ClientData = {
        id: client.id,
        ipAddress: client.ipAddress,
        hostname: client.hostname,
        status: StatusMapper.parseStatus(client.status),
        lastSeen: client.lastSeen,
        connectedAt: client.connectedAt || client.lastSeen,
        transferStats: {
          uploadBytes: 0,
          downloadBytes: 0,
          fileCount: 0
        }
      };
      clientMap.set(client.id, clientData);
    }

    // 处理FTP客户机
    for (const ftpClient of ftpClients) {
      const existingClient = clientMap.get(ftpClient.id);
      if (existingClient) {
        existingClient.status = ClientStatus.ONLINE;
      } else {
        const clientData: ClientData = {
          id: ftpClient.id,
          ipAddress: ftpClient.ipAddress,
          hostname: ftpClient.hostname,
          userId: ftpClient.userId,
          status: ClientStatus.ONLINE,
          lastSeen: new Date(),
          connectedAt: new Date(),
          transferStats: {
            uploadBytes: 0,
            downloadBytes: 0,
            fileCount: 0
          }
        };
        clientMap.set(ftpClient.id, clientData);
      }
    }

    return Array.from(clientMap.values());
  }

  /**
   * 使用客户机数据更新网格
   */
  private async updateGridWithClients(clients: ClientData[]): Promise<void> {
    // 清空现有客户机
    for (const row of this.gridData.cells) {
      for (const cell of row) {
        cell.clientData = undefined;
        cell.isEmpty = true;
      }
    }
    this.gridData.clients.clear();

    // 添加新客户机
    for (const client of clients) {
      const existingClient = this.gridData.clients.get(client.id);
      if (existingClient && existingClient.gridPosition) {
        // 保持现有位置
        client.gridPosition = existingClient.gridPosition;
      }

      await this.addClientToGrid(client);
    }

    this.gridData.lastUpdated = new Date();
  }

  /**
   * 重新分配客户机
   */
  private async redistributeClients(): Promise<void> {
    const clients = Array.from(this.gridData.clients.values());
    
    // 清空网格
    this.gridData.clients.clear();
    this.initializeGrid();

    // 重新添加客户机
    for (const client of clients) {
      client.gridPosition = undefined; // 清除旧位置
      await this.addClientToGrid(client);
    }
  }

  /**
   * 启动定时更新
   */
  private startPeriodicUpdate(): void {
    const interval = this.gridData.config.refreshInterval * 1000;
    
    this.updateInterval = setInterval(async () => {
      try {
        await this.refreshGridData();
        this.emitGridEvent(GridEventType.GRID_UPDATED, this.gridData);
      } catch (error) {
        logger.error('定时更新网格数据失败:', error);
      }
    }, interval);
  }

  /**
   * 设置事件监听
   */
  private setupEventListeners(): void {
    // 监听FTP服务器事件
    const ftpServer = this.ftpServiceManager.getFTPServer();
    
    ftpServer.on('clientConnected', async (data) => {
      logger.debug('FTP客户机连接事件', data);
      await this.refreshGridData();
    });

    ftpServer.on('clientDisconnected', async (data) => {
      logger.debug('FTP客户机断开事件', data);
      if (data.clientId) {
        await this.removeClientFromGrid(data.clientId);
      }
    });
  }

  /**
   * 添加或更新客户机
   */
  async addOrUpdateClient(clientData: Partial<ClientData>): Promise<GridOperationResult> {
    if (!clientData.id) {
      return {
        success: false,
        message: '客户机ID不能为空',
        error: '缺少必需的客户机ID'
      };
    }
    
    const fullClientData: ClientData = {
      id: clientData.id,
      ipAddress: clientData.ipAddress || '',
      macAddress: clientData.macAddress,
      hostname: clientData.hostname,
      userId: clientData.userId,
      status: clientData.status || ClientStatus.CONNECTING,
      lastSeen: clientData.lastSeen || new Date(),
      connectedAt: clientData.connectedAt || new Date(),
      transferStats: clientData.transferStats || {
        uploadBytes: 0,
        downloadBytes: 0,
        fileCount: 0
      },
      gridPosition: clientData.gridPosition
    };
    
    return await this.addClientToGrid(fullClientData);
  }

  /**
   * 移除客户机
   */
  async removeClient(clientId: string): Promise<GridOperationResult> {
    return await this.removeClientFromGrid(clientId);
  }

  /**
   * 根据ID获取客户机
   */
  getClientById(clientId: string): ClientData | undefined {
    return this.getClientData(clientId);
  }

  /**
   * 根据状态获取客户机
   */
  getClientsByStatus(status: ClientStatus): ClientData[] {
    return this.getAllClients().filter(client => client.status === status);
  }

  /**
   * 获取网格统计信息
   */
  getGridStats() {
    const distribution = GridCalculator.calculateDistribution(this.gridData.cells);
    const clientsByStatus: Record<ClientStatus, number> = {
      [ClientStatus.ONLINE]: 0,
      [ClientStatus.OFFLINE]: 0,
      [ClientStatus.CONNECTING]: 0,
      [ClientStatus.IDLE]: 0,
      [ClientStatus.TRANSFERRING]: 0
    };

    // 统计各状态客户机数量
    for (const client of this.getAllClients()) {
      clientsByStatus[client.status]++;
    }

    return {
      totalCells: distribution.total,
      occupiedCells: distribution.occupied,
      emptyCells: distribution.empty,
      occupancyRate: distribution.occupancyRate,
      clientsByStatus,
      totalClients: this.getAllClients().length,
      lastUpdateTime: this.gridData.lastUpdated
    };
  }

  /**
   * 启动自动更新
   */
  startAutoUpdate(): void {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
    }

    this.updateInterval = setInterval(() => {
      this.emitGridEvent(GridEventType.GRID_UPDATED, this.getGridData());
    }, this.gridData.config.refreshInterval * 1000);

    logger.info('网格自动更新已启动', {
      interval: this.gridData.config.refreshInterval
    });
  }

  /**
   * 停止自动更新
   */
  stopAutoUpdate(): void {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
      logger.info('网格自动更新已停止');
    }
  }

  /**
   * 清理资源
   */
  cleanup(): void {
    this.stopAutoUpdate();
    this.gridData.clients.clear();
    this.removeAllListeners();
  }



  /**
   * 发送网格事件
   */
  private emitGridEvent(type: GridEventType, data: any): void {
    const event: GridEvent = {
      type,
      data,
      timestamp: new Date()
    };

    this.emit(type, event);
    this.emit('gridEvent', event);
  }
}