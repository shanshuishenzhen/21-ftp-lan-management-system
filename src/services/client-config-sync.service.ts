// 客户端配置同步服务
import { EventEmitter } from 'events';
import { ClientConfig } from '@/types';
import { RepositoryFactory } from '@/repositories';
import { DatabaseManager } from '@/database/connection';
import { logger, generateId } from '@/utils';

export interface ConfigChangeEvent {
  clientId: string;
  oldConfig: ClientConfig;
  newConfig: ClientConfig;
  changedFields: string[];
  timestamp: Date;
  source: 'admin' | 'auto' | 'policy';
}

export interface ConfigTemplate {
  id: string;
  name: string;
  description: string;
  config: ClientConfig;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ConfigPolicy {
  id: string;
  name: string;
  conditions: {
    clientPattern?: string; // IP范围或主机名模式
    userGroup?: string;
    timeRange?: {
      start: string; // HH:mm
      end: string;   // HH:mm
    };
    dayOfWeek?: number[]; // 0-6, 0=Sunday
  };
  config: Partial<ClientConfig>;
  priority: number;
  isActive: boolean;
}

export class ClientConfigSyncService extends EventEmitter {
  private clientRepository = RepositoryFactory.getClientRepository();
  private redisClient = DatabaseManager.getInstance().getRedisClient();
  private configTemplates = new Map<string, ConfigTemplate>();
  private configPolicies = new Map<string, ConfigPolicy>();
  private syncInterval: NodeJS.Timeout | null = null;

  constructor() {
    super();
    this.loadConfigTemplates();
    this.loadConfigPolicies();
    this.startConfigSync();
  }

  /**
   * 同步客户端配置
   */
  async syncClientConfig(clientId: string, force: boolean = false): Promise<boolean> {
    try {
      const client = await this.clientRepository.findById(clientId);
      if (!client) {
        logger.warn('客户端不存在，跳过配置同步', { clientId });
        return false;
      }

      // 获取当前配置
      const currentConfig = client.config;

      // 计算新配置
      const newConfig = await this.calculateClientConfig(clientId);

      // 检查配置是否有变化
      if (!force && this.isConfigEqual(currentConfig, newConfig)) {
        logger.debug('客户端配置无变化，跳过同步', { clientId });
        return true;
      }

      // 更新配置
      await this.clientRepository.updateClientConfig(clientId, newConfig);

      // 通知客户端配置更新
      await this.notifyConfigChange(clientId, newConfig);

      // 记录配置变更事件
      const changeEvent: ConfigChangeEvent = {
        clientId,
        oldConfig: currentConfig,
        newConfig,
        changedFields: this.getChangedFields(currentConfig, newConfig),
        timestamp: new Date(),
        source: 'auto'
      };

      await this.recordConfigChange(changeEvent);

      logger.info('客户端配置同步成功', {
        clientId,
        changedFields: changeEvent.changedFields
      });

      this.emit('configSynced', changeEvent);
      return true;

    } catch (error) {
      logger.error('同步客户端配置失败:', error);
      return false;
    }
  }

  /**
   * 批量同步所有客户端配置
   */
  async syncAllClientConfigs(): Promise<{ success: number; failed: number }> {
    try {
      const clients = await this.clientRepository.findAll();
      let success = 0;
      let failed = 0;

      for (const client of clients) {
        try {
          const synced = await this.syncClientConfig(client.id);
          if (synced) {
            success++;
          } else {
            failed++;
          }
        } catch (error) {
          logger.error('同步客户端配置失败:', { clientId: client.id, error });
          failed++;
        }
      }

      logger.info('批量配置同步完成', { success, failed, total: clients.length });
      return { success, failed };

    } catch (error) {
      logger.error('批量同步客户端配置失败:', error);
      throw error;
    }
  }

  /**
   * 创建配置模板
   */
  async createConfigTemplate(template: Omit<ConfigTemplate, 'id' | 'createdAt' | 'updatedAt'>): Promise<ConfigTemplate> {
    try {
      const newTemplate: ConfigTemplate = {
        ...template,
        id: generateId(),
        createdAt: new Date(),
        updatedAt: new Date()
      };

      this.configTemplates.set(newTemplate.id, newTemplate);
      await this.saveConfigTemplates();

      logger.info('配置模板创建成功', { templateId: newTemplate.id, name: newTemplate.name });
      this.emit('templateCreated', newTemplate);

      return newTemplate;
    } catch (error) {
      logger.error('创建配置模板失败:', error);
      throw error;
    }
  }

