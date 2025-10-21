// 客户机管理服务
import { EventEmitter } from 'events';
import { ClientRepository } from '@/database/repositories/client-repository';
import { DatabaseManager } from '@/database/connection';
import { Client, ClientConfig } from '@/types/database';
import { logger } from '@/utils';
import * as fs from 'fs';
import * as path from 'path';

export interface ClientCommand {
  id: string;
  type: 'software' | 'file' | 'system';
  action: string;
  params: any;
  targetClients: string[];
  status: 'pending' | 'executing' | 'completed' | 'failed';
  createdAt: Date;
  completedAt?: Date;
  results: { [clientId: string]: any };
}

export interface SoftwareCommand {
  action: 'start' | 'stop' | 'kill' | 'list';
  softwareName?: string;
  parameters?: string[];
}

export interface FileCommand {
  action: 'upload' | 'download' | 'delete' | 'list' | 'mkdir';
  sourcePath?: string;
  targetPath?: string;
  recursive?: boolean;
}

export interface TransferTask {
  id: string;
  clientId: string;
  type: 'upload' | 'download';
  sourcePath: string;
  targetPath: string;
  fileSize: number;
  progress: number;
  speed: number; // KB/s
  status: 'pending' | 'transferring' | 'completed' | 'failed' | 'paused';
  startTime: Date;
  endTime?: Date;
  error?: string;
}

export interface ClientInfo {
  id: string;
  ipAddress: string;
  hostname: string;
  status: 'online' | 'offline' | 'busy';
  lastSeen: Date;
  cpuUsage: number;
  memoryUsage: number;
  diskUsage: number;
  runningProcesses: string[];
  transferRate: number; // KB/s
  activeTransfers: number;
}

export class ClientManagementService extends EventEmitter {
  private clientRepository: ClientRepository;
  private commands: Map<string, ClientCommand> = new Map();
  private transfers: Map<string, TransferTask> = new Map();
  private clientInfoCache: Map<string, ClientInfo> = new Map();

  constructor() {
    super();
    const dbManager = DatabaseManager.getInstance();
    this.clientRepository = new ClientRepository(dbManager.getSQLiteDb());
    
    // 定期清理过期命令和传输任务
    setInterval(() => {
      this.cleanupExpiredTasks();
    }, 5 * 60 * 1000); // 每5分钟清理一次
  }

  /**
   * 获取所有客户机列表
   */
  async getClientList(): Promise<ClientInfo[]> {
    try {
      const clients = await this.clientRepository.findMany({ limit: 100 });
      const clientInfos: ClientInfo[] = [];

      for (const client of clients.data) {
        const info = await this.getClientInfo(client.id);
        clientInfos.push(info);
      }

      return clientInfos;
    } catch (error) {
      logger.error('获取客户机列表失败:', error);
      throw error;
    }
  }

  /**
   * 获取客户机详细信息
   */
  async getClientInfo(clientId: string): Promise<ClientInfo> {
    try {
      // 先从缓存获取
      const cached = this.clientInfoCache.get(clientId);
      if (cached && Date.now() - cached.lastSeen.getTime() < 30000) {
        return cached;
      }

      const client = await this.clientRepository.findById(clientId);
      if (!client) {
        throw new Error('客户机不存在');
      }

      // 模拟获取客户机状态信息
      const info: ClientInfo = {
        id: client.id,
        ipAddress: client.ipAddress,
        hostname: client.hostname || client.ipAddress,
        status: client.status === 'connected' ? 'online' : 'offline',
        lastSeen: client.lastSeen,
        cpuUsage: Math.random() * 100,
        memoryUsage: Math.random() * 100,
        diskUsage: Math.random() * 100,
        runningProcesses: this.getRandomProcesses(),
        transferRate: 0,
        activeTransfers: this.getActiveTransferCount(clientId)
      };

      // 更新缓存
      this.clientInfoCache.set(clientId, info);
      return info;
    } catch (error) {
      logger.error('获取客户机信息失败:', error);
      throw error;
    }
  }

  /**
   * 批量执行软件命令
   */
  async executeSoftwareCommand(
    clientIds: string[],
    command: SoftwareCommand
  ): Promise<ClientCommand> {
    const commandId = this.generateId();
    const clientCommand: ClientCommand = {
      id: commandId,
      type: 'software',
      action: command.action,
      params: command,
      targetClients: clientIds,
      status: 'pending',
      createdAt: new Date(),
      results: {}
    };

    this.commands.set(commandId, clientCommand);

    logger.info('开始执行软件命令', {
      commandId,
      action: command.action,
      clientCount: clientIds.length,
      softwareName: command.softwareName
    });

    // 异步执行命令
    this.executeCommandAsync(clientCommand);

    return clientCommand;
  }

