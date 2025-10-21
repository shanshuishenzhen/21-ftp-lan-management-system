// 进程监控服务
import { EventEmitter } from 'events';
import { IProcessMonitorService } from '@/interfaces/services';
import { ProcessInfo, ProcessRule, ProcessAlert, ProcessMonitorData } from '@/types';
import { RepositoryFactory } from '@/repositories';
import { logger } from '@/utils';
import { generateId } from '@/utils/helpers';

export class ProcessMonitorService extends EventEmitter implements IProcessMonitorService {
  private processData = new Map<string, ProcessMonitorData>();
  private processRules = new Map<string, ProcessRule>();
  private activeAlerts = new Map<string, ProcessAlert>();
  private processHistory = new Map<string, ProcessInfo[]>();
  
  private monitorInterval?: NodeJS.Timeout;
  private alertCheckInterval?: NodeJS.Timeout;
  private cleanupInterval?: NodeJS.Timeout;
  
  private readonly monitoringIntervalMs = 30000; // 30秒
  private readonly maxHistoryEntries = 1000;
  private readonly historyRetentionHours = 24;
  
  private clientRepository = RepositoryFactory.getClientRepository();
  private redisClient: any; // Redis客户端

  constructor() {
    super();
    this.initialize();
  }

  private async initialize(): Promise<void> {
    try {
      // 初始化Redis连接
      // this.redisClient = await createRedisClient();
      
      // 加载进程规则
      await this.loadProcessRules();
      
      // 启动监控
      this.startProcessMonitoring();
      this.startAlertChecking();
      this.startDataCleanup();
      
      logger.info('进程监控服务初始化完成');
    } catch (error) {
      logger.error('进程监控服务初始化失败:', error);
      throw error;
    }
  }

  /**
   * 更新客户端进程数据
   */
  async updateClientProcesses(clientId: string, processes: ProcessInfo[]): Promise<void> {
    try {
      const timestamp = new Date();
      const data: ProcessMonitorData = {
        clientId,
        processes,
        timestamp,
        systemMetrics: {
          cpuUsage: 0,
          memoryUsage: 0,
          diskUsage: 0,
          networkUsage: 0
        }
      };

      this.processData.set(clientId, data);
      
      // 更新历史记录
      await this.updateProcessHistory(clientId, processes);
      
      // 检查进程规则
      await this.checkProcessRules(clientId, data);
      
      // 记录系统指标
      await this.recordSystemMetrics(clientId, data.systemMetrics);
      
      logger.debug('客户端进程数据已更新', { clientId, processCount: processes.length });
      
      this.emit('processDataUpdated', { clientId, data });
    } catch (error) {
      logger.error('更新客户端进程数据失败:', error);
      throw error;
    }
  }

  /**
   * 获取客户端进程列表
   */
  async getClientProcesses(clientId: string): Promise<ProcessInfo[]> {
    try {
      const data = this.processData.get(clientId);
      if (data) {
        return data.processes;
      }

      // 从Redis获取
      const processKey = `processes:${clientId}`;
      const processData = await this.redisClient?.get(processKey);
      
      if (processData) {
        return JSON.parse(processData);
      }
      
      return [];
    } catch (error) {
      logger.error('获取客户端进程列表失败:', error);
      return [];
    }
  }

  /**
   * 获取进程详情
   */
  async getProcessDetails(clientId: string, processId: number): Promise<ProcessInfo | null> {
    try {
      const processes = await this.getClientProcesses(clientId);
      return processes.find(p => p.processId === processId) || null;
    } catch (error) {
      logger.error('获取进程详情失败:', error);
      return null;
    }
  }

  /**
   * 终止进程
   */
  async terminateProcess(clientId: string, processId: number, force: boolean = false): Promise<boolean> {
    try {
      const process = await this.getProcessDetails(clientId, processId);
      if (!process) {
        return false;
      }

      const command = {
        type: 'terminate_process',
        processId,
        force
      };

      await this.sendCommandToClient(clientId, command);
      
      await this.logProcessAction(clientId, processId, 'terminate', {
        force,
        processName: process.name
      });

      logger.info('进程终止命令已发送', {
        clientId,
        processId,
        processName: process.name,
        force
      });

      this.emit('processTerminated', { clientId, processId, processName: process.name });
      return true;
    } catch (error) {
      logger.error('终止进程失败:', error);
      return false;
    }
  }