  /**
   * 更新配置模板
   */
  async updateConfigTemplate(templateId: string, updates: Partial<ConfigTemplate>): Promise<ConfigTemplate> {
    try {
      const template = this.configTemplates.get(templateId);
      if (!template) {
        throw new Error('配置模板不存在');
      }

      const updatedTemplate: ConfigTemplate = {
        ...template,
        ...updates,
        id: templateId, // 确保ID不被修改
        updatedAt: new Date()
      };

      this.configTemplates.set(templateId, updatedTemplate);
      await this.saveConfigTemplates();

      logger.info('配置模板更新成功', { templateId, name: updatedTemplate.name });
      this.emit('templateUpdated', updatedTemplate);

      return updatedTemplate;
    } catch (error) {
      logger.error('更新配置模板失败:', error);
      throw error;
    }
  }

  /**
   * 删除配置模板
   */
  async deleteConfigTemplate(templateId: string): Promise<boolean> {
    try {
      const template = this.configTemplates.get(templateId);
      if (!template) {
        return false;
      }

      this.configTemplates.delete(templateId);
      await this.saveConfigTemplates();

      logger.info('配置模板删除成功', { templateId, name: template.name });
      this.emit('templateDeleted', { templateId, template });

      return true;
    } catch (error) {
      logger.error('删除配置模板失败:', error);
      throw error;
    }
  }

  /**
   * 应用配置模板到客户端
   */
  async applyTemplateToClient(clientId: string, templateId: string): Promise<boolean> {
    try {
      const template = this.configTemplates.get(templateId);
      if (!template) {
        throw new Error('配置模板不存在');
      }

      const client = await this.clientRepository.findById(clientId);
      if (!client) {
        throw new Error('客户端不存在');
      }

      // 应用模板配置
      await this.clientRepository.updateClientConfig(clientId, template.config);

      // 通知客户端配置更新
      await this.notifyConfigChange(clientId, template.config);

      // 记录配置变更
      const changeEvent: ConfigChangeEvent = {
        clientId,
        oldConfig: client.config,
        newConfig: template.config,
        changedFields: this.getChangedFields(client.config, template.config),
        timestamp: new Date(),
        source: 'admin'
      };

      await this.recordConfigChange(changeEvent);

      logger.info('配置模板应用成功', {
        clientId,
        templateId,
        templateName: template.name
      });

      this.emit('templateApplied', { clientId, templateId, changeEvent });
      return true;

    } catch (error) {
      logger.error('应用配置模板失败:', error);
      throw error;
    }
  }

  /**
   * 创建配置策略
   */
  async createConfigPolicy(policy: Omit<ConfigPolicy, 'id'>): Promise<ConfigPolicy> {
    try {
      const newPolicy: ConfigPolicy = {
        ...policy,
        id: generateId()
      };

      this.configPolicies.set(newPolicy.id, newPolicy);
      await this.saveConfigPolicies();

      logger.info('配置策略创建成功', { policyId: newPolicy.id, name: newPolicy.name });
      this.emit('policyCreated', newPolicy);

      // 如果策略是激活的，立即应用到匹配的客户端
      if (newPolicy.isActive) {
        await this.applyPolicyToMatchingClients(newPolicy);
      }

      return newPolicy;
    } catch (error) {
      logger.error('创建配置策略失败:', error);
      throw error;
    }
  }

  /**
   * 更新配置策略
   */
  async updateConfigPolicy(policyId: string, updates: Partial<ConfigPolicy>): Promise<ConfigPolicy> {
    try {
      const policy = this.configPolicies.get(policyId);
      if (!policy) {
        throw new Error('配置策略不存在');
      }

      const updatedPolicy: ConfigPolicy = {
        ...policy,
        ...updates,
        id: policyId // 确保ID不被修改
      };

      this.configPolicies.set(policyId, updatedPolicy);
      await this.saveConfigPolicies();

      logger.info('配置策略更新成功', { policyId, name: updatedPolicy.name });
      this.emit('policyUpdated', updatedPolicy);

      // 如果策略是激活的，重新应用到匹配的客户端
      if (updatedPolicy.isActive) {
        await this.applyPolicyToMatchingClients(updatedPolicy);
      }

      return updatedPolicy;
    } catch (error) {
      logger.error('更新配置策略失败:', error);
      throw error;
    }
  }

