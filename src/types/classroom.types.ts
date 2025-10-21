// 多媒体教室管理系统类型定义

export interface GridConfig {
  id: string;
  rows: number;
  cols: number;
  layout_data?: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface GridLayoutData {
  type: 'classroom' | 'computer_lab' | 'custom';
  teacherPosition?: {
    row: number;
    col: number;
  };
  specialPositions?: Array<{
    row: number;
    col: number;
    type: 'projector' | 'server' | 'empty';
  }>;
}

export interface ClientSession {
  id: string;
  client_name: string;
  ip_address: string;
  status: ClientStatus;
  position?: string; // JSON格式: {"row": 1, "col": 2}
  system_info?: string; // JSON格式的系统信息
  screen_thumbnail?: string; // 屏幕缩略图的base64数据
  last_seen: string;
  connected_at: string;
}

export interface ClientPosition {
  row: number;
  col: number;
}

export interface ClientSystemInfo {
  os: string;
  cpu: string;
  memory: string;
  disk: string;
  network: string;
  screen_resolution: string;
  last_activity: string;
}

export enum ClientStatus {
  ONLINE = 'online',
  OFFLINE = 'offline',
  BUSY = 'busy',
  TRANSFERRING = 'transferring'
}

export interface Message {
  id: string;
  from_user_id: string;
  to_client_id?: string; // NULL表示广播消息
  message_type: MessageType;
  content: string;
  status: MessageStatus;
  sent_at: string;
  read_at?: string;
}

export enum MessageType {
  INFO = 'info',
  WARNING = 'warning',
  ERROR = 'error',
  SYSTEM = 'system'
}

export enum MessageStatus {
  SENT = 'sent',
  DELIVERED = 'delivered',
  READ = 'read'
}

export interface FileTransferTask {
  id: string;
  from_user_id: string;
  to_client_id: string;
  file_path: string;
  target_path?: string;
  status: TransferStatus;
  file_size: number;
  transferred_bytes: number;
  transfer_speed: number;
  started_at?: string;
  completed_at?: string;
  error_message?: string;
  created_at: string;
}

export enum TransferStatus {
  PENDING = 'pending',
  TRANSFERRING = 'transferring',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled'
}

export interface ClassroomOperation {
  id: string;
  teacher_id: string;
  operation_type: OperationType;
  target_clients: string; // JSON数组，目标客户机ID列表
  parameters?: string; // JSON格式的操作参数
  status: OperationStatus;
  result_message?: string;
  executed_at: string;
}

export enum OperationType {
  LOCK_SCREEN = 'lock_screen',
  UNLOCK_SCREEN = 'unlock_screen',
  RESTART = 'restart',
  SHUTDOWN = 'shutdown',
  SEND_MESSAGE = 'send_message',
  TRANSFER_FILE = 'transfer_file',
  MONITOR_SCREEN = 'monitor_screen',
  REMOTE_CONTROL = 'remote_control'
}

export enum OperationStatus {
  PENDING = 'pending',
  EXECUTING = 'executing',
  COMPLETED = 'completed',
  FAILED = 'failed'
}

export interface StudentGroup {
  id: string;
  group_name: string;
  description?: string;
  teacher_id: string;
  created_at: string;
}

export interface GroupMember {
  id: string;
  group_id: string;
  client_id: string;
  joined_at: string;
}

// Socket.io 事件类型定义
export interface SocketEvents {
  // 客户端连接事件
  'client:connect': (data: {
    client_name: string;
    ip_address: string;
    system_info: ClientSystemInfo;
    position?: ClientPosition;
  }) => void;

  // 客户端断开连接事件
  'client:disconnect': (client_id: string) => void;

  // 客户端状态更新事件
  'client:status_update': (data: {
    client_id: string;
    status: ClientStatus;
    system_info?: ClientSystemInfo;
    screen_thumbnail?: string;
  }) => void;

  // 教师控制事件
  'teacher:operation': (data: {
    operation_type: OperationType;
    target_clients: string[];
    parameters?: any;
  }) => void;

  // 消息广播事件
  'message:broadcast': (data: {
    from_user_id: string;
    content: string;
    message_type: MessageType;
    target_clients?: string[];
  }) => void;

  // 文件传输事件
  'file:transfer_start': (data: {
    task_id: string;
    file_path: string;
    target_path: string;
    file_size: number;
  }) => void;

  'file:transfer_progress': (data: {
    task_id: string;
    transferred_bytes: number;
    transfer_speed: number;
  }) => void;

  'file:transfer_complete': (data: {
    task_id: string;
    status: TransferStatus;
    error_message?: string;
  }) => void;

  // 网格更新事件
  'grid:update': (data: {
    client_sessions: ClientSession[];
    grid_config: GridConfig;
  }) => void;
}

// API 响应类型
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export interface GridData {
  config: GridConfig;
  clients: ClientSession[];
  layout: GridLayoutData;
}

export interface ClassroomStats {
  total_clients: number;
  online_clients: number;
  offline_clients: number;
  busy_clients: number;
  transferring_clients: number;
  active_transfers: number;
  total_messages: number;
  unread_messages: number;
}

// 教师控制台相关类型
export interface TeacherConsoleState {
  selectedClients: string[];
  currentOperation?: OperationType;
  isOperationInProgress: boolean;
  messageContent: string;
  transferFiles: File[];
}

export interface ClientGridItem {
  client?: ClientSession;
  position: ClientPosition;
  isEmpty: boolean;
  isSelected: boolean;
  isTeacherPosition: boolean;
}