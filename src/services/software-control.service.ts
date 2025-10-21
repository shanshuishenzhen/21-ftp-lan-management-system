// 软件控制服务
import { EventEmitter } from 'events';
import { ISoftwareControlService } from '@/interfaces/services';
import { SoftwareStatus, ExecutionLog } from '@/types';
import { RepositoryFactory } from '@/repositories';
import { DatabaseManager } from '@/database/connection';
import { Validator } from '@/utils/validation';
import { 
  ValidationError, 
  ClientNotConnectedError,
  SoftwareNotAllowedError,
  DatabaseError 
} from '@/utils/errors';
import { logger, generateId } from '@/utils';

export interface SoftwareCommand {
  id: string;
  clientId: string;
  softwareName: string;
  action: 'start' | 'stop' | 'restart' | 'kill';
  parameters?: string[];
  workingDirectory?: string;
  environment?: { [key: string]: string };
  timeout?: number; // seconds
  priority?: 'low' | 'normal' | 'high';
  createdAt: Date;
  executedAt?: Date;
  completedAt?: Date;
  status: 'pending' | 'executing' | 'completed' | 'failed' | 'timeout';
  result?: {
    success: boolean;
    processId?: number;
    exitCode?: number;
    output?: string;
    error?: string;
  };
}

export interface ProcessInfo {
  processId: number;
  name: string;
  path: string;
  arguments: string[];
  startTime: Date;
  cpuUsage: number;
  memoryUsage: number;
  status: 'running' | 'suspended' | 'terminated';
  parentProcessId?: number;
  childProcesses?: number[];
}

export interface SoftwarePolicy {
  id: string;
  name: string;
  clientPattern?: string; // 客户端匹配模式
  timeRestrictions?: {
    allowedHours: { start: string; end: string }[];
    allowedDays: number[]; // 0-6, 0=Sunday
    timezone?: string;
  };
  resourceLimits?: {
    maxCpuUsage: number; // percentage
    maxMemoryUsage: number; // MB
    maxProcesses: number;
    maxExecutionTime: number; // seconds
  };
  allowedSoftware: string[];
  blockedSoftware: string[];
  isActive: boolean;
  priority: number;
}

export class SoftwareControlService extends EventEmitter implements ISoftwareControlService {
  private clientRepository = RepositoryFactory.getClientRepository();
  private redisClient = DatabaseManager.getInstance().getRedisClient();
  
  private pendingCommands = new Map<string, SoftwareCommand>();
  private runningProcesses = new Map<string, Map<string, ProcessInfo>>();
  private softwarePolicies = new Map<string, SoftwarePolicy>();
  private commandQueue: SoftwareCommand[] = [];
  
  private commandTimeout = 30000; // 30秒
  private processMonitorInterval = 10000; // 10秒
  private monitorInterval: NodeJS.Timeout | null = null;

  constructor() {
    super();
    this.loadSoftwarePolicies();
    this.startProcessMonitoring();
    this.startCommandProcessor();
  }

  /**
   * 启动软件
   */
  async startSoftware(clientId: string, softwareName: string, options?: {
    parameters?: string[];
    workingDirectory?: string;
    environment?: { [key: string]: string };
    timeout?: number;
  }): Promise<boolean> {
    try {
      Validator.validateRequired(clientId, '客户端ID');
      Validator.validateRequired(softwareName, '软件名称');

      // 检查客户端是否存在且已连接
      const client = await this.clientRepository.findById(clientId);
      if (!client || client.status !== 'connected') {
        throw new ClientNotConnectedError('客户端未连接');
      }

      // 检查软件是否在白名单中
      const isAllowed = await this.isSoftwareAllowed(clientId, softwareName);
      if (!isAllowed) {
        throw new SoftwareNotAllowedError(`软件 ${softwareName} 不在允许列表中`);
      }

      // 检查软件策略
      await this.validateSoftwarePolicy(clientId, softwareName, 'start');

      // 检查软件是否已在运行
      const isRunning = await this.isSoftwareRunning(clientId, softwareName);
      if (isRunning) {
        logger.warn('软件已在运行', { clientId, softwareName });
        return true;
      }

      // 创建启动命令
      const command: SoftwareCommand = {
        id: generateId(),
        clientId,
        softwareName,
        action: 'start',
        parameters: options?.parameters,
        workingDirectory: options?.workingDirectory,
        environment: options?.environment,
        timeout: options?.timeout || 30,
        priority: 'normal',
        createdAt: new Date(),
        status: 'pending'
      };

      // 添加到命令队列
      await this.queueCommand(command);

      logger.info('软件启动命令已创建', {
        commandId: command.id,
        clientId,
        softwareName
      });

      return true;

    } catch (error) {
      if (error instanceof ValidationError || 
          error instanceof ClientNotConnectedError || 
          error instanceof SoftwareNotAllowedError) {
        throw error;
      }
      logger.error('启动软件失败:', error);
      throw new DatabaseError('启动软件失败');
    }
  }