  /**
   * 批量执行文件命令
   */
  async executeFileCommand(
    clientIds: string[],
    command: FileCommand
  ): Promise<ClientCommand> {
    const commandId = this.generateId();
    const clientCommand: ClientCommand = {
      id: commandId,
      type: 'file',
      action: command.action,
      params: command,
      targetClients: clientIds,
      status: 'pending',
      createdAt: new Date(),
      results: {}
    };

    this.commands.set(commandId, clientCommand);

    logger.info('开始执行文件命令', {
      commandId,
      action: command.action,
      clientCount: clientIds.length,
      sourcePath: command.sourcePath,
      targetPath: command.targetPath
    });

    // 异步执行命令
    this.executeCommandAsync(clientCommand);

    return clientCommand;
  }

  /**
   * 批量文件传输
   */
  async batchFileTransfer(
    clientIds: string[],
    type: 'upload' | 'download',
    sourcePath: string,
    targetPath: string
  ): Promise<TransferTask[]> {
    const tasks: TransferTask[] = [];

    for (const clientId of clientIds) {
      const taskId = this.generateId();
      const task: TransferTask = {
        id: taskId,
        clientId,
        type,
        sourcePath,
        targetPath,
        fileSize: await this.getFileSize(sourcePath),
        progress: 0,
        speed: 0,
        status: 'pending',
        startTime: new Date()
      };

      this.transfers.set(taskId, task);
      tasks.push(task);

      // 异步开始传输
      this.startTransferAsync(task);
    }

    logger.info('开始批量文件传输', {
      type,
      clientCount: clientIds.length,
      sourcePath,
      targetPath
    });

    return tasks;
  }

  /**
   * 设置客户机传输速率限制
   */
  async setTransferRateLimit(clientIds: string[], rateLimit: number): Promise<void> {
    for (const clientId of clientIds) {
      try {
        const config = await this.clientRepository.getConfig(clientId);
        if (config) {
          await this.clientRepository.updateConfig(clientId, {
            transferRateLimit: rateLimit
          });
        }

        // 更新缓存中的信息
        const info = this.clientInfoCache.get(clientId);
        if (info) {
          info.transferRate = rateLimit;
        }

        logger.info('设置传输速率限制', { clientId, rateLimit });
      } catch (error) {
        logger.error('设置传输速率限制失败:', { clientId, error });
      }
    }

    this.emit('rateLimit', { clientIds, rateLimit });
  }

  /**
   * 获取命令执行状态
   */
  getCommandStatus(commandId: string): ClientCommand | null {
    return this.commands.get(commandId) || null;
  }

  /**
   * 获取传输任务状态
   */
  getTransferStatus(taskId: string): TransferTask | null {
    return this.transfers.get(taskId) || null;
  }

  /**
   * 获取客户机的所有传输任务
   */
  getClientTransfers(clientId: string): TransferTask[] {
    const tasks: TransferTask[] = [];
    for (const task of this.transfers.values()) {
      if (task.clientId === clientId) {
        tasks.push(task);
      }
    }
    return tasks;
  }

  /**
   * 暂停/恢复传输任务
   */
  async pauseResumeTransfer(taskId: string, pause: boolean): Promise<void> {
    const task = this.transfers.get(taskId);
    if (!task) {
      throw new Error('传输任务不存在');
    }

    if (pause && task.status === 'transferring') {
      task.status = 'paused';
      logger.info('传输任务已暂停', { taskId });
    } else if (!pause && task.status === 'paused') {
      task.status = 'transferring';
      logger.info('传输任务已恢复', { taskId });
    }

    this.emit('transferStatusChanged', task);
  }

  /**
   * 取消传输任务
   */
  async cancelTransfer(taskId: string): Promise<void> {
    const task = this.transfers.get(taskId);
    if (!task) {
      throw new Error('传输任务不存在');
    }

    task.status = 'failed';
    task.error = '用户取消';
    task.endTime = new Date();

    logger.info('传输任务已取消', { taskId });
    this.emit('transferCancelled', task);
  }

  /**
   * 获取系统统计信息
   */
  async getSystemStats(): Promise<{
    totalClients: number;
    onlineClients: number;
    activeTransfers: number;
    totalTransferSpeed: number;
    runningCommands: number;
  }> {
    const clients = await this.getClientList();
    const onlineClients = clients.filter(c => c.status === 'online').length;
    const activeTransfers = Array.from(this.transfers.values())
      .filter(t => t.status === 'transferring').length;
    const totalTransferSpeed = Array.from(this.transfers.values())
      .filter(t => t.status === 'transferring')
      .reduce((sum, t) => sum + t.speed, 0);
    const runningCommands = Array.from(this.commands.values())
      .filter(c => c.status === 'executing').length;

    return {
      totalClients: clients.length,
      onlineClients,
      activeTransfers,
      totalTransferSpeed,
      runningCommands
    };
  }

