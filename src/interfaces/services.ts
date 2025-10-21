// 服务接口定义
import {
  User, Client, FileTransfer, Session, SoftwareStatus, ExecutionLog,
  TransferResult, AuthToken, ClientInfo, ClientStatus, TransferStatus,
  Permission, ClientConfig
} from '@/types';
import { UserCreateRequest, UserUpdateRequest, UserFilters } from '@/types/api';

export interface IUserManagementService {
  // 用户认证
  authenticate(username: string, password: string): Promise<AuthToken>;
  
  // 用户管理
  createUser(userData: UserCreateRequest): Promise<User>;
  updateUser(userId: string, userData: UserUpdateRequest): Promise<User>;
  deleteUser(userId: string): Promise<boolean>;
  listUsers(filters: UserFilters): Promise<User[]>;
  getUserById(userId: string): Promise<User | null>;
  
  // 权限管理
  assignPermissions(userId: string, permissions: Permission[]): Promise<boolean>;
  revokePermissions(userId: string, permissions: Permission[]): Promise<boolean>;
  hasPermission(userId: string, resource: string, action: string): Promise<boolean>;
}

export interface IFileManagementService {
  // 文件传输
  uploadFile(clientId: string, filePath: string, fileData: ArrayBuffer): Promise<TransferResult>;
  downloadFile(clientId: string, filePath: string): Promise<any>;
  deleteFile(clientId: string, filePath: string): Promise<boolean>;
  
  // 路径管理
  validatePath(clientId: string, path: string): Promise<boolean>;
  listAllowedPaths(clientId: string): Promise<string[]>;
  setAllowedPaths(clientId: string, paths: string[]): Promise<boolean>;
  
  // 传输控制
  setTransferRate(clientId: string, rateLimit: number): Promise<boolean>;
  getTransferStatus(transferId: string): Promise<TransferStatus>;
  listTransfers(clientId?: string, status?: string): Promise<FileTransfer[]>;
}

export interface IClientManagementService {
  // 连接管理
  getConnectedClients(): Promise<ClientInfo[]>;
  disconnectClient(clientId: string): Promise<boolean>;
  getClientStatus(clientId: string): Promise<ClientStatus>;
  registerClient(clientInfo: Partial<Client>): Promise<Client>;
  
  // 客户端配置
  updateClientConfig(clientId: string, config: ClientConfig): Promise<boolean>;
  getClientConfig(clientId: string): Promise<ClientConfig>;
  
  // 会话管理
  createSession(clientId: string): Promise<Session>;
  terminateSession(sessionId: string): Promise<boolean>;
  validateSession(sessionId: string): Promise<boolean>;
}

export interface ISoftwareControlService {
  // 软件控制
  startSoftware(clientId: string, softwareName: string): Promise<boolean>;
  stopSoftware(clientId: string, softwareName: string): Promise<boolean>;
  getSoftwareStatus(clientId: string): Promise<SoftwareStatus[]>;
  
  // 白名单管理
  setAllowedSoftware(clientId: string, softwareList: string[]): Promise<boolean>;
  getAllowedSoftware(clientId: string): Promise<string[]>;
  isSoftwareAllowed(clientId: string, softwareName: string): Promise<boolean>;
  
  // 执行监控
  monitorSoftwareExecution(clientId: string): Promise<ExecutionLog[]>;
  logSoftwareAction(clientId: string, softwareName: string, action: 'start' | 'stop', success: boolean, error?: string): Promise<void>;
}

export interface ILogService {
  // 日志记录
  logInfo(message: string, metadata?: any): Promise<void>;
  logError(message: string, error?: Error, metadata?: any): Promise<void>;
  logWarning(message: string, metadata?: any): Promise<void>;
  logDebug(message: string, metadata?: any): Promise<void>;
  
  // 日志查询
  getLogs(filters: LogFilters): Promise<LogEntry[]>;
  searchLogs(query: string, filters?: LogFilters): Promise<LogEntry[]>;
}

export interface LogFilters {
  level?: 'info' | 'error' | 'warning' | 'debug';
  startDate?: Date;
  endDate?: Date;
  userId?: string;
  clientId?: string;
  limit?: number;
  offset?: number;
}

export interface LogEntry {
  id: string;
  level: string;
  message: string;
  timestamp: Date;
  userId?: string;
  clientId?: string;
  metadata?: any;
}

export interface IFTPServer {
  start(port: number): Promise<void>;
  stop(): Promise<void>;
  isRunning(): boolean;
  getConnectedClients(): Client[];
  disconnectClient(clientId: string): Promise<boolean>;
}

export interface ITransferController {
  startTransfer(transfer: FileTransfer): Promise<void>;
  pauseTransfer(transferId: string): Promise<void>;
  resumeTransfer(transferId: string): Promise<void>;
  cancelTransfer(transferId: string): Promise<void>;
  getTransferProgress(transferId: string): Promise<number>;
  setRateLimit(transferId: string, rateLimit: number): Promise<void>;
}

// 进程监控服务接口
export interface IProcessMonitorService {
  updateClientProcesses(clientId: string, processes: any[]): Promise<void>;
  getClientProcesses(clientId: string): Promise<any[]>;
  getProcessDetails(clientId: string, processId: number): Promise<any | null>;
  terminateProcess(clientId: string, processId: number, force?: boolean): Promise<boolean>;
  suspendProcess(clientId: string, processId: number): Promise<boolean>;
  resumeProcess(clientId: string, processId: number): Promise<boolean>;
  createProcessRule(rule: any): Promise<any>;
  getProcessAlerts(clientId?: string, severity?: string): any[];
  resolveAlert(alertId: string): Promise<boolean>;
  getProcessStatistics(clientId: string, hours?: number): Promise<any>;
}