  /**
   * 停止软件
   */
  async stopSoftware(clientId: string, softwareName: string, force: boolean = false): Promise<boolean> {
    try {
      Validator.validateRequired(clientId, '客户端ID');
      Validator.validateRequired(softwareName, '软件名称');

      // 检查客户端是否存在且已连接
      const client = await this.clientRepository.findById(clientId);
      if (!client || client.status !== 'connected') {
        throw new ClientNotConnectedError('客户端未连接');
      }

      // 检查软件是否在运行
      const isRunning = await this.isSoftwareRunning(clientId, softwareName);
      if (!isRunning) {
        logger.warn('软件未在运行', { clientId, softwareName });
        return true;
      }

      // 创建停止命令
      const command: SoftwareCommand = {
        id: generateId(),
        clientId,
        softwareName,
        action: force ? 'kill' : 'stop',
        timeout: 15,
        priority: 'high',
        createdAt: new Date(),
        status: 'pending'
      };

      // 添加到命令队列
      await this.queueCommand(command);

      logger.info('软件停止命令已创建', {
        commandId: command.id,
        clientId,
        softwareName,
        force
      });

      return true;

    } catch (error) {
      if (error instanceof ValidationError || error instanceof ClientNotConnectedError) {
        throw error;
      }
      logger.error('停止软件失败:', error);
      throw new DatabaseError('停止软件失败');
    }
  }

  /**
   * 获取软件状态
   */
  async getSoftwareStatus(clientId: string): Promise<SoftwareStatus[]> {
    try {
      Validator.validateRequired(clientId, '客户端ID');

      const clientProcesses = this.runningProcesses.get(clientId) || new Map();
      const statusList: SoftwareStatus[] = [];

      // 从Redis获取最新的进程信息
      const processData = await this.redisClient.get(`processes:${clientId}`);
      if (processData) {
        const processes: ProcessInfo[] = JSON.parse(processData);
        
        // 按软件名称分组
        const softwareGroups = new Map<string, ProcessInfo[]>();
        processes.forEach(process => {
          const softwareName = this.extractSoftwareName(process.name);
          if (!softwareGroups.has(softwareName)) {
            softwareGroups.set(softwareName, []);
          }
          softwareGroups.get(softwareName)!.push(process);
        });

        // 创建状态列表
        softwareGroups.forEach((processes, softwareName) => {
          const mainProcess = processes[0]; // 主进程
          statusList.push({
            name: softwareName,
            isRunning: processes.some(p => p.status === 'running'),
            processId: mainProcess.processId,
            startTime: mainProcess.startTime
          });
        });
      }

      logger.debug('获取软件状态成功', { clientId, count: statusList.length });
      return statusList;

    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      logger.error('获取软件状态失败:', error);
      throw new DatabaseError('获取软件状态失败');
    }
  }

  /**
   * 设置允许的软件列表
   */
  async setAllowedSoftware(clientId: string, softwareList: string[]): Promise<boolean> {
    try {
      Validator.validateRequired(clientId, '客户端ID');
      Validator.validateArray(softwareList, '软件列表');

      // 检查客户端是否存在
      const client = await this.clientRepository.findById(clientId);
      if (!client) {
        throw new ClientNotConnectedError('客户端不存在');
      }

      // 更新客户端配置
      const updatedConfig = {
        ...client.config,
        allowedSoftware: softwareList
      };

      await this.clientRepository.updateClientConfig(clientId, updatedConfig);

      // 通知客户端配置更新
      await this.notifyConfigUpdate(clientId, 'allowedSoftware', softwareList);

      logger.info('允许软件列表更新成功', {
        clientId,
        softwareCount: softwareList.length
      });

      this.emit('allowedSoftwareUpdated', { clientId, softwareList });
      return true;

    } catch (error) {
      if (error instanceof ValidationError || error instanceof ClientNotConnectedError) {
        throw error;
      }
      logger.error('设置允许软件列表失败:', error);
      throw new DatabaseError('设置允许软件列表失败');
    }
  }

