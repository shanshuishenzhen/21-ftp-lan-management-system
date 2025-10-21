// 数据库模型类型定义

export interface User {
  id: string;
  username: string;
  passwordHash: string;
  email?: string;
  fullName?: string;
  idCard?: string;              // 身份证号码
  role: 'admin' | 'user' | 'guest'; // 角色
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  lastLogin?: Date;
}

export interface UserCreateRequest {
  username: string;
  password: string;
  email?: string;
  fullName?: string;
  idCard?: string;              // 身份证号码
  role?: 'admin' | 'manager' | 'user' | 'guest'; // 角色
  permissions?: Permission[];
}

export interface UserUpdateRequest {
  email?: string;
  fullName?: string;
  idCard?: string;              // 身份证号码
  role?: 'admin' | 'manager' | 'user' | 'guest'; // 角色
  isActive?: boolean;
  permissions?: Permission[];
}

export interface Permission {
  id: string;
  userId: string;
  resource: string; // 'files', 'software', 'clients', '*'
  actions: string[]; // ['read', 'write', 'delete', 'execute']
  constraints?: {
    paths?: string[];
    clients?: string[];
    rateLimit?: number;
  };
  createdAt: Date;
}

export interface Client {
  id: string;
  ipAddress: string;
  macAddress?: string;
  hostname?: string;
  userId?: string;
  status: 'connected' | 'disconnected' | 'error';
  lastSeen: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ClientConfig {
  id: string;
  clientId: string;
  allowedPaths: string[];
  allowedSoftware: string[];
  transferRateLimit: number; // KB/s, 0 = unlimited
  sessionTimeout: number; // seconds
  createdAt: Date;
  updatedAt: Date;
}

export interface FileTransfer {
  id: string;
  clientId: string;
  userId: string;
  filePath: string;
  fileSize?: number;
  direction: 'upload' | 'download';
  status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'cancelled';
  progress: number; // 0-100
  transferRate?: number; // KB/s
  startTime?: Date;
  endTime?: Date;
  errorMessage?: string;
  checksum?: string;
  createdAt: Date;
}

export interface SoftwareControl {
  id: string;
  clientId: string;
  userId: string;
  softwareName: string;
  action: 'start' | 'stop' | 'kill';
  status: 'pending' | 'success' | 'failed';
  processId?: number;
  commandLine?: string;
  resultMessage?: string;
  executedAt: Date;
}

export interface SystemLog {
  id: string;
  level: 'debug' | 'info' | 'warn' | 'error';
  category: 'auth' | 'file' | 'client' | 'software' | 'system';
  message: string;
  details?: any;
  userId?: string;
  clientId?: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt: Date;
}

export interface Session {
  id: string;
  userId: string;
  clientId?: string;
  tokenHash: string;
  expiresAt: Date;
  isActive: boolean;
  ipAddress?: string;
  userAgent?: string;
  createdAt: Date;
  lastActivity: Date;
}

export interface SystemConfig {
  id: string;
  configKey: string;
  configValue: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface FileAccessControl {
  id: string;
  userId: string;
  clientId?: string;
  pathPattern: string;
  permissions: string[]; // ['read', 'write', 'delete']
  isAllowed: boolean;
  priority: number;
  createdAt: Date;
}

// 查询过滤器接口
export interface UserFilters {
  username?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export interface ClientFilters {
  status?: string;
  userId?: string;
  ipAddress?: string;
  page?: number;
  limit?: number;
}

export interface FileTransferFilters {
  clientId?: string;
  userId?: string;
  status?: string;
  direction?: string;
  startDate?: Date;
  endDate?: Date;
  page?: number;
  limit?: number;
}

export interface SystemLogFilters {
  level?: string;
  category?: string;
  userId?: string;
  clientId?: string;
  startDate?: Date;
  endDate?: Date;
  page?: number;
  limit?: number;
}

// 统计信息接口
export interface TransferStats {
  totalTransfers: number;
  completedTransfers: number;
  failedTransfers: number;
  totalBytes: number;
  averageSpeed: number;
}

export interface ClientStats {
  totalClients: number;
  connectedClients: number;
  disconnectedClients: number;
  errorClients: number;
}

export interface SystemStats {
  users: {
    total: number;
    active: number;
  };
  clients: ClientStats;
  transfers: TransferStats;
  storage: {
    totalSize: number;
    usedSize: number;
    freeSize: number;
  };
}

// 数据库操作结果接口
export interface DatabaseResult<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  affectedRows?: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// Excel导入相关类型
export interface ExcelUserData {
  账号: string;
  密码: string;
  姓名: string;
  身份证号码: string;
  角色: string;
  邮箱?: string;
}

export interface ImportResult {
  total: number;
  success: number;
  failed: number;
  errors: Array<{
    row: number;
    username: string;
    error: string;
  }>;
  users: Array<{
    username: string;
    password: string;
    fullName: string;
    idCard: string;
    role: string;
    status: 'success' | 'failed';
    error?: string;
  }>;
}