// 核心数据类型定义

export interface User {
  id: string;
  username: string;
  passwordHash: string;
  permissions: Permission[];
  createdAt: Date;
  updatedAt: Date;
  isActive: boolean;
}

export interface Permission {
  resource: string; // 'files', 'software', 'clients'
  actions: string[]; // ['read', 'write', 'delete', 'execute']
  constraints?: {
    paths?: string[];
    clients?: string[];
    rateLimit?: number;
  };
}

export interface Client {
  id: string;
  ipAddress: string;
  macAddress: string;
  hostname: string;
  userId: string;
  status: 'connected' | 'disconnected' | 'error';
  lastSeen: Date;
  config: ClientConfig;
}

export interface ClientConfig {
  allowedPaths: string[];
  allowedSoftware: string[];
  transferRateLimit: number;
  sessionTimeout: number;
}

export interface FileTransfer {
  id: string;
  clientId: string;
  userId: string;
  filePath: string;
  direction: 'upload' | 'download';
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  progress: number;
  startTime: Date;
  endTime?: Date;
  errorMessage?: string;
}

export interface Session {
  id: string;
  clientId: string;
  userId: string;
  createdAt: Date;
  expiresAt: Date;
  isActive: boolean;
}

export interface SoftwareStatus {
  name: string;
  isRunning: boolean;
  processId?: number;
  startTime?: Date;
}

export interface ExecutionLog {
  id: string;
  clientId: string;
  softwareName: string;
  action: 'start' | 'stop';
  timestamp: Date;
  success: boolean;
  errorMessage?: string;
}

export interface TransferResult {
  transferId: string;
  success: boolean;
  message: string;
  bytesTransferred?: number;
}

export interface AuthToken {
  token: string;
  expiresIn: number;
  user: User;
}

export interface ClientInfo {
  id: string;
  ipAddress: string;
  hostname: string;
  status: string;
  lastSeen: Date;
  connectedAt: Date;
}

export interface ClientStatus {
  id: string;
  isConnected: boolean;
  lastHeartbeat: Date;
  activeTransfers: number;
  runningSoftware: SoftwareStatus[];
}

export interface TransferStatus {
  id: string;
  progress: number;
  speed: number; // bytes per second
  estimatedTimeRemaining: number; // seconds
  status: string;
}// 进程相关类型

export interface ProcessInfo {
  processId: number;
  name: string;
  cpuUsage: number;
  memoryUsage: number;
  startTime: Date;
  status: 'running' | 'stopped' | 'suspended';
  path?: string;
  commandLine?: string;
}

export interface ProcessRule {
  id: string;
  name: string;
  description?: string;
  condition: {
    processName?: string;
    cpuThreshold?: number;
    memoryThreshold?: number;
    maxRunTime?: number;
  };
  action: 'terminate' | 'suspend' | 'log';
  severity: 'low' | 'medium' | 'high' | 'critical';
  isEnabled: boolean;
  clientFilter?: {
    clientIds?: string[];
    groups?: string[];
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface ProcessAlert {
  id: string;
  clientId: string;
  processId: number;
  processName: string;
  ruleId: string;
  ruleName: string;
  alertType: 'high_cpu' | 'high_memory' | 'long_running' | 'other';
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  timestamp: Date;
  isResolved: boolean;
  resolvedAt?: Date;
  metadata?: any;
}

export interface ProcessMonitorData {
  clientId: string;
  processes: ProcessInfo[];
  timestamp: Date;
  systemMetrics: {
    cpuUsage: number;
    memoryUsage: number;
    diskUsage: number;
    networkUsage: number;
  };
}