  /**
   * 异步执行命令
   */
  private async executeCommandAsync(command: ClientCommand): Promise<void> {
    command.status = 'executing';
    this.emit('commandStarted', command);

    try {
      for (const clientId of command.targetClients) {
        // 模拟命令执行
        await this.simulateCommandExecution(clientId, command);
      }

      command.status = 'completed';
      command.completedAt = new Date();
      
      logger.info('命令执行完成', { commandId: command.id });
      this.emit('commandCompleted', command);
    } catch (error) {
      command.status = 'failed';
      command.completedAt = new Date();
      
      logger.error('命令执行失败:', { commandId: command.id, error });
      this.emit('commandFailed', command);
    }
  }

  /**
   * 模拟命令执行
   */
  private async simulateCommandExecution(clientId: string, command: ClientCommand): Promise<void> {
    // 模拟执行延迟
    await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));

    // 模拟执行结果
    const success = Math.random() > 0.1; // 90%成功率
    
    command.results[clientId] = {
      success,
      message: success ? '执行成功' : '执行失败',
      timestamp: new Date(),
      output: success ? '命令执行完成' : '错误: 无法执行命令'
    };
  }

  /**
   * 异步开始传输
   */
  private async startTransferAsync(task: TransferTask): Promise<void> {
    task.status = 'transferring';
    this.emit('transferStarted', task);

    try {
      // 模拟文件传输进度
      const totalSteps = 100;
      for (let i = 0; i <= totalSteps; i++) {
        // 检查任务状态
        const currentTask = this.transfers.get(task.id);
        if (!currentTask) break;
        
        if (currentTask.status === 'paused') {
          // 等待恢复
          while (currentTask.status === 'paused') {
            await new Promise(resolve => setTimeout(resolve, 100));
          }
        }

        if (currentTask.status === 'failed') {
          break;
        }

        task.progress = i;
        task.speed = 500 + Math.random() * 1000; // 500-1500 KB/s

        // 模拟传输延迟
        await new Promise(resolve => setTimeout(resolve, 50));

        this.emit('transferProgress', task);
      }

      if (task.status === 'transferring') {
        task.status = 'completed';
        task.endTime = new Date();
        task.progress = 100;
        
        logger.info('文件传输完成', { taskId: task.id });
        this.emit('transferCompleted', task);
      }
    } catch (error) {
      task.status = 'failed';
      task.error = error instanceof Error ? error.message : '传输失败';
      task.endTime = new Date();
      
      logger.error('文件传输失败:', { taskId: task.id, error });
      this.emit('transferFailed', task);
    }
  }

  /**
   * 获取文件大小
   */
  private async getFileSize(filePath: string): Promise<number> {
    try {
      if (fs.existsSync(filePath)) {
        const stats = fs.statSync(filePath);
        return stats.size;
      }
    } catch (error) {
      logger.warn('获取文件大小失败:', { filePath, error });
    }
    return Math.floor(Math.random() * 10 * 1024 * 1024); // 随机大小 0-10MB
  }

  /**
   * 获取活跃传输数量
   */
  private getActiveTransferCount(clientId: string): number {
    let count = 0;
    for (const task of this.transfers.values()) {
      if (task.clientId === clientId && 
          (task.status === 'transferring' || task.status === 'pending')) {
        count++;
      }
    }
    return count;
  }

  /**
   * 获取随机进程列表
   */
  private getRandomProcesses(): string[] {
    const processes = [
      'explorer.exe', 'chrome.exe', 'notepad.exe', 'calc.exe',
      'winword.exe', 'excel.exe', 'powerpnt.exe', 'outlook.exe',
      'photoshop.exe', 'code.exe', 'firefox.exe', 'steam.exe'
    ];
    
    const count = Math.floor(Math.random() * 5) + 3; // 3-7个进程
    const selected: string[] = [];
    
    for (let i = 0; i < count; i++) {
      const process = processes[Math.floor(Math.random() * processes.length)];
      if (!selected.includes(process)) {
        selected.push(process);
      }
    }
    
    return selected;
  }

  /**
   * 清理过期任务
   */
  private cleanupExpiredTasks(): void {
    const now = Date.now();
    const expireTime = 24 * 60 * 60 * 1000; // 24小时

    // 清理过期命令
    for (const [id, command] of this.commands.entries()) {
      if (now - command.createdAt.getTime() > expireTime) {
        this.commands.delete(id);
      }
    }

    // 清理完成的传输任务
    for (const [id, task] of this.transfers.entries()) {
      if (task.status === 'completed' || task.status === 'failed') {
        if (now - task.startTime.getTime() > expireTime) {
          this.transfers.delete(id);
        }
      }
    }

    logger.debug('清理过期任务完成');
  }

  /**
   * 生成唯一ID
   */
  private generateId(): string {
    return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
  }
}