  /**
   * 暂停进程
   */
  async suspendProcess(clientId: string, processId: number): Promise<boolean> {
    try {
      const process = await this.getProcessDetails(clientId, processId);
      if (!process) {
        return false;
      }

      const command = {
        type: 'suspend_process',
        processId
      };

      await this.sendCommandToClient(clientId, command);
      await this.logProcessAction(clientId, processId, 'suspend', {
        processName: process.name
      });

      logger.info('进程暂停命令已发送', { clientId, processId, processName: process.name });
      return true;
    } catch (error) {
      logger.error('暂停进程失败:', error);
      return false;
    }
  }

  /**
   * 恢复进程
   */
  async resumeProcess(clientId: string, processId: number): Promise<boolean> {
    try {
      const process = await this.getProcessDetails(clientId, processId);
      if (!process) {
        return false;
      }

      const command = {
        type: 'resume_process',
        processId
      };

      await this.sendCommandToClient(clientId, command);
      await this.logProcessAction(clientId, processId, 'resume', {
        processName: process.name
      });

      logger.info('进程恢复命令已发送', { clientId, processId, processName: process.name });
      return true;
    } catch (error) {
      logger.error('恢复进程失败:', error);
      return false;
    }
  }

  /**
   * 创建进程规则
   */
  async createProcessRule(rule: Omit<ProcessRule, 'id'>): Promise<ProcessRule> {
    try {
      const newRule: ProcessRule = {
        ...rule,
        id: generateId()
      };

      this.processRules.set(newRule.id, newRule);
      await this.saveProcessRules();

      logger.info('进程规则创建成功', {
        ruleId: newRule.id,
        ruleName: newRule.name
      });

      this.emit('processRuleCreated', newRule);
      return newRule;
    } catch (error) {
      logger.error('创建进程规则失败:', error);
      throw error;
    }
  }