  /**
   * 获取允许的软件列表
   */
  async getAllowedSoftware(clientId: string): Promise<string[]> {
    try {
      Validator.validateRequired(clientId, '客户端ID');

      const client = await this.clientRepository.findById(clientId);
      if (!client) {
        throw new ClientNotConnectedError('客户端不存在');
      }

      return client.config.allowedSoftware;

    } catch (error) {
      if (error instanceof ValidationError || error instanceof ClientNotConnectedError) {
        throw error;
      }
      logger.error('获取允许软件列表失败:', error);
      throw new DatabaseError('获取允许软件列表失败');
    }
  }

  /**
   * 检查软件是否允许运行
   */
  async isSoftwareAllowed(clientId: string, softwareName: string): Promise<boolean> {
    try {
      const allowedSoftware = await this.getAllowedSoftware(clientId);
      
      // 如果列表为空，表示没有限制
      if (allowedSoftware.length === 0) {
        return true;
      }

      // 检查是否在允许列表中（支持通配符匹配）
      return allowedSoftware.some(pattern => {
        if (pattern === '*') return true;
        if (pattern.includes('*')) {
          const regex = new RegExp(pattern.replace(/\*/g, '.*'), 'i');
          return regex.test(softwareName);
        }
        return pattern.toLowerCase() === softwareName.toLowerCase();
      });

    } catch (error) {
      logger.error('检查软件权限失败:', error);
      return false;
    }
  }

  /**
   * 监控软件执行
   */
  async monitorSoftwareExecution(clientId: string): Promise<ExecutionLog[]> {
    try {
      Validator.validateRequired(clientId, '客户端ID');

      // 从Redis获取执行日志
      const logsKey = `execution_logs:${clientId}`;
      const logs = await this.redisClient.lRange(logsKey, 0, 99); // 最近100条

      const executionLogs: ExecutionLog[] = logs.map(logData => {
        const log = JSON.parse(logData);
        return {
          id: log.id,
          clientId: log.clientId,
          softwareName: log.softwareName,
          action: log.action,
          timestamp: new Date(log.timestamp),
          success: log.success,
          errorMessage: log.errorMessage
        };
      });

      return executionLogs;

    } catch (error) {
      logger.error('监控软件执行失败:', error);
      return [];
    }
  }

  /**
   * 记录软件操作日志
   */
  async logSoftwareAction(
    clientId: string, 
    softwareName: string, 
    action: 'start' | 'stop', 
    success: boolean, 
    error?: string
  ): Promise<void> {
    try {
      const log: ExecutionLog = {
        id: generateId(),
        clientId,
        softwareName,
        action,
        timestamp: new Date(),
        success,
        errorMessage: error
      };

      // 存储到Redis
      const logsKey = `execution_logs:${clientId}`;
      await this.redisClient.lPush(logsKey, JSON.stringify(log));
      
      // 保留最近1000条记录
      await this.redisClient.lTrim(logsKey, 0, 999);
      
      // 设置过期时间（30天）
      await this.redisClient.expire(logsKey, 30 * 24 * 3600);

      logger.debug('软件操作日志已记录', {
        clientId,
        softwareName,
        action,
        success
      });

      this.emit('softwareActionLogged', log);

    } catch (error) {
      logger.error('记录软件操作日志失败:', error);
    }
  }

  /**
   * 创建软件策略
   */
  async createSoftwarePolicy(policy: Omit<SoftwarePolicy, 'id'>): Promise<SoftwarePolicy> {
    try {
      const newPolicy: SoftwarePolicy = {
        ...policy,
        id: generateId()
      };

      this.softwarePolicies.set(newPolicy.id, newPolicy);
      await this.saveSoftwarePolicies();

      logger.info('软件策略创建成功', {
        policyId: newPolicy.id,
        name: newPolicy.name
      });

      this.emit('softwarePolicyCreated', newPolicy);
      return newPolicy;

    } catch (error) {
      logger.error('创建软件策略失败:', error);
      throw error;
    }
  }

  /**
   * 获取软件策略列表
   */
  getSoftwarePolicies(): SoftwarePolicy[] {
    return Array.from(this.softwarePolicies.values());
  }

  /**
   * 获取客户端进程信息
   */
  async getClientProcesses(clientId: string): Promise<ProcessInfo[]> {
    try {
      const processData = await this.redisClient.get(`processes:${clientId}`);
      return processData ? JSON.parse(processData) : [];
    } catch (error) {
      logger.error('获取客户端进程信息失败:', error);
      return [];
    }
  }

