// 连接监控和健康检查服务
import { EventEmitter } from 'events';
import { RepositoryFactory } from '@/repositories';
import { DatabaseManager } from '@/database/connection';
import { logger, formatBytes } from '@/utils';

export interface ConnectionHealth {
  clientId: string;
  isHealthy: boolean;
  lastCheck: Date;
  responseTime: number; // ms
  errorCount: number;
  consecutiveFailures: number;
  healthScore: number; // 0-100
  issues: HealthIssue[];
}

export interface HealthIssue {
  type: 'connection' | 'performance' | 'resource' | 'security';
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  timestamp: Date;
  details?: any;
}

export interface NetworkMetrics {
  clientId: string;
  timestamp: Date;
  latency: number; // ms
  bandwidth: number; // bytes/s
  packetLoss: number; // percentage
  jitter: number; // ms
  connectionQuality: 'excellent' | 'good' | 'fair' | 'poor';
}

export interface SystemMetrics {
  clientId: string;
  timestamp: Date;
  cpuUsage: number; // percentage
  memoryUsage: number; // percentage
  diskUsage: number; // percentage
  networkUsage: number; // bytes/s
  activeConnections: number;
  processCount: number;
}

export interface AlertRule {
  id: string;
  name: string;
  condition: {
    metric: string;
    operator: '>' | '<' | '=' | '>=' | '<=';
    threshold: number;
    duration: number; // seconds
  };
  severity: 'low' | 'medium' | 'high' | 'critical';
  isActive: boolean;
  actions: AlertAction[];
}

export interface AlertAction {
  type: 'email' | 'webhook' | 'disconnect' | 'log';
  config: any;
}

export interface Alert {
  id: string;
  ruleId: string;
  clientId: string;
  message: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  timestamp: Date;
  isResolved: boolean;
  resolvedAt?: Date;
}

export class ConnectionMonitorService extends EventEmitter {
  private clientRepository = RepositoryFactory.getClientRepository();
  private redisClient = DatabaseManager.getInstance().getRedisClient();
  
  private healthChecks = new Map<string, ConnectionHealth>();
  private networkMetrics = new Map<string, NetworkMetrics[]>();
  private systemMetrics = new Map<string, SystemMetrics[]>();
  private alertRules = new Map<string, AlertRule>();
  private activeAlerts = new Map<string, Alert>();
  
  private monitorInterval: NodeJS.Timeout | null = null;
  private metricsRetentionDays = 7;
  private healthCheckInterval = 30000; // 30秒
  private metricsCollectionInterval = 60000; // 1分钟

  constructor() {
    super();
    this.loadAlertRules();
    this.startMonitoring();
  }

  /**
   * 启动连接监控
   */
  startMonitoring(): void {
    if (this.monitorInterval) {
      return;
    }

    // 健康检查
    this.monitorInterval = setInterval(async () => {
      await this.performHealthChecks();
    }, this.healthCheckInterval);

    // 指标收集
    setInterval(async () => {
      await this.collectMetrics();
    }, this.metricsCollectionInterval);

    // 数据清理
    setInterval(async () => {
      await this.cleanupOldMetrics();
    }, 24 * 60 * 60 * 1000); // 每天清理一次

    logger.info('连接监控服务已启动');
  }

  /**
   * 停止连接监控
   */
  stopMonitoring(): void {
    if (this.monitorInterval) {
      clearInterval(this.monitorInterval);
      this.monitorInterval = null;
      logger.info('连接监控服务已停止');
    }
  }

  /**
   * 执行健康检查
   */
  async performHealthChecks(): Promise<void> {
    try {
      const connectedClients = await this.clientRepository.getConnectedClients();
      
      for (const client of connectedClients) {
        await this.checkClientHealth(client.id);
      }

      logger.debug('健康检查完成', { clientCount: connectedClients.length });
    } catch (error) {
      logger.error('执行健康检查失败:', error);
    }
  }

