// WebSocket实时通信服务
import { Server as SocketIOServer, Socket } from 'socket.io';
import { Server as HTTPServer } from 'http';
import { GridManagerService } from './grid-manager.service';
import { GridEventType, GridEvent } from '../types';
import { logger } from '@/utils';

/**
 * WebSocket服务类
 * 处理网格管理的实时通信
 */
export class WebSocketService {
  private static instance: WebSocketService;
  private io?: SocketIOServer;
  private gridManagerService: GridManagerService;
  private connectedClients: Map<string, Socket> = new Map();

  private constructor() {
    this.gridManagerService = GridManagerService.getInstance();
    this.setupGridEventHandlers();
  }

  /**
   * 获取单例实例
   */
  static getInstance(): WebSocketService {
    if (!WebSocketService.instance) {
      WebSocketService.instance = new WebSocketService();
    }
    return WebSocketService.instance;
  }

  /**
   * 初始化WebSocket服务器
   */
  initialize(httpServer: HTTPServer): void {
    this.io = new SocketIOServer(httpServer, {
      cors: {
        origin: "*",
        methods: ["GET", "POST"]
      },
      transports: ['websocket', 'polling']
    });

    // 创建网格管理命名空间
    const gridNamespace = this.io.of('/grid');
    
    gridNamespace.on('connection', (socket: Socket) => {
      this.handleConnection(socket);
    });

    logger.info('WebSocket服务器已初始化');
  }

  /**
   * 处理客户端连接
   */
  private handleConnection(socket: Socket): void {
    const clientId = socket.id;
    this.connectedClients.set(clientId, socket);

    logger.info('WebSocket客户端连接', { clientId });

    // 发送初始数据
    this.sendInitialData(socket);

    // 设置事件处理器
    this.setupSocketEventHandlers(socket);

    // 处理断开连接
    socket.on('disconnect', (reason) => {
      this.handleDisconnection(socket, reason);
    });
  }

  /**
   * 处理客户端断开连接
   */
  private handleDisconnection(socket: Socket, reason: any): void {
    const clientId = socket.id;
    this.connectedClients.delete(clientId);

    logger.info('WebSocket客户端断开连接', { clientId, reason });
  }

  /**
   * 发送初始数据
   */
  private sendInitialData(socket: Socket): void {
    try {
      logger.info('开始发送初始数据', { clientId: socket.id });
      
      // 发送网格配置
      const config = this.gridManagerService.getGridConfig();
      logger.info('发送网格配置', { config });
      socket.emit('grid:config', {
        type: 'initial',
        data: config,
        timestamp: new Date().toISOString()
      });

      // 发送网格数据
      const gridData = this.gridManagerService.getGridData();
      logger.info('发送网格数据', { 
        clientCount: gridData.clients ? gridData.clients.size : 0,
        cellsLength: gridData.cells.length 
      });
      const clientCount = gridData.clients ? gridData.clients.size : 0;
      logger.info('计算客户机数量', { clientCount, hasClients: !!gridData.clients });
      
      socket.emit('grid:data', {
        type: 'initial',
        data: {
          config: gridData.config,
          cells: gridData.cells,
          clientCount: clientCount,
          lastUpdated: gridData.lastUpdated
        },
        timestamp: new Date().toISOString()
      });

      // 发送统计信息
      const stats = this.gridManagerService.getGridStats();
      logger.info('发送网格统计', { stats });
      socket.emit('grid:stats', {
        type: 'initial',
        data: stats,
        timestamp: new Date().toISOString()
      });

      logger.info('已发送初始数据', { clientId: socket.id });
    } catch (error) {
      logger.error('发送初始数据失败:', error);
    }
  }

