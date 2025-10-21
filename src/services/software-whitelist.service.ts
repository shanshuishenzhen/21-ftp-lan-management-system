// 软件白名单管理服务
import { EventEmitter } from 'events';
import { RepositoryFactory } from '@/repositories';
import { DatabaseManager } from '@/database/connection';
import { Validator } from '@/utils/validation';
import { ValidationError, DatabaseError } from '@/utils/errors';
import { logger, generateId } from '@/utils';

export interface SoftwareWhitelistEntry {
  id: string;
  name: string;
  displayName: string;
  description?: string;
  version?: string;
  publisher?: string;
  category: string;
  executablePath?: string;
  allowedParameters?: string[];
  securityLevel: 'low' | 'medium' | 'high' | 'critical';
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  metadata?: {
    fileSize?: number;
    checksum?: string;
    digitalSignature?: boolean;
    certificateInfo?: any;
  };
}

export interface WhitelistTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  softwareList: string[];
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface WhitelistRule {
  id: string;
  name: string;
  condition: {
    clientPattern?: string;
    userGroup?: string;
    timeRange?: {
      start: string;
      end: string;
    };
    dayOfWeek?: number[];
  };
  action: 'allow' | 'deny' | 'restrict';
  softwarePatterns: string[];
  priority: number;
  isActive: boolean;
  createdAt: Date;
}

export interface SoftwareUsageStats {
  softwareName: string;
  totalLaunches: number;
  totalUsageTime: number; // seconds
  averageSessionTime: number; // seconds
  lastUsed: Date;
  popularityScore: number;
  clientUsage: {
    clientId: string;
    launches: number;
    usageTime: number;
  }[];
}

export interface SecurityScanResult {
  softwareName: string;
  scanDate: Date;
  threats: {
    type: 'virus' | 'malware' | 'suspicious' | 'unknown';
    severity: 'low' | 'medium' | 'high' | 'critical';
    description: string;
  }[];
  isClean: boolean;
  scanEngine: string;
  scanVersion: string;
}

export class SoftwareWhitelistService extends EventEmitter {
  private clientRepository = RepositoryFactory.getClientRepository();
  private redisClient = DatabaseManager.getInstance().getRedisClient();
  
  private whitelistEntries = new Map<string, SoftwareWhitelistEntry>();
  private whitelistTemplates = new Map<string, WhitelistTemplate>();
  private whitelistRules = new Map<string, WhitelistRule>();
  private usageStats = new Map<string, SoftwareUsageStats>();
  
  private scanInterval: NodeJS.Timeout | null = null;
  private statsUpdateInterval: NodeJS.Timeout | null = null;

  constructor() {
    super();
    this.loadWhitelistData();
    this.startSecurityScanning();
    this.startUsageTracking();
  }

  /**
   * 添加软件到白名单
   */
  async addToWhitelist(entry: Omit<SoftwareWhitelistEntry, 'id' | 'createdAt' | 'updatedAt'>): Promise<SoftwareWhitelistEntry> {
    try {
      this.validateWhitelistEntry(entry);

      // 检查是否已存在
      const existing = Array.from(this.whitelistEntries.values())
        .find(e => e.name.toLowerCase() === entry.name.toLowerCase());
      
      if (existing) {
        throw new ValidationError('软件已在白名单中');
      }

      const newEntry: SoftwareWhitelistEntry = {
        ...entry,
        id: generateId(),
        createdAt: new Date(),
        updatedAt: new Date()
      };

      this.whitelistEntries.set(newEntry.id, newEntry);
      await this.saveWhitelistEntries();

      // 执行安全扫描
      await this.performSecurityScan(newEntry.name);

      logger.info('软件已添加到白名单', {
        entryId: newEntry.id,
        name: newEntry.name,
        category: newEntry.category
      });

      this.emit('softwareWhitelisted', newEntry);
      return newEntry;

    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      logger.error('添加软件到白名单失败:', error);
      throw new DatabaseError('添加软件到白名单失败');
    }
  }

  /**
   * 从白名单移除软件
   */
  async removeFromWhitelist(entryId: string): Promise<boolean> {
    try {
      Validator.validateRequired(entryId, '条目ID');

      const entry = this.whitelistEntries.get(entryId);
      if (!entry) {
        return false;
      }

      this.whitelistEntries.delete(entryId);
      await this.saveWhitelistEntries();

      // 通知所有客户端更新白名单
      await this.notifyWhitelistUpdate();

      logger.info('软件已从白名单移除', {
        entryId,
        name: entry.name
      });

      this.emit('softwareRemovedFromWhitelist', entry);
      return true;

    } catch (error) {
      logger.error('从白名单移除软件失败:', error);
      throw new DatabaseError('从白名单移除软件失败');
    }
  }