  /**
   * 检查单个客户端健康状态
   */
  async checkClientHealth(clientId: string): Promise<ConnectionHealth> {
    const startTime = Date.now();
    const issues: HealthIssue[] = [];
    let isHealthy = true;
    let responseTime = 0;

    try {
      // 获取客户端信息
      const client = await this.clientRepository.findById(clientId);
      if (!client) {
        throw new Error('客户端不存在');
      }

      // 检查连接状态
      if (client.status !== 'connected') {
        issues.push({
          type: 'connection',
          severity: 'high',
          message: '客户端未连接',
          timestamp: new Date()
        });
        isHealthy = false;
      }

      // 检查心跳
      const heartbeatData = await this.getClientHeartbeat(clientId);
      if (!heartbeatData) {
        issues.push({
          type: 'connection',
          severity: 'medium',
          message: '缺少心跳数据',
          timestamp: new Date()
        });
        isHealthy = false;
      } else {
        const heartbeatAge = Date.now() - heartbeatData.timestamp.getTime();
        if (heartbeatAge > 60000) { // 1分钟
          issues.push({
            type: 'connection',
            severity: 'medium',
            message: '心跳数据过期',
            timestamp: new Date(),
            details: { age: heartbeatAge }
          });
          isHealthy = false;
        }
      }

      // 检查系统资源
      if (heartbeatData?.systemInfo) {
        const { cpuUsage, memoryUsage, diskUsage } = heartbeatData.systemInfo;
        
        if (cpuUsage > 90) {
          issues.push({
            type: 'resource',
            severity: 'high',
            message: `CPU使用率过高: ${cpuUsage}%`,
            timestamp: new Date()
          });
        }

        if (memoryUsage > 85) {
          issues.push({
            type: 'resource',
            severity: 'medium',
            message: `内存使用率过高: ${memoryUsage}%`,
            timestamp: new Date()
          });
        }

        if (diskUsage > 95) {
          issues.push({
            type: 'resource',
            severity: 'high',
            message: `磁盘使用率过高: ${diskUsage}%`,
            timestamp: new Date()
          });
        }
      }

      // 检查网络性能
      const networkMetric = await this.getLatestNetworkMetric(clientId);
      if (networkMetric) {
        if (networkMetric.latency > 1000) { // 1秒
          issues.push({
            type: 'performance',
            severity: 'medium',
            message: `网络延迟过高: ${networkMetric.latency}ms`,
            timestamp: new Date()
          });
        }

        if (networkMetric.packetLoss > 5) { // 5%
          issues.push({
            type: 'performance',
            severity: 'high',
            message: `丢包率过高: ${networkMetric.packetLoss}%`,
            timestamp: new Date()
          });
          isHealthy = false;
        }
      }

      responseTime = Date.now() - startTime;

      // 获取历史健康状态
      const previousHealth = this.healthChecks.get(clientId);
      const errorCount = previousHealth ? previousHealth.errorCount : 0;
      const consecutiveFailures = isHealthy ? 0 : (previousHealth?.consecutiveFailures || 0) + 1;

      // 计算健康评分
      const healthScore = this.calculateHealthScore(issues, responseTime, consecutiveFailures);

      const health: ConnectionHealth = {
        clientId,
        isHealthy,
        lastCheck: new Date(),
        responseTime,
        errorCount: isHealthy ? errorCount : errorCount + 1,
        consecutiveFailures,
        healthScore,
        issues
      };

      this.healthChecks.set(clientId, health);

      // 存储健康状态到Redis
      await this.storeHealthStatus(health);

      // 检查告警规则
      await this.checkAlertRules(clientId, health);

      // 发送健康状态事件
      this.emit('healthCheck', health);

      if (!isHealthy) {
        logger.warn('客户端健康检查失败', {
          clientId,
          issues: issues.length,
          healthScore
        });
      }

      return health;

    } catch (error) {
      logger.error('客户端健康检查失败:', { clientId, error });
      
      const health: ConnectionHealth = {
        clientId,
        isHealthy: false,
        lastCheck: new Date(),
        responseTime: Date.now() - startTime,
        errorCount: (this.healthChecks.get(clientId)?.errorCount || 0) + 1,
        consecutiveFailures: (this.healthChecks.get(clientId)?.consecutiveFailures || 0) + 1,
        healthScore: 0,
        issues: [{
          type: 'connection',
          severity: 'critical',
          message: `健康检查失败: ${(error as any).message}`,
          timestamp: new Date()
        }]
      };

      this.healthChecks.set(clientId, health);
      return health;
    }
  }