  /**
   * 获取进程告警
   */
  getProcessAlerts(clientId?: string, severity?: string): ProcessAlert[] {
    let alerts = Array.from(this.activeAlerts.values());
    
    if (clientId) {
      alerts = alerts.filter(alert => alert.clientId === clientId);
    }
    
    if (severity) {
      alerts = alerts.filter(alert => alert.severity === severity);
    }
    
    return alerts.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  /**
   * 解决告警
   */
  async resolveAlert(alertId: string): Promise<boolean> {
    try {
      const alert = this.activeAlerts.get(alertId);
      if (!alert) {
        return false;
      }

      alert.isResolved = true;
      alert.resolvedAt = new Date();

      await this.storeAlert(alert);

      logger.info('进程告警已解决', { alertId });
      this.emit('alertResolved', alert);

      return true;
    } catch (error) {
      logger.error('解决告警失败:', error);
      return false;
    }
  }

  /**
   * 获取进程统计信息
   */
  async getProcessStatistics(clientId: string, hours: number = 24): Promise<{
    totalProcesses: number;
    averageCpuUsage: number;
    averageMemoryUsage: number;
    topProcesses: {
      name: string;
      avgCpuUsage: number;
      avgMemoryUsage: number;
      runTime: number;
    }[];
  }> {
    try {
      const history = this.processHistory.get(clientId) || [];
      const cutoffTime = Date.now() - (hours * 60 * 60 * 1000);

      const recentProcesses = history.filter(p => p.startTime.getTime() > cutoffTime);

      if (recentProcesses.length === 0) {
        return {
          totalProcesses: 0,
          averageCpuUsage: 0,
          averageMemoryUsage: 0,
          topProcesses: []
        };
      }

      const totalCpu = recentProcesses.reduce((sum, p) => sum + p.cpuUsage, 0);
      const totalMemory = recentProcesses.reduce((sum, p) => sum + p.memoryUsage, 0);

      // 按进程名分组统计
      const processGroups = new Map<string, ProcessInfo[]>();
      recentProcesses.forEach(p => {
        if (!processGroups.has(p.name)) {
          processGroups.set(p.name, []);
        }
        processGroups.get(p.name)!.push(p);
      });

      const topProcesses = Array.from(processGroups.entries())
        .map(([name, processes]) => ({
          name,
          avgCpuUsage: processes.reduce((sum, p) => sum + p.cpuUsage, 0) / processes.length,
          avgMemoryUsage: processes.reduce((sum, p) => sum + p.memoryUsage, 0) / processes.length,
          runTime: Math.max(...processes.map(p => Date.now() - p.startTime.getTime()))
        }))
        .sort((a, b) => b.avgCpuUsage - a.avgCpuUsage)
        .slice(0, 10);

      return {
        totalProcesses: recentProcesses.length,
        averageCpuUsage: totalCpu / recentProcesses.length,
        averageMemoryUsage: totalMemory / recentProcesses.length,
        topProcesses
      };
    } catch (error) {
      logger.error('获取进程统计信息失败:', error);
      throw error;
    }
  }

  // 私有方法
  private async updateProcessHistory(clientId: string, processes: ProcessInfo[]): Promise<void> {
    try {
      let history = this.processHistory.get(clientId) || [];

      // 添加新进程
      const newProcesses = processes.filter(p => 
        !history.some(h => h.processId === p.processId)
      );

      history.push(...newProcesses);

      // 限制历史记录数量
      if (history.length > this.maxHistoryEntries) {
        history = history.slice(-this.maxHistoryEntries);
      }

      this.processHistory.set(clientId, history);

      // 存储到Redis
      if (this.redisClient) {
        const historyKey = `process_history:${clientId}`;
        await this.redisClient.setEx(historyKey, 24 * 3600, JSON.stringify(history));
      }
    } catch (error) {
      logger.error('更新进程历史记录失败:', error);
    }
  }

  private async checkProcessRules(clientId: string, data: ProcessMonitorData): Promise<void> {
    try {
      const client = await this.clientRepository.findById(clientId);
      if (!client) return;

      const matchingRules = this.getMatchingRules(client);

      for (const rule of matchingRules) {
        for (const process of data.processes) {
          await this.evaluateProcessRule(rule, clientId, process);
        }
      }
    } catch (error) {
      logger.error('检查进程规则失败:', error);
    }
  }

  private async evaluateProcessRule(rule: ProcessRule, clientId: string, process: ProcessInfo): Promise<void> {
    try {
      let shouldTrigger = false;
      let alertMessage = '';

      // 检查进程名称匹配
      if (rule.condition.processName) {
        const nameMatches = this.matchesPattern(process.name, rule.condition.processName);
        if (!nameMatches) return;
      }

      // 检查CPU使用率
      if (rule.condition.cpuThreshold && process.cpuUsage > rule.condition.cpuThreshold) {
        shouldTrigger = true;
        alertMessage = `进程 ${process.name} CPU使用率 ${process.cpuUsage}% 超过阈值 ${rule.condition.cpuThreshold}%`;
      }

      // 检查内存使用率
      if (rule.condition.memoryThreshold && process.memoryUsage > rule.condition.memoryThreshold) {
        shouldTrigger = true;
        alertMessage = `进程 ${process.name} 内存使用率 ${process.memoryUsage}% 超过阈值 ${rule.condition.memoryThreshold}%`;
      }

      // 检查运行时间
      if (rule.condition.maxRunTime) {
        const runTime = Date.now() - process.startTime.getTime();
        if (runTime > rule.condition.maxRunTime * 1000) {
          shouldTrigger = true;
          alertMessage = `进程 ${process.name} 运行时间超过限制 ${rule.condition.maxRunTime}秒`;
        }
      }

      if (shouldTrigger) {
        await this.triggerProcessAlert(rule, clientId, process, alertMessage);
      }
    } catch (error) {
      logger.error('评估进程规则失败:', error);
    }
  }

  private async triggerProcessAlert(rule: ProcessRule, clientId: string, process: ProcessInfo, message: string): Promise<void> {
    try {
      const alertId = generateId();
      const alert: ProcessAlert = {
        id: alertId,
        clientId,
        processId: process.processId,
        processName: process.name,
        ruleId: rule.id,
        ruleName: rule.name,
        alertType: this.getAlertType(rule.condition),
        severity: rule.severity,
        message,
        timestamp: new Date(),
        isResolved: false,
        metadata: {
          cpuUsage: process.cpuUsage,
          memoryUsage: process.memoryUsage,
          runTime: Date.now() - process.startTime.getTime()
        }
      };

      this.activeAlerts.set(alertId, alert);
      await this.storeAlert(alert);

      // 执行规则动作
      await this.executeRuleAction(rule, clientId, process);

      logger.warn('进程告警触发', {
        alertId,
        clientId,
        processName: process.name,
        ruleName: rule.name,
        message
      });

      this.emit('processAlertTriggered', alert);
    } catch (error) {
      logger.error('触发进程告警失败:', error);
    }
  }

  private async executeRuleAction(rule: ProcessRule, clientId: string, process: ProcessInfo): Promise<void> {
    try {
      switch (rule.action) {
        case 'terminate':
          await this.terminateProcess(clientId, process.processId, true);
          break;
        case 'suspend':
          await this.suspendProcess(clientId, process.processId);
          break;
        case 'log':
          logger.warn(`进程规则触发: ${rule.name}`, {
            clientId,
            processId: process.processId,
            processName: process.name
          });
          break;
      }
    } catch (error) {
      logger.error('执行规则动作失败:', error);
    }
  }

  private async recordSystemMetrics(clientId: string, metrics: any): Promise<void> {
    try {
      const metricsKey = `system_metrics:${clientId}`;
      const timestamp = Date.now();

      const metricData = {
        timestamp,
        ...metrics
      };

      await this.redisClient?.zAdd(metricsKey, {
        score: timestamp,
        value: JSON.stringify(metricData)
      });

      // 清理旧数据
      const cutoffTime = timestamp - (24 * 60 * 60 * 1000);
      await this.redisClient?.zRemRangeByScore(metricsKey, 0, cutoffTime);
    } catch (error) {
      logger.error('记录系统指标失败:', error);
    }
  }

  private async logProcessAction(clientId: string, processId: number, action: string, metadata?: any): Promise<void> {
    try {
      const logEntry = {
        clientId,
        processId,
        action,
        timestamp: new Date(),
        metadata
      };

      const logKey = `process_logs:${clientId}`;
      await this.redisClient?.lPush(logKey, JSON.stringify(logEntry));

      // 限制日志数量
      await this.redisClient?.lTrim(logKey, 0, 999);

      // 设置过期时间
      await this.redisClient?.expire(logKey, 30 * 24 * 3600);
    } catch (error) {
      logger.error('记录进程操作日志失败:', error);
    }
  }

  private async sendCommandToClient(clientId: string, command: any): Promise<void> {
    try {
      const notification = {
        type: 'process_command',
        command,
        timestamp: new Date()
      };

      await this.redisClient?.lPush(`notifications:${clientId}`, JSON.stringify(notification));
      await this.redisClient?.expire(`notifications:${clientId}`, 3600);
    } catch (error) {
      logger.error('发送客户端命令失败:', error);
    }
  }

  private getMatchingRules(client: any): ProcessRule[] {
    return Array.from(this.processRules.values()).filter(rule => {
      // 检查客户端匹配条件
      if (rule.clientFilter) {
        if (rule.clientFilter.clientIds && !rule.clientFilter.clientIds.includes(client.id)) {
          return false;
        }
        if (rule.clientFilter.groups && !rule.clientFilter.groups.some(g => client.groups?.includes(g))) {
          return false;
        }
      }
      return rule.isEnabled;
    });
  }

  private matchesPattern(text: string, pattern: string): boolean {
    try {
      const regex = new RegExp(pattern.replace(/\*/g, '.*'), 'i');
      return regex.test(text);
    } catch {
      return text.toLowerCase().includes(pattern.toLowerCase());
    }
  }

  private getAlertType(condition: ProcessRule['condition']): ProcessAlert['alertType'] {
    if (condition.cpuThreshold) return 'high_cpu';
    if (condition.memoryThreshold) return 'high_memory';
    if (condition.maxRunTime) return 'long_running';
    return 'other';
  }

  private async storeAlert(alert: ProcessAlert): Promise<void> {
    try {
      const alertKey = `process_alert:${alert.id}`;
      await this.redisClient?.setEx(alertKey, 30 * 24 * 3600, JSON.stringify(alert)); // 30天
    } catch (error) {
      logger.error('存储告警失败:', error);
    }
  }

  private startProcessMonitoring(): void {
    this.monitorInterval = setInterval(async () => {
      await this.performPeriodicTasks();
    }, this.monitoringIntervalMs);

    logger.info('进程监控已启动');
  }

  private startAlertChecking(): void {
    this.alertCheckInterval = setInterval(async () => {
      await this.checkAlertResolution();
    }, 60000); // 每分钟检查一次

    logger.info('告警检查已启动');
  }

  private startDataCleanup(): void {
    this.cleanupInterval = setInterval(async () => {
      await this.cleanupOldData();
    }, 60 * 60 * 1000); // 每小时清理一次

    logger.info('数据清理已启动');
  }

  private async performPeriodicTasks(): Promise<void> {
    try {
      // 获取所有连接的客户端
      const connectedClients = await this.clientRepository.getConnectedClients();

      for (const client of connectedClients) {
        try {
          // 检查客户端是否还在线
          const lastSeen = new Date(client.lastSeen);
          const timeSinceLastSeen = Date.now() - lastSeen.getTime();
          
          if (timeSinceLastSeen > 5 * 60 * 1000) { // 5分钟无响应
            logger.warn('客户端可能离线', { clientId: client.id, lastSeen });
            this.emit('clientOffline', { clientId: client.id });
          }
        } catch (error) {
          logger.error('检查客户端状态失败:', { clientId: client.id, error });
        }
      }
    } catch (error) {
      logger.error('执行周期性任务失败:', error);
    }
  }

  private async checkAlertResolution(): Promise<void> {
    try {
      for (const [alertId, alert] of this.activeAlerts) {
        if (alert.isResolved) continue;

        // 检查告警条件是否仍然存在
        const currentProcess = await this.getProcessDetails(alert.clientId, alert.processId);
        if (!currentProcess) {
          // 进程已不存在，自动解决告警
          await this.resolveAlert(alertId);
        }
      }
    } catch (error) {
      logger.error('检查告警解决状态失败:', error);
    }
  }

  private async cleanupOldData(): Promise<void> {
    try {
      const cutoffTime = Date.now() - (this.historyRetentionHours * 60 * 60 * 1000);

      // 清理进程历史记录
      for (const [clientId, history] of this.processHistory) {
        const filteredHistory = history.filter(p => p.startTime.getTime() > cutoffTime);
        if (filteredHistory.length !== history.length) {
          this.processHistory.set(clientId, filteredHistory);
          logger.debug('已清理过期进程历史记录', { 
            clientId, 
            removed: history.length - filteredHistory.length 
          });
        }
      }

      // 清理已解决的告警
      for (const [alertId, alert] of this.activeAlerts) {
        if (alert.isResolved && alert.resolvedAt) {
          const timeSinceResolved = Date.now() - alert.resolvedAt.getTime();
          if (timeSinceResolved > 24 * 60 * 60 * 1000) { // 24小时后清理
            this.activeAlerts.delete(alertId);
          }
        }
      }
    } catch (error) {
      logger.error('清理旧数据失败:', error);
    }
  }

  private async loadProcessRules(): Promise<void> {
    try {
      const rulesData = await this.redisClient?.get('process_rules');
      if (rulesData) {
        const rules: ProcessRule[] = JSON.parse(rulesData);
        rules.forEach(rule => {
          this.processRules.set(rule.id, rule);
        });
        logger.info('已加载进程规则', { count: rules.length });
      }
    } catch (error) {
      logger.error('加载进程规则失败:', error);
    }
  }

  private async saveProcessRules(): Promise<void> {
    try {
      const rules = Array.from(this.processRules.values());
      await this.redisClient?.set('process_rules', JSON.stringify(rules));
    } catch (error) {
      logger.error('保存进程规则失败:', error);
    }
  }

  destroy(): void {
    if (this.monitorInterval) {
      clearInterval(this.monitorInterval);
    }
    if (this.alertCheckInterval) {
      clearInterval(this.alertCheckInterval);
    }
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }

    this.processData.clear();
    this.processRules.clear();
    this.activeAlerts.clear();
    this.processHistory.clear();

    logger.info('进程监控服务已销毁');
  }
}