  /**
   * 强制终止进程
   */
  async killProcess(clientId: string, processId: number): Promise<boolean> {
    try {
      const command: SoftwareCommand = {
        id: generateId(),
        clientId,
        softwareName: `PID:${processId}`,
        action: 'kill',
        timeout: 10,
        priority: 'high',
        createdAt: new Date(),
        status: 'pending'
      };

      await this.queueCommand(command);

      logger.info('进程终止命令已创建', { clientId, processId });
      return true;

    } catch (error) {
      logger.error('终止进程失败:', error);
      return false;
    }
  }

  /**
   * 检查软件是否在运行
   */
  private async isSoftwareRunning(clientId: string, softwareName: string): Promise<boolean> {
    try {
      const processes = await this.getClientProcesses(clientId);
      return processes.some(process => {
        const processName = this.extractSoftwareName(process.name);
        return processName.toLowerCase() === softwareName.toLowerCase() && 
               process.status === 'running';
      });
    } catch (error) {
      return false;
    }
  }

  /**
   * 验证软件策略
   */
  private async validateSoftwarePolicy(clientId: string, softwareName: string, action: string): Promise<void> {
    const client = await this.clientRepository.findById(clientId);
    if (!client) return;

    const matchingPolicies = this.getMatchingPolicies(client);
    
    for (const policy of matchingPolicies) {
      // 检查时间限制
      if (policy.timeRestrictions && !this.isTimeAllowed(policy.timeRestrictions)) {
        throw new SoftwareNotAllowedError('当前时间不允许执行此操作');
      }

      // 检查软件是否被阻止
      if (policy.blockedSoftware.some(blocked => 
          this.matchesSoftwareName(softwareName, blocked))) {
        throw new SoftwareNotAllowedError(`软件 ${softwareName} 被策略阻止`);
      }

      // 检查资源限制
      if (policy.resourceLimits && action === 'start') {
        const processes = await this.getClientProcesses(clientId);
        if (processes.length >= policy.resourceLimits.maxProcesses) {
          throw new SoftwareNotAllowedError('已达到最大进程数限制');
        }
      }
    }
  }