  /**
   * 收集指标数据
   */
  async collectMetrics(): Promise<void> {
    try {
      const connectedClients = await this.clientRepository.getConnectedClients();
      
      for (const client of connectedClients) {
        await this.collectClientMetrics(client.id);
      }

      logger.debug('指标收集完成', { clientCount: connectedClients.length });
    } catch (error) {
      logger.error('收集指标数据失败:', error);
    }
  }

  /**
   * 收集单个客户端指标
   */
  async collectClientMetrics(clientId: string): Promise<void> {
    try {
      // 收集网络指标
      const networkMetric = await this.measureNetworkMetrics(clientId);
      if (networkMetric) {
        await this.storeNetworkMetric(networkMetric);
      }

      // 收集系统指标
      const systemMetric = await this.collectSystemMetrics(clientId);
      if (systemMetric) {
        await this.storeSystemMetric(systemMetric);
      }

    } catch (error) {
      logger.error('收集客户端指标失败:', { clientId, error });
    }
  }

  /**
   * 测量网络指标
   */
  async measureNetworkMetrics(clientId: string): Promise<NetworkMetrics | null> {
    try {
      const client = await this.clientRepository.findById(clientId);
      if (!client || client.status !== 'connected') {
        return null;
      }

      // 这里应该实现实际的网络测量逻辑
      // 暂时返回模拟数据
      const latency = Math.random() * 100 + 10; // 10-110ms
      const bandwidth = Math.random() * 1000000 + 100000; // 100KB-1MB/s
      const packetLoss = Math.random() * 2; // 0-2%
      const jitter = Math.random() * 10; // 0-10ms

      let connectionQuality: 'excellent' | 'good' | 'fair' | 'poor' = 'excellent';
      if (latency > 100 || packetLoss > 1) {
        connectionQuality = 'poor';
      } else if (latency > 50 || packetLoss > 0.5) {
        connectionQuality = 'fair';
      } else if (latency > 20) {
        connectionQuality = 'good';
      }

      return {
        clientId,
        timestamp: new Date(),
        latency,
        bandwidth,
        packetLoss,
        jitter,
        connectionQuality
      };

    } catch (error) {
      logger.error('测量网络指标失败:', { clientId, error });
      return null;
    }
  }

  /**
   * 收集系统指标
   */
  async collectSystemMetrics(clientId: string): Promise<SystemMetrics | null> {
    try {
      const heartbeatData = await this.getClientHeartbeat(clientId);
      if (!heartbeatData?.systemInfo) {
        return null;
      }

      const { cpuUsage, memoryUsage, diskUsage, networkStatus } = heartbeatData.systemInfo;

      return {
        clientId,
        timestamp: new Date(),
        cpuUsage,
        memoryUsage,
        diskUsage,
        networkUsage: 0, // 需要从心跳数据中获取
        activeConnections: 1, // 需要从心跳数据中获取
        processCount: heartbeatData.activeProcesses?.length || 0
      };

    } catch (error) {
      logger.error('收集系统指标失败:', { clientId, error });
      return null;
    }
  }

  /**
   * 创建告警规则
   */
  async createAlertRule(rule: Omit<AlertRule, 'id'>): Promise<AlertRule> {
    try {
      const newRule: AlertRule = {
        ...rule,
        id: this.generateId()
      };

      this.alertRules.set(newRule.id, newRule);
      await this.saveAlertRules();

      logger.info('告警规则创建成功', { ruleId: newRule.id, name: newRule.name });
      this.emit('alertRuleCreated', newRule);

      return newRule;
    } catch (error) {
      logger.error('创建告警规则失败:', error);
      throw error;
    }
  }

  /**
   * 获取客户端健康状态
   */
  getClientHealth(clientId: string): ConnectionHealth | undefined {
    return this.healthChecks.get(clientId);
  }

  /**
   * 获取所有客户端健康状态
   */
  getAllClientHealth(): ConnectionHealth[] {
    return Array.from(this.healthChecks.values());
  }

  /**
   * 获取客户端网络指标历史
   */
  async getNetworkMetricsHistory(clientId: string, hours: number = 24): Promise<NetworkMetrics[]> {
    try {
      const metricsKey = `network_metrics:${clientId}`;
      const cutoffTime = Date.now() - (hours * 60 * 60 * 1000);
      
      const metricsData = await this.redisClient.zRangeByScore(
        metricsKey,
        cutoffTime,
        Date.now()
      );

      return metricsData.map(data => JSON.parse(data));
    } catch (error) {
      logger.error('获取网络指标历史失败:', error);
      return [];
    }
  }