  /**
   * 获取所有配置模板
   */
  getConfigTemplates(): ConfigTemplate[] {
    return Array.from(this.configTemplates.values());
  }

  /**
   * 获取所有配置策略
   */
  getConfigPolicies(): ConfigPolicy[] {
    return Array.from(this.configPolicies.values());
  }

  /**
   * 获取客户端配置变更历史
   */
  async getConfigChangeHistory(clientId: string, limit: number = 50): Promise<ConfigChangeEvent[]> {
    try {
      const historyKey = `config_history:${clientId}`;
      const history = await this.redisClient.lRange(historyKey, 0, limit - 1);
      
      return history.map(item => JSON.parse(item));
    } catch (error) {
      logger.error('获取配置变更历史失败:', error);
      return [];
    }
  }

  /**
   * 计算客户端配置
   */
  private async calculateClientConfig(clientId: string): Promise<ClientConfig> {
    try {
      const client = await this.clientRepository.findById(clientId);
      if (!client) {
        throw new Error('客户端不存在');
      }

      // 从基础配置开始
      let config: ClientConfig = { ...client.config };

      // 获取默认模板
      const defaultTemplate = Array.from(this.configTemplates.values())
        .find(t => t.isDefault);
      
      if (defaultTemplate) {
        config = { ...defaultTemplate.config };
      }

      // 应用匹配的策略
      const matchingPolicies = this.getMatchingPolicies(client);
      
      // 按优先级排序并应用
      matchingPolicies
        .sort((a, b) => b.priority - a.priority)
        .forEach(policy => {
          config = this.mergeConfig(config, policy.config);
        });

      return config;
    } catch (error) {
      logger.error('计算客户端配置失败:', error);
      throw error;
    }
  }

  /**
   * 获取匹配的策略
   */
  private getMatchingPolicies(client: any): ConfigPolicy[] {
    const now = new Date();
    const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
    const currentDay = now.getDay();

    return Array.from(this.configPolicies.values())
      .filter(policy => {
        if (!policy.isActive) return false;

        // 检查客户端模式匹配
        if (policy.conditions.clientPattern) {
          const pattern = new RegExp(policy.conditions.clientPattern);
          if (!pattern.test(client.ipAddress) && !pattern.test(client.hostname)) {
            return false;
          }
        }

        // 检查时间范围
        if (policy.conditions.timeRange) {
          const { start, end } = policy.conditions.timeRange;
          if (currentTime < start || currentTime > end) {
            return false;
          }
        }

        // 检查星期
        if (policy.conditions.dayOfWeek && policy.conditions.dayOfWeek.length > 0) {
          if (!policy.conditions.dayOfWeek.includes(currentDay)) {
            return false;
          }
        }

        return true;
      });
  }

  /**
   * 合并配置
   */
  private mergeConfig(baseConfig: ClientConfig, policyConfig: Partial<ClientConfig>): ClientConfig {
    const merged = { ...baseConfig };

    if (policyConfig.allowedPaths) {
      merged.allowedPaths = [...new Set([...merged.allowedPaths, ...policyConfig.allowedPaths])];
    }

    if (policyConfig.allowedSoftware) {
      merged.allowedSoftware = [...new Set([...merged.allowedSoftware, ...policyConfig.allowedSoftware])];
    }

    if (policyConfig.transferRateLimit !== undefined) {
      merged.transferRateLimit = policyConfig.transferRateLimit;
    }

    if (policyConfig.sessionTimeout !== undefined) {
      merged.sessionTimeout = policyConfig.sessionTimeout;
    }

    return merged;
  }

  /**
   * 检查配置是否相等
   */
  private isConfigEqual(config1: ClientConfig, config2: ClientConfig): boolean {
    return JSON.stringify(config1) === JSON.stringify(config2);
  }

  /**
   * 获取配置变更字段
   */
  private getChangedFields(oldConfig: ClientConfig, newConfig: ClientConfig): string[] {
    const changedFields: string[] = [];

    if (JSON.stringify(oldConfig.allowedPaths) !== JSON.stringify(newConfig.allowedPaths)) {
      changedFields.push('allowedPaths');
    }

    if (JSON.stringify(oldConfig.allowedSoftware) !== JSON.stringify(newConfig.allowedSoftware)) {
      changedFields.push('allowedSoftware');
    }

    if (oldConfig.transferRateLimit !== newConfig.transferRateLimit) {
      changedFields.push('transferRateLimit');
    }

    if (oldConfig.sessionTimeout !== newConfig.sessionTimeout) {
      changedFields.push('sessionTimeout');
    }

    return changedFields;
  }