  /**
   * 设置Socket事件处理器
   */
  private setupSocketEventHandlers(socket: Socket): void {
    // 订阅网格更新
    socket.on('grid:subscribe', () => {
      socket.join('grid-updates');
      logger.debug('客户端订阅网格更新', { clientId: socket.id });
    });

    // 取消订阅网格更新
    socket.on('grid:unsubscribe', () => {
      socket.leave('grid-updates');
      logger.debug('客户端取消订阅网格更新', { clientId: socket.id });
    });

    // 请求网格数据
    socket.on('grid:request-data', () => {
      this.sendInitialData(socket);
    });

    // 客户机操作请求
    socket.on('client:operation', async (data: any) => {
      try {
        const { clientId, operation, parameters } = data;
        const result = await this.gridManagerService.executeClientOperation({
          clientId,
          operation,
          parameters
        });

        socket.emit('client:operation-result', {
          requestId: data.requestId,
          success: result.success,
          message: result.message,
          data: result.data,
          error: result.error,
          timestamp: new Date().toISOString()
        });
      } catch (error) {
        logger.error('处理客户机操作失败:', error);
        socket.emit('client:operation-result', {
          requestId: data.requestId,
          success: false,
          message: '操作执行失败',
          error: error instanceof Error ? error.message : '未知错误',
          timestamp: new Date().toISOString()
        });
      }
    });

    // 配置更新请求
    socket.on('config:update', async (data: any) => {
      try {
        const result = await this.gridManagerService.updateGridConfig(data.config);
        
        socket.emit('config:update-result', {
          requestId: data.requestId,
          success: result.success,
          message: result.message,
          data: result.data,
          error: result.error,
          timestamp: new Date().toISOString()
        });
      } catch (error) {
        logger.error('更新配置失败:', error);
        socket.emit('config:update-result', {
          requestId: data.requestId,
          success: false,
          message: '配置更新失败',
          error: error instanceof Error ? error.message : '未知错误',
          timestamp: new Date().toISOString()
        });
      }
    });

    // 错误处理
    socket.on('error', (error: any) => {
      logger.error('Socket错误:', error);
    });
  }

  /**
   * 设置网格事件处理器
   */
  private setupGridEventHandlers(): void {
    // 监听网格管理器的所有事件
    this.gridManagerService.on('gridEvent', (event: GridEvent) => {
      this.broadcastGridEvent(event);
    });

    // 监听特定事件类型
    this.gridManagerService.on(GridEventType.CLIENT_CONNECTED, (data) => {
      this.broadcastToRoom('grid-updates', 'client:connected', {
        type: 'client_connected',
        data,
        timestamp: new Date().toISOString()
      });
    });

    this.gridManagerService.on(GridEventType.CLIENT_DISCONNECTED, (data) => {
      this.broadcastToRoom('grid-updates', 'client:disconnected', {
        type: 'client_disconnected',
        data,
        timestamp: new Date().toISOString()
      });
    });

    this.gridManagerService.on(GridEventType.CLIENT_STATUS_CHANGED, (data) => {
      this.broadcastToRoom('grid-updates', 'client:status-changed', {
        type: 'client_status_changed',
        data,
        timestamp: new Date().toISOString()
      });
    });

    this.gridManagerService.on(GridEventType.GRID_CONFIG_CHANGED, (data) => {
      this.broadcastToRoom('grid-updates', 'grid:config-changed', {
        type: 'grid_config_changed',
        data,
        timestamp: new Date().toISOString()
      });
    });

    this.gridManagerService.on(GridEventType.GRID_UPDATED, (data) => {
      this.broadcastToRoom('grid-updates', 'grid:updated', {
        type: 'grid_updated',
        data: {
          config: data.config,
          cells: data.cells,
          clientCount: data.clients ? data.clients.size : 0,
          lastUpdated: data.lastUpdated
        },
        timestamp: new Date().toISOString()
      });
    });
  }

  /**
   * 广播网格事件
   */
  private broadcastGridEvent(event: GridEvent): void {
    if (!this.io) return;

    this.io.of('/grid').to('grid-updates').emit('grid:event', {
      type: event.type,
      data: event.data,
      timestamp: event.timestamp.toISOString()
    });
  }

  /**
   * 向指定房间广播消息
   */
  private broadcastToRoom(room: string, event: string, data: any): void {
    if (!this.io) return;

    this.io.of('/grid').to(room).emit(event, data);
  }

  /**
   * 向所有连接的客户端广播消息
   */
  public broadcast(event: string, data: any): void {
    if (!this.io) return;

    this.io.of('/grid').emit(event, data);
  }

  /**
   * 向特定客户端发送消息
   */
  public sendToClient(clientId: string, event: string, data: any): void {
    const socket = this.connectedClients.get(clientId);
    if (socket) {
      socket.emit(event, data);
    }
  }

  /**
   * 获取连接的客户端数量
   */
  public getConnectedClientCount(): number {
    return this.connectedClients.size;
  }

  /**
   * 获取所有连接的客户端ID
   */
  public getConnectedClientIds(): string[] {
    return Array.from(this.connectedClients.keys());
  }

  /**
   * 强制刷新所有客户端数据
   */
  public refreshAllClients(): void {
    this.connectedClients.forEach((socket) => {
      this.sendInitialData(socket);
    });
  }

  /**
   * 关闭WebSocket服务
   */
  public shutdown(): void {
    if (this.io) {
      this.io.close();
      this.io = undefined;
    }
    
    this.connectedClients.clear();
    logger.info('WebSocket服务已关闭');
  }
}