  /**
   * 获取匹配的策略
   */
  private getMatchingPolicies(client: any): SoftwarePolicy[] {
    return Array.from(this.softwarePolicies.values())
      .filter(policy => {
        if (!policy.isActive) return false;

        if (policy.clientPattern) {
          const pattern = new RegExp(policy.clientPattern);
          if (!pattern.test(client.ipAddress) && !pattern.test(client.hostname)) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => b.priority - a.priority);
  }

  /**
   * 检查时间是否允许
   */
  private isTimeAllowed(timeRestrictions: SoftwarePolicy['timeRestrictions']): boolean {
    if (!timeRestrictions) return true;

    const now = new Date();
    const currentDay = now.getDay();
    const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

    // 检查星期限制
    if (timeRestrictions.allowedDays && timeRestrictions.allowedDays.length > 0) {
      if (!timeRestrictions.allowedDays.includes(currentDay)) {
        return false;
      }
    }

    // 检查时间段限制
    if (timeRestrictions.allowedHours && timeRestrictions.allowedHours.length > 0) {
      return timeRestrictions.allowedHours.some(timeRange => {
        return currentTime >= timeRange.start && currentTime <= timeRange.end;
      });
    }

    return true;
  }

  /**
   * 匹配软件名称
   */
  private matchesSoftwareName(softwareName: string, pattern: string): boolean {
    if (pattern === '*') return true;
    if (pattern.includes('*')) {
      const regex = new RegExp(pattern.replace(/\*/g, '.*'), 'i');
      return regex.test(softwareName);
    }
    return pattern.toLowerCase() === softwareName.toLowerCase();
  }

  /**
   * 提取软件名称
   */
  private extractSoftwareName(processName: string): string {
    // 移除路径和扩展名，只保留软件名称
    const name = processName.split(/[/\\]/).pop() || processName;
    return name.replace(/\.(exe|app|bin)$/i, '');
  }

  /**
   * 队列命令
   */
  private async queueCommand(command: SoftwareCommand): Promise<void> {
    this.pendingCommands.set(command.id, command);
    this.commandQueue.push(command);

    // 存储到Redis
    const commandKey = `command:${command.id}`;
    await this.redisClient.setEx(commandKey, 3600, JSON.stringify(command)); // 1小时过期

    // 通知客户端有新命令
    await this.notifyNewCommand(command.clientId, command);
  }

  /**
   * 通知配置更新
   */
  private async notifyConfigUpdate(clientId: string, configType: string, value: any): Promise<void> {
    try {
      const notification = {
        type: 'config_update',
        configType,
        value,
        timestamp: new Date().toISOString()
      };

      await this.redisClient.lPush(`notifications:${clientId}`, JSON.stringify(notification));
      await this.redisClient.expire(`notifications:${clientId}`, 3600);

    } catch (error) {
      logger.error('通知配置更新失败:', error);
    }
  }

  /**
   * 通知新命令
   */
  private async notifyNewCommand(clientId: string, command: SoftwareCommand): Promise<void> {
    try {
      const notification = {
        type: 'software_command',
        command: {
          id: command.id,
          action: command.action,
          softwareName: command.softwareName,
          parameters: command.parameters,
          timeout: command.timeout
        },
        timestamp: new Date().toISOString()
      };

      await this.redisClient.lPush(`notifications:${clientId}`, JSON.stringify(notification));
      await this.redisClient.expire(`notifications:${clientId}`, 3600);

    } catch (error) {
      logger.error('通知新命令失败:', error);
    }
  }

  /**
   * 启动进程监控
   */
  private startProcessMonitoring(): void {
    this.monitorInterval = setInterval(async () => {
      await this.updateProcessStatus();
    }, this.processMonitorInterval);

    logger.info('进程监控已启动');
  }

  /**
   * 更新进程状态
   */
  private async updateProcessStatus(): Promise<void> {
    try {
      const connectedClients = await this.clientRepository.getConnectedClients();
      
      for (const client of connectedClients) {
        await this.syncClientProcesses(client.id);
      }

    } catch (error) {
      logger.error('更新进程状态失败:', error);
    }
  }

  /**
   * 同步客户端进程
   */
  private async syncClientProcesses(clientId: string): Promise<void> {
    try {
      // 这里应该从客户端获取实际的进程信息
      // 暂时使用模拟数据
      const processes: ProcessInfo[] = [];
      
      this.runningProcesses.set(clientId, new Map());
      
      // 存储到Redis
      await this.redisClient.setEx(`processes:${clientId}`, 300, JSON.stringify(processes));

    } catch (error) {
      logger.error('同步客户端进程失败:', error);
    }
  }

  /**
   * 启动命令处理器
   */
  private startCommandProcessor(): void {
    setInterval(async () => {
      await this.processCommandQueue();
    }, 5000); // 每5秒处理一次命令队列
  }

  /**
   * 处理命令队列
   */
  private async processCommandQueue(): Promise<void> {
    try {
      // 检查超时的命令
      const now = Date.now();
      for (const [commandId, command] of this.pendingCommands) {
        const age = now - command.createdAt.getTime();
        if (age > this.commandTimeout) {
          command.status = 'timeout';
          await this.logSoftwareAction(
            command.clientId,
            command.softwareName,
            command.action as 'start' | 'stop',
            false,
            '命令执行超时'
          );
          this.pendingCommands.delete(commandId);
        }
      }

    } catch (error) {
      logger.error('处理命令队列失败:', error);
    }
  }

  /**
   * 加载软件策略
   */
  private async loadSoftwarePolicies(): Promise<void> {
    try {
      const policiesData = await this.redisClient.get('software_policies');
      if (policiesData) {
        const policies: SoftwarePolicy[] = JSON.parse(policiesData);
        policies.forEach(policy => {
          this.softwarePolicies.set(policy.id, policy);
        });
        logger.info('软件策略加载成功', { count: policies.length });
      }
    } catch (error) {
      logger.error('加载软件策略失败:', error);
    }
  }

  /**
   * 保存软件策略
   */
  private async saveSoftwarePolicies(): Promise<void> {
    try {
      const policies = Array.from(this.softwarePolicies.values());
      await this.redisClient.set('software_policies', JSON.stringify(policies));
    } catch (error) {
      logger.error('保存软件策略失败:', error);
    }
  }

  /**
   * 停止服务
   */
  destroy(): void {
    if (this.monitorInterval) {
      clearInterval(this.monitorInterval);
      this.monitorInterval = null;
    }

    this.pendingCommands.clear();
    this.runningProcesses.clear();
    this.commandQueue = [];

    logger.info('软件控制服务已停止');
  }
}