  /**
   * 更新白名单条目
   */
  async updateWhitelistEntry(entryId: string, updates: Partial<SoftwareWhitelistEntry>): Promise<SoftwareWhitelistEntry> {
    try {
      Validator.validateRequired(entryId, '条目ID');

      const entry = this.whitelistEntries.get(entryId);
      if (!entry) {
        throw new ValidationError('白名单条目不存在');
      }

      const updatedEntry: SoftwareWhitelistEntry = {
        ...entry,
        ...updates,
        id: entryId, // 确保ID不被修改
        updatedAt: new Date()
      };

      this.whitelistEntries.set(entryId, updatedEntry);
      await this.saveWhitelistEntries();

      logger.info('白名单条目更新成功', { entryId, name: updatedEntry.name });
      this.emit('whitelistEntryUpdated', updatedEntry);

      return updatedEntry;

    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      logger.error('更新白名单条目失败:', error);
      throw new DatabaseError('更新白名单条目失败');
    }
  }

  /**
   * 获取白名单
   */
  getWhitelist(filters?: {
    category?: string;
    securityLevel?: string;
    isActive?: boolean;
    search?: string;
  }): SoftwareWhitelistEntry[] {
    let entries = Array.from(this.whitelistEntries.values());

    if (filters) {
      if (filters.category) {
        entries = entries.filter(e => e.category === filters.category);
      }
      
      if (filters.securityLevel) {
        entries = entries.filter(e => e.securityLevel === filters.securityLevel);
      }
      
      if (filters.isActive !== undefined) {
        entries = entries.filter(e => e.isActive === filters.isActive);
      }
      
      if (filters.search) {
        const searchLower = filters.search.toLowerCase();
        entries = entries.filter(e => 
          e.name.toLowerCase().includes(searchLower) ||
          e.displayName.toLowerCase().includes(searchLower) ||
          (e.description && e.description.toLowerCase().includes(searchLower))
        );
      }
    }

    return entries.sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * 检查软件是否在白名单中
   */
  async isSoftwareWhitelisted(softwareName: string, clientId?: string): Promise<boolean> {
    try {
      // 检查基础白名单
      const isInBasicWhitelist = Array.from(this.whitelistEntries.values())
        .some(entry => 
          entry.isActive && 
          this.matchesSoftwareName(softwareName, entry.name)
        );

      if (!isInBasicWhitelist) {
        return false;
      }

      // 检查白名单规则
      if (clientId) {
        const client = await this.clientRepository.findById(clientId);
        if (client) {
          const matchingRules = this.getMatchingRules(client);
          
          for (const rule of matchingRules) {
            const matches = rule.softwarePatterns.some(pattern => 
              this.matchesSoftwareName(softwareName, pattern)
            );
            
            if (matches) {
              return rule.action === 'allow';
            }
          }
        }
      }

      return true;

    } catch (error) {
      logger.error('检查软件白名单失败:', error);
      return false;
    }
  }

  /**
   * 创建白名单模板
   */
  async createWhitelistTemplate(template: Omit<WhitelistTemplate, 'id' | 'createdAt' | 'updatedAt'>): Promise<WhitelistTemplate> {
    try {
      this.validateWhitelistTemplate(template);

      const newTemplate: WhitelistTemplate = {
        ...template,
        id: generateId(),
        createdAt: new Date(),
        updatedAt: new Date()
      };

      this.whitelistTemplates.set(newTemplate.id, newTemplate);
      await this.saveWhitelistTemplates();

      logger.info('白名单模板创建成功', {
        templateId: newTemplate.id,
        name: newTemplate.name
      });

      this.emit('whitelistTemplateCreated', newTemplate);
      return newTemplate;

    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      logger.error('创建白名单模板失败:', error);
      throw new DatabaseError('创建白名单模板失败');
    }
  }

  /**
   * 应用白名单模板到客户端
   */
  async applyTemplateToClient(clientId: string, templateId: string): Promise<boolean> {
    try {
      const template = this.whitelistTemplates.get(templateId);
      if (!template) {
        throw new ValidationError('白名单模板不存在');
      }

      const client = await this.clientRepository.findById(clientId);
      if (!client) {
        throw new ValidationError('客户端不存在');
      }

      // 更新客户端配置
      const updatedConfig = {
        ...client.config,
        allowedSoftware: template.softwareList
      };

      await this.clientRepository.updateClientConfig(clientId, updatedConfig);

      logger.info('白名单模板应用成功', {
        clientId,
        templateId,
        templateName: template.name
      });

      this.emit('templateAppliedToClient', { clientId, templateId });
      return true;

    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      logger.error('应用白名单模板失败:', error);
      throw new DatabaseError('应用白名单模板失败');
    }
  }

  /**
   * 创建白名单规则
   */
  async createWhitelistRule(rule: Omit<WhitelistRule, 'id' | 'createdAt'>): Promise<WhitelistRule> {
    try {
      this.validateWhitelistRule(rule);

      const newRule: WhitelistRule = {
        ...rule,
        id: generateId(),
        createdAt: new Date()
      };

      this.whitelistRules.set(newRule.id, newRule);
      await this.saveWhitelistRules();

      logger.info('白名单规则创建成功', {
        ruleId: newRule.id,
        name: newRule.name
      });

      this.emit('whitelistRuleCreated', newRule);
      return newRule;

    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      logger.error('创建白名单规则失败:', error);
      throw new DatabaseError('创建白名单规则失败');
    }
  }

  /**
   * 获取软件使用统计
   */
  async getSoftwareUsageStats(softwareName?: string): Promise<SoftwareUsageStats[]> {
    try {
      let stats = Array.from(this.usageStats.values());

      if (softwareName) {
        stats = stats.filter(s => 
          s.softwareName.toLowerCase().includes(softwareName.toLowerCase())
        );
      }

      return stats.sort((a, b) => b.popularityScore - a.popularityScore);

    } catch (error) {
      logger.error('获取软件使用统计失败:', error);
      return [];
    }
  }

  /**
   * 记录软件使用
   */
  async recordSoftwareUsage(clientId: string, softwareName: string, sessionTime: number): Promise<void> {
    try {
      let stats = this.usageStats.get(softwareName);
      
      if (!stats) {
        stats = {
          softwareName,
          totalLaunches: 0,
          totalUsageTime: 0,
          averageSessionTime: 0,
          lastUsed: new Date(),
          popularityScore: 0,
          clientUsage: []
        };
        this.usageStats.set(softwareName, stats);
      }

      // 更新统计数据
      stats.totalLaunches++;
      stats.totalUsageTime += sessionTime;
      stats.averageSessionTime = stats.totalUsageTime / stats.totalLaunches;
      stats.lastUsed = new Date();
      stats.popularityScore = this.calculatePopularityScore(stats);

      // 更新客户端使用统计
      let clientUsage = stats.clientUsage.find(c => c.clientId === clientId);
      if (!clientUsage) {
        clientUsage = { clientId, launches: 0, usageTime: 0 };
        stats.clientUsage.push(clientUsage);
      }
      
      clientUsage.launches++;
      clientUsage.usageTime += sessionTime;

      // 保存到Redis
      await this.saveUsageStats();

      logger.debug('软件使用记录已更新', {
        clientId,
        softwareName,
        sessionTime
      });

    } catch (error) {
      logger.error('记录软件使用失败:', error);
    }
  }

  /**
   * 执行安全扫描
   */
  async performSecurityScan(softwareName: string): Promise<SecurityScanResult> {
    try {
      // 这里应该集成实际的安全扫描引擎
      // 暂时返回模拟结果
      const scanResult: SecurityScanResult = {
        softwareName,
        scanDate: new Date(),
        threats: [],
        isClean: true,
        scanEngine: 'MockScanner',
        scanVersion: '1.0.0'
      };

      // 存储扫描结果
      const scanKey = `security_scan:${softwareName}`;
      await this.redisClient.setEx(scanKey, 24 * 3600, JSON.stringify(scanResult)); // 24小时

      logger.info('安全扫描完成', {
        softwareName,
        isClean: scanResult.isClean,
        threatsFound: scanResult.threats.length
      });

      this.emit('securityScanCompleted', scanResult);
      return scanResult;

    } catch (error) {
      logger.error('执行安全扫描失败:', error);
      throw error;
    }
  }

  /**
   * 获取安全扫描结果
   */
  async getSecurityScanResult(softwareName: string): Promise<SecurityScanResult | null> {
    try {
      const scanKey = `security_scan:${softwareName}`;
      const scanData = await this.redisClient.get(scanKey);
      
      return scanData ? JSON.parse(scanData) : null;

    } catch (error) {
      logger.error('获取安全扫描结果失败:', error);
      return null;
    }
  }

  /**
   * 获取白名单模板列表
   */
  getWhitelistTemplates(): WhitelistTemplate[] {
    return Array.from(this.whitelistTemplates.values());
  }

  /**
   * 获取白名单规则列表
   */
  getWhitelistRules(): WhitelistRule[] {
    return Array.from(this.whitelistRules.values());
  }

  /**
   * 批量导入软件到白名单
   */
  async importSoftwareList(softwareList: string[], category: string = 'imported'): Promise<{
    success: number;
    failed: number;
    errors: string[];
  }> {
    const result = { success: 0, failed: 0, errors: [] as string[] };

    for (const softwareName of softwareList) {
      try {
        await this.addToWhitelist({
          name: softwareName,
          displayName: softwareName,
          category,
          securityLevel: 'medium',
          isActive: true
        });
        result.success++;
      } catch (error) {
        result.failed++;
        result.errors.push(`${softwareName}: ${(error as any).message}`);
      }
    }

    logger.info('批量导入软件完成', result);
    return result;
  }

  /**
   * 验证白名单条目
   */
  private validateWhitelistEntry(entry: Omit<SoftwareWhitelistEntry, 'id' | 'createdAt' | 'updatedAt'>): void {
    Validator.validateRequired(entry.name, '软件名称');
    Validator.validateRequired(entry.displayName, '显示名称');
    Validator.validateRequired(entry.category, '分类');
    
    const validSecurityLevels = ['low', 'medium', 'high', 'critical'];
    if (!validSecurityLevels.includes(entry.securityLevel)) {
      throw new ValidationError('安全级别无效');
    }
  }

  /**
   * 验证白名单模板
   */
  private validateWhitelistTemplate(template: Omit<WhitelistTemplate, 'id' | 'createdAt' | 'updatedAt'>): void {
    Validator.validateRequired(template.name, '模板名称');
    Validator.validateRequired(template.category, '分类');
    Validator.validateArray(template.softwareList, '软件列表');
  }

  /**
   * 验证白名单规则
   */
  private validateWhitelistRule(rule: Omit<WhitelistRule, 'id' | 'createdAt'>): void {
    Validator.validateRequired(rule.name, '规则名称');
    Validator.validateArray(rule.softwarePatterns, '软件模式列表');
    
    const validActions = ['allow', 'deny', 'restrict'];
    if (!validActions.includes(rule.action)) {
      throw new ValidationError('规则动作无效');
    }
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
   * 获取匹配的规则
   */
  private getMatchingRules(client: any): WhitelistRule[] {
    return Array.from(this.whitelistRules.values())
      .filter(rule => {
        if (!rule.isActive) return false;

        if (rule.condition.clientPattern) {
          const pattern = new RegExp(rule.condition.clientPattern);
          if (!pattern.test(client.ipAddress) && !pattern.test(client.hostname)) {
            return false;
          }
        }

        // 其他条件检查...

        return true;
      })
      .sort((a, b) => b.priority - a.priority);
  }

  /**
   * 计算流行度评分
   */
  private calculatePopularityScore(stats: SoftwareUsageStats): number {
    const launchWeight = 0.4;
    const timeWeight = 0.4;
    const recentWeight = 0.2;

    const launchScore = Math.min(stats.totalLaunches / 100, 1) * 100;
    const timeScore = Math.min(stats.totalUsageTime / (24 * 3600), 1) * 100; // 24小时为满分
    
    const daysSinceLastUse = (Date.now() - stats.lastUsed.getTime()) / (24 * 60 * 60 * 1000);
    const recentScore = Math.max(0, 100 - daysSinceLastUse * 10);

    return launchScore * launchWeight + timeScore * timeWeight + recentScore * recentWeight;
  }

  /**
   * 通知白名单更新
   */
  private async notifyWhitelistUpdate(): Promise<void> {
    try {
      const connectedClients = await this.clientRepository.getConnectedClients();
      
      for (const client of connectedClients) {
        const notification = {
          type: 'whitelist_update',
          timestamp: new Date().toISOString()
        };

        await this.redisClient.lPush(`notifications:${client.id}`, JSON.stringify(notification));
        await this.redisClient.expire(`notifications:${client.id}`, 3600);
      }

    } catch (error) {
      logger.error('通知白名单更新失败:', error);
    }
  }

  /**
   * 启动安全扫描
   */
  private startSecurityScanning(): void {
    // 每天执行一次安全扫描
    this.scanInterval = setInterval(async () => {
      await this.performDailySecurityScan();
    }, 24 * 60 * 60 * 1000);

    logger.info('安全扫描服务已启动');
  }

  /**
   * 执行每日安全扫描
   */
  private async performDailySecurityScan(): Promise<void> {
    try {
      const entries = Array.from(this.whitelistEntries.values())
        .filter(e => e.isActive);

      for (const entry of entries) {
        await this.performSecurityScan(entry.name);
      }

      logger.info('每日安全扫描完成', { scannedCount: entries.length });

    } catch (error) {
      logger.error('每日安全扫描失败:', error);
    }
  }

  /**
   * 启动使用统计跟踪
   */
  private startUsageTracking(): void {
    // 每小时保存一次使用统计
    this.statsUpdateInterval = setInterval(async () => {
      await this.saveUsageStats();
    }, 60 * 60 * 1000);

    logger.info('使用统计跟踪已启动');
  }

  /**
   * 加载白名单数据
   */
  private async loadWhitelistData(): Promise<void> {
    try {
      // 加载白名单条目
      const entriesData = await this.redisClient.get('whitelist_entries');
      if (entriesData) {
        const entries: SoftwareWhitelistEntry[] = JSON.parse(entriesData);
        entries.forEach(entry => {
          this.whitelistEntries.set(entry.id, entry);
        });
      }

      // 加载模板
      const templatesData = await this.redisClient.get('whitelist_templates');
      if (templatesData) {
        const templates: WhitelistTemplate[] = JSON.parse(templatesData);
        templates.forEach(template => {
          this.whitelistTemplates.set(template.id, template);
        });
      }

      // 加载规则
      const rulesData = await this.redisClient.get('whitelist_rules');
      if (rulesData) {
        const rules: WhitelistRule[] = JSON.parse(rulesData);
        rules.forEach(rule => {
          this.whitelistRules.set(rule.id, rule);
        });
      }

      // 加载使用统计
      const statsData = await this.redisClient.get('usage_stats');
      if (statsData) {
        const stats: SoftwareUsageStats[] = JSON.parse(statsData);
        stats.forEach(stat => {
          this.usageStats.set(stat.softwareName, stat);
        });
      }

      logger.info('白名单数据加载成功');

    } catch (error) {
      logger.error('加载白名单数据失败:', error);
    }
  }

  /**
   * 保存白名单条目
   */
  private async saveWhitelistEntries(): Promise<void> {
    try {
      const entries = Array.from(this.whitelistEntries.values());
      await this.redisClient.set('whitelist_entries', JSON.stringify(entries));
    } catch (error) {
      logger.error('保存白名单条目失败:', error);
    }
  }

  /**
   * 保存白名单模板
   */
  private async saveWhitelistTemplates(): Promise<void> {
    try {
      const templates = Array.from(this.whitelistTemplates.values());
      await this.redisClient.set('whitelist_templates', JSON.stringify(templates));
    } catch (error) {
      logger.error('保存白名单模板失败:', error);
    }
  }

  /**
   * 保存白名单规则
   */
  private async saveWhitelistRules(): Promise<void> {
    try {
      const rules = Array.from(this.whitelistRules.values());
      await this.redisClient.set('whitelist_rules', JSON.stringify(rules));
    } catch (error) {
      logger.error('保存白名单规则失败:', error);
    }
  }

  /**
   * 保存使用统计
   */
  private async saveUsageStats(): Promise<void> {
    try {
      const stats = Array.from(this.usageStats.values());
      await this.redisClient.set('usage_stats', JSON.stringify(stats));
    } catch (error) {
      logger.error('保存使用统计失败:', error);
    }
  }

  /**
   * 停止服务
   */
  destroy(): void {
    if (this.scanInterval) {
      clearInterval(this.scanInterval);
      this.scanInterval = null;
    }

    if (this.statsUpdateInterval) {
      clearInterval(this.statsUpdateInterval);
      this.statsUpdateInterval = null;
    }

    logger.info('软件白名单服务已停止');
  }
}