  /**
   * 通知配置变更
   */
  private async notifyConfigChange(clientId: string, config: ClientConfig): Promise<void> {
    try {
      // 将配置更新通知存储到Redis队列
      const notification = {
        type: 'config_update',
        clientId,
        config,
        timestamp: new Date().toISOString()
      };

      await this.redisClient.lPush(`notifications:${clientId}`, JSON.stringify(notification));
      await this.redisClient.expire(`notifications:${clientId}`, 3600); // 1小时过期

      logger.debug('配置变更通知已发送', { clientId });
    } catch (error) {
      logger.error('发送配置变更通知失败:', error);
    }
  }

  /**
   * 记录配置变更
   */
  private async recordConfigChange(changeEvent: ConfigChangeEvent): Promise<void> {
    try {
      const historyKey = `config_history:${changeEvent.clientId}`;
      
      // 添加到历史记录
      await this.redisClient.lPush(historyKey, JSON.stringify(changeEvent));
      
      // 保留最近100条记录
      await this.redisClient.lTrim(historyKey, 0, 99);
      
      // 设置过期时间（30天）
      await this.redisClient.expire(historyKey, 30 * 24 * 3600);

    } catch (error) {
      logger.error('记录配置变更失败:', error);
    }
  }

  /**
   * 应用策略到匹配的客户端
   */
  private async applyPolicyToMatchingClients(policy: ConfigPolicy): Promise<void> {
    try {
      const clients = await this.clientRepository.findAll();
      
      for (const client of clients) {
        const matchingPolicies = this.getMatchingPolicies(client);
        if (matchingPolicies.some(p => p.id === policy.id)) {
          await this.syncClientConfig(client.id, true);
        }
      }

      logger.info('策略应用到匹配客户端完成', { policyId: policy.id });
    } catch (error) {
      logger.error('应用策略到匹配客户端失败:', error);
    }
  }

  /**
   * 加载配置模板
   */
  private async loadConfigTemplates(): Promise<void> {
    try {
      const templatesData = await this.redisClient.get('config_templates');
      if (templatesData) {
        const templates: ConfigTemplate[] = JSON.parse(templatesData);
        templates.forEach(template => {
          this.configTemplates.set(template.id, template);
        });
        logger.info('配置模板加载成功', { count: templates.length });
      }
    } catch (error) {
      logger.error('加载配置模板失败:', error);
    }
  }

  /**
   * 保存配置模板
   */
  private async saveConfigTemplates(): Promise<void> {
    try {
      const templates = Array.from(this.configTemplates.values());
      await this.redisClient.set('config_templates', JSON.stringify(templates));
    } catch (error) {
      logger.error('保存配置模板失败:', error);
    }
  }

  /**
   * 加载配置策略
   */
  private async loadConfigPolicies(): Promise<void> {
    try {
      const policiesData = await this.redisClient.get('config_policies');
      if (policiesData) {
        const policies: ConfigPolicy[] = JSON.parse(policiesData);
        policies.forEach(policy => {
          this.configPolicies.set(policy.id, policy);
        });
        logger.info('配置策略加载成功', { count: policies.length });
      }
    } catch (error) {
      logger.error('加载配置策略失败:', error);
    }
  }

  /**
   * 保存配置策略
   */
  private async saveConfigPolicies(): Promise<void> {
    try {
      const policies = Array.from(this.configPolicies.values());
      await this.redisClient.set('config_policies', JSON.stringify(policies));
    } catch (error) {
      logger.error('保存配置策略失败:', error);
    }
  }

  /**
   * 启动配置同步
   */
  private startConfigSync(): void {
    // 每5分钟检查一次配置同步
    this.syncInterval = setInterval(async () => {
      try {
        await this.syncAllClientConfigs();
      } catch (error) {
        logger.error('定时配置同步失败:', error);
      }
    }, 5 * 60 * 1000);

    logger.info('配置同步服务已启动');
  }

  /**
   * 停止配置同步
   */
  stopConfigSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
      logger.info('配置同步服务已停止');
    }
  }
}