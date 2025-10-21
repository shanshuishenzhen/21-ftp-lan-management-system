// 客户机网格管理相关类型定义

/**
 * 客户机状态枚举
 */
export enum ClientStatus {
  ONLINE = 'online',            // 在线
  OFFLINE = 'offline',          // 离线
  CONNECTING = 'connecting',    // 连接中
  IDLE = 'idle',               // 空闲
  TRANSFERRING = 'transferring' // 传输中
}

/**
 * 客户机数据模型
 */
export interface ClientData {
  id: string;                    // 客户机唯一标识
  ipAddress: string;             // IP地址
  macAddress?: string;           // MAC地址
  hostname?: string;             // 主机名
  userId?: string;               // 关联用户ID
  status: ClientStatus;          // 连接状态
  lastSeen: Date;               // 最后活动时间
  connectedAt: Date;            // 连接时间
  transferStats: {              // 传输统计
    uploadBytes: number;
    downloadBytes: number;
    fileCount: number;
  };
  gridPosition?: {              // 网格位置
    row: number;
    col: number;
  };
}

/**
 * 网格配置模型
 */
export interface GridConfig {
  rows: number;                 // 行数 (2-10)
  cols: number;                 // 列数 (2-10)
  cellSize: 'small' | 'medium' | 'large';  // 单元格大小
  autoAssign: boolean;          // 自动分配位置
  showEmptyCells: boolean;      // 显示空单元格
  refreshInterval: number;      // 刷新间隔(秒)
}

/**
 * 网格位置
 */
export interface GridPosition {
  row: number;
  col: number;
}

/**
 * 网格单元格数据
 */
export interface GridCell {
  position: GridPosition;
  clientData?: ClientData;
  isEmpty: boolean;
}

/**
 * 网格数据
 */
export interface GridData {
  config: GridConfig;
  cells: GridCell[][];
  clients: Map<string, ClientData>;
  lastUpdated: Date;
}

/**
 * 客户机状态更新事件
 */
export interface ClientStatusUpdate {
  clientId: string;
  status: ClientStatus;
  timestamp: Date;
  metadata?: any;
}

/**
 * 网格事件类型
 */
export enum GridEventType {
  CLIENT_CONNECTED = 'client:connected',
  CLIENT_DISCONNECTED = 'client:disconnected',
  CLIENT_STATUS_CHANGED = 'client:status',
  GRID_CONFIG_CHANGED = 'grid:config',
  GRID_UPDATED = 'grid:update'
}

/**
 * 网格事件数据
 */
export interface GridEvent {
  type: GridEventType;
  data: any;
  timestamp: Date;
}

/**
 * 客户机详细信息
 */
export interface ClientDetails extends ClientData {
  sessionInfo?: {
    sessionId: string;
    startTime: Date;
    duration: number;
  };
  systemInfo?: {
    os: string;
    version: string;
    architecture: string;
  };
  networkInfo?: {
    gateway: string;
    subnet: string;
    dns: string[];
  };
  transferHistory: Array<{
    id: string;
    fileName: string;
    direction: 'upload' | 'download';
    size: number;
    timestamp: Date;
    status: 'completed' | 'failed';
  }>;
}

/**
 * 网格配置验证规则
 */
export interface GridConfigValidation {
  rows: {
    min: number;
    max: number;
  };
  cols: {
    min: number;
    max: number;
  };
  refreshInterval: {
    min: number;
    max: number;
  };
}

/**
 * 网格操作结果
 */
export interface GridOperationResult {
  success: boolean;
  message: string;
  data?: any;
  error?: string;
}

/**
 * 客户机管理操作类型
 */
export enum ClientOperation {
  DISCONNECT = 'disconnect',
  VIEW_DETAILS = 'view_details',
  VIEW_HISTORY = 'view_history',
  ASSIGN_POSITION = 'assign_position'
}

/**
 * 客户机管理操作请求
 */
export interface ClientOperationRequest {
  clientId: string;
  operation: ClientOperation;
  parameters?: any;
}

/**
 * 网格统计信息
 */
export interface GridStats {
  totalCells: number;
  occupiedCells: number;
  emptyCells: number;
  clientsByStatus: Record<ClientStatus, number>;
  lastUpdateTime: Date;
}

/**
 * WebSocket消息类型
 */
export interface WebSocketMessage {
  type: string;
  payload: any;
  timestamp: Date;
}

/**
 * 网格搜索过滤器
 */
export interface GridSearchFilter {
  status?: ClientStatus;
  ipAddress?: string;
  hostname?: string;
  userId?: string;
  dateRange?: {
    start: Date;
    end: Date;
  };
}

/**
 * 分页参数
 */
export interface PaginationParams {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}