  /**
   * 获取系统指标历史
   */
  async getSystemMetricsHistory(clientId: string, hours: number = 24): Promise<SystemMetrics[]> {
    try {
      const metricsKey = `system_metrics:${clientId}`;
      const cutoffTime = Date.now() - (hours * 60 * 60 * 1000);
      
      const metricsData = await this.redisClient.zRangeByScore(
        metricsKey,
        cutoffTime,
        Date.now()
      );

      return metricsData.map(data => JSON.parse(data));
    } catch (error) {
      logger.error('获取系统指标历史失败:', error);
      return [];
    }
  }

  /**
   * 获取活动告警
   */
  getActiveAlerts(): Alert[] {
    return Array.from(this.activeAlerts.values()).filter(alert => !alert.isResolved);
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

      logger.info('告警已解决', { alertId });
      this.emit('alertResolved', alert);

      return true;
    } catch (error) {
      logger.error('解决告警失败:', error);
      return false;
    }
  }

  /**
   * 计算健康评分
   */
  private calculateHealthScore(issues: HealthIssue[], responseTime: number, consecutiveFailures: number): number {
    let score = 100;

    // 根据问题严重程度扣分
    issues.forEach(issue => {
      switch (issue.severity) {
        case 'critical':
          score -= 30;
          break;
        case 'high':
          score -= 20;
          break;
        case 'medium':
          score -= 10;
          break;
        case 'low':
          score -= 5;
          break;
      }
    });

    // 根据响应时间扣分
    if (responseTime > 1000) {
      score -= 10;
    } else if (responseTime > 500) {
      score -= 5;
    }

    // 根据连续失败次数扣分
    score -= consecutiveFailures * 5;

    return Math.max(0, Math.min(100, score));
  }

  /**
   * 检查告警规则
   */
  private async checkAlertRules(clientId: string, health: ConnectionHealth): Promise<void> {
    try {
      for (const rule of this.alertRules.values()) {
        if (!rule.isActive) continue;

        const shouldAlert = await this.evaluateAlertRule(rule, clientId, health);
        if (shouldAlert) {
          await this.triggerAlert(rule, clientId, health);
        }
      }
    } catch (error) {
      logger.error('检查告警规则失败:', error);
    }
  }

  /**
   * 评估告警规则
   */
  private async evaluateAlertRule(rule: AlertRule, clientId: string, health: ConnectionHealth): Promise<boolean> {
    const { metric, operator, threshold } = rule.condition;
    let value: number;

    // 获取指标值
    switch (metric) {
      case 'healthScore':
        value = health.healthScore;
        break;
      case 'responseTime':
        value = health.responseTime;
        break;
      case 'consecutiveFailures':
        value = health.consecutiveFailures;
        break;
      default:
        return false;
    }

    // 评估条件
    switch (operator) {
      case '>':
        return value > threshold;
      case '<':
        return value < threshold;
      case '>=':
        return value >= threshold;
      case '<=':
        return value <= threshold;
      case '=':
        return value === threshold;
      default:
        return false;
    }
  }

  /**
   * 触发告警
   */
  private async triggerAlert(rule: AlertRule, clientId: string, health: ConnectionHealth): Promise<void> {
    try {
      const alertId = this.generateId();
      const alert: Alert = {
        id: alertId,
        ruleId: rule.id,
        clientId,
        message: `${rule.name}: 健康评分 ${health.healthScore}`,
        severity: rule.severity,
        timestamp: new Date(),
        isResolved: false
      };

      this.activeAlerts.set(alertId, alert);
      await this.storeAlert(alert);

      // 执行告警动作
      for (const action of rule.actions) {
        await this.executeAlertAction(action, alert);
      }

      logger.warn('告警触发', {
        alertId,
        ruleId: rule.id,
        clientId,
        severity: rule.severity
      });

      this.emit('alertTriggered', alert);

    } catch (error) {
      logger.error('触发告警失败:', error);
    }
  }

  /**
   * 执行告警动作
   */
  private async executeAlertAction(action: AlertAction, alert: Alert): Promise<void> {
    try {
      switch (action.type) {
        case 'log':
          logger.warn('告警日志', { alert });
          break;
        case 'disconnect':
          await this.clientRepository.updateStatus(alert.clientId, 'disconnected');
          break;
        // 其他动作类型的实现
      }
    } catch (error) {
      logger.error('执行告警动作失败:', error);
    }
  }

  // 辅助方法
  private async getClientHeartbeat(clientId: string): Promise<any> {
    try {
      const heartbeatData = await this.redisClient.get(`heartbeat:${clientId}`);
      return heartbeatData ? JSON.parse(heartbeatData) : null;
    } catch (error) {
      return null;
    }
  }

  private async getLatestNetworkMetric(clientId: string): Promise<NetworkMetrics | null> {
    try {
      const metricsKey = `network_metrics:${clientId}`;
      const latest = await this.redisClient.zRange(metricsKey, -1, -1);
      return latest.length > 0 ? JSON.parse(latest[0]) : null;
    } catch (error) {
      return null;
    }
  }

  private async storeHealthStatus(health: ConnectionHealth): Promise<void> {
    try {
      const healthKey = `health:${health.clientId}`;
      await this.redisClient.setEx(healthKey, 3600, JSON.stringify(health));
    } catch (error) {
      logger.error('存储健康状态失败:', error);
    }
  }

  private async storeNetworkMetric(metric: NetworkMetrics): Promise<void> {
    try {
      const metricsKey = `network_metrics:${metric.clientId}`;
      await this.redisClient.zAdd(metricsKey, {
        score: metric.timestamp.getTime(),
        value: JSON.stringify(metric)
      });
      
      // 保留最近7天的数据
      const cutoffTime = Date.now() - (this.metricsRetentionDays * 24 * 60 * 60 * 1000);
      await this.redisClient.zRemRangeByScore(metricsKey, 0, cutoffTime);
    } catch (error) {
      logger.error('存储网络指标失败:', error);
    }
  }

  private async storeSystemMetric(metric: SystemMetrics): Promise<void> {
    try {
      const metricsKey = `system_metrics:${metric.clientId}`;
      await this.redisClient.zAdd(metricsKey, {
        score: metric.timestamp.getTime(),
        value: JSON.stringify(metric)
      });
      
      // 保留最近7天的数据
      const cutoffTime = Date.now() - (this.metricsRetentionDays * 24 * 60 * 60 * 1000);
      await this.redisClient.zRemRangeByScore(metricsKey, 0, cutoffTime);
    } catch (error) {
      logger.error('存储系统指标失败:', error);
    }
  }

  private async storeAlert(alert: Alert): Promise<void> {
    try {
      const alertKey = `alert:${alert.id}`;
      await this.redisClient.setEx(alertKey, 30 * 24 * 3600, JSON.stringify(alert)); // 30天
    } catch (error) {
      logger.error('存储告警失败:', error);
    }
  }

  private async loadAlertRules(): Promise<void> {
    try {
      const rulesData = await this.redisClient.get('alert_rules');
      if (rulesData) {
        const rules: AlertRule[] = JSON.parse(rulesData);
        rules.forEach(rule => {
          this.alertRules.set(rule.id, rule);
        });
        logger.info('告警规则加载成功', { count: rules.length });
      }
    } catch (error) {
      logger.error('加载告警规则失败:', error);
    }
  }

  private async saveAlertRules(): Promise<void> {
    try {
      const rules = Array.from(this.alertRules.values());
      await this.redisClient.set('alert_rules', JSON.stringify(rules));
    } catch (error) {
      logger.error('保存告警规则失败:', error);
    }
  }

  private async cleanupOldMetrics(): Promise<void> {
    try {
      const cutoffTime = Date.now() - (this.metricsRetentionDays * 24 * 60 * 60 * 1000);
      
      // 清理网络指标
      const networkKeys = await this.redisClient.keys('network_metrics:*');
      for (const key of networkKeys) {
        await this.redisClient.zRemRangeByScore(key, 0, cutoffTime);
      }

      // 清理系统指标
      const systemKeys = await this.redisClient.keys('system_metrics:*');
      for (const key of systemKeys) {
        await this.redisClient.zRemRangeByScore(key, 0, cutoffTime);
      }

      logger.info('旧指标数据清理完成');
    } catch (error) {
      logger.error('清理旧指标数据失败:', error);
    }
  }

  private generateId(): string {
    return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
  }
}