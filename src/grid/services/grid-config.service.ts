// 网格配置管理服务
import { GridConfig, GridOperationResult } from '../types';
import { GridValidator } from '../utils/validation';
import { logger } from '@/utils';

/**
 * 网格配置服务
 */
export class GridConfigService {
  private static instance: GridConfigService;
  private config: GridConfig;

  private constructor() {
    // 默认配置 - 支持100个客户机 (10x10网格)
    this.config = {
      rows: 10,
      cols: 10,
      cellSize: 'small', // 使用小尺寸以适应更多客户机
      autoAssign: true,
      showEmptyCells: true,
      refreshInterval: 3 // 更频繁的刷新以支持更多用户
    };
  }

  /**
   * 获取单例实例
   */
  static getInstance(): GridConfigService {
    if (!GridConfigService.instance) {
      GridConfigService.instance = new GridConfigService();
    }
    return GridConfigService.instance;
  }

  /**
   * 获取当前配置
   */
  getConfig(): GridConfig {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  async updateConfig(newConfig: Partial<GridConfig>): Promise<GridOperationResult> {
    try {
      // 验证配置
      const validation = GridValidator.validateGridConfig(newConfig);
      if (!validation.isValid) {
        return {
          success: false,
          message: '配置验证失败',
          error: validation.errors.join(', ')
        };
      }

      // 合并配置
      const updatedConfig = { ...this.config, ...newConfig };
      
      // 保存配置
      await this.saveConfig(updatedConfig);
      
      this.config = updatedConfig;
      
      logger.info('网格配置已更新', { config: updatedConfig });
      
      return {
        success: true,
        message: '配置更新成功',
        data: this.config
      };
    } catch (error) {
      logger.error('更新网格配置失败:', error);
      return {
        success: false,
        message: '配置更新失败',
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 重置为默认配置
   */
  async resetToDefault(): Promise<GridOperationResult> {
    try {
      const defaultConfig: GridConfig = {
        rows: 5,
        cols: 5,
        cellSize: 'medium',
        autoAssign: true,
        showEmptyCells: true,
        refreshInterval: 5
      };

      await this.saveConfig(defaultConfig);
      this.config = defaultConfig;

      logger.info('网格配置已重置为默认值');

      return {
        success: true,
        message: '配置已重置为默认值',
        data: this.config
      };
    } catch (error) {
      logger.error('重置网格配置失败:', error);
      return {
        success: false,
        message: '配置重置失败',
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 验证配置
   */
  validateConfig(config: Partial<GridConfig>): GridOperationResult {
    const validation = GridValidator.validateGridConfig(config);
    
    return {
      success: validation.isValid,
      message: validation.isValid ? '配置验证通过' : '配置验证失败',
      error: validation.isValid ? undefined : validation.errors.join(', '),
      data: validation.warnings ? { warnings: validation.warnings } : undefined
    };
  }

  /**
   * 获取配置历史
   */
  async getConfigHistory(): Promise<GridOperationResult> {
    try {
      // TODO: 从数据库获取配置历史
      // 这里暂时返回当前配置
      return {
        success: true,
        message: '获取配置历史成功',
        data: [
          {
            config: this.config,
            timestamp: new Date(),
            version: '1.0.0'
          }
        ]
      };
    } catch (error) {
      logger.error('获取配置历史失败:', error);
      return {
        success: false,
        message: '获取配置历史失败',
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 导出配置
   */
  exportConfig(): GridOperationResult {
    try {
      const exportData = {
        config: this.config,
        exportTime: new Date().toISOString(),
        version: '1.0.0'
      };

      return {
        success: true,
        message: '配置导出成功',
        data: exportData
      };
    } catch (error) {
      logger.error('导出配置失败:', error);
      return {
        success: false,
        message: '配置导出失败',
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 导入配置
   */
  async importConfig(configData: any): Promise<GridOperationResult> {
    try {
      // 验证导入数据格式
      if (!configData || !configData.config) {
        return {
          success: false,
          message: '导入数据格式无效',
          error: '缺少配置数据'
        };
      }

      // 验证配置
      const validation = GridValidator.validateGridConfig(configData.config);
      if (!validation.isValid) {
        return {
          success: false,
          message: '导入的配置无效',
          error: validation.errors.join(', ')
        };
      }

      // 应用配置
      const result = await this.updateConfig(configData.config);
      if (result.success) {
        logger.info('配置导入成功', { config: configData.config });
      }

      return result;
    } catch (error) {
      logger.error('导入配置失败:', error);
      return {
        success: false,
        message: '配置导入失败',
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 获取配置模板
   */
  getConfigTemplate(): GridOperationResult {
    const template = {
      rows: 5,                    // 行数 (2-10)
      cols: 5,                    // 列数 (2-10)
      cellSize: 'medium',         // 单元格大小: 'small' | 'medium' | 'large'
      autoAssign: true,           // 自动分配位置
      showEmptyCells: true,       // 显示空单元格
      refreshInterval: 5          // 刷新间隔(秒) (1-60)
    };

    return {
      success: true,
      message: '获取配置模板成功',
      data: template
    };
  }

  /**
   * 保存配置到存储
   */
  private async saveConfig(config: GridConfig): Promise<void> {
    // TODO: 实现配置持久化
    // 可以保存到数据库、文件或其他存储方式
    logger.debug('保存网格配置', { config });
  }

  /**
   * 从存储加载配置
   */
  private async loadConfig(): Promise<GridConfig | null> {
    try {
      // TODO: 从数据库或文件加载配置
      return null;
    } catch (error) {
      logger.error('加载网格配置失败:', error);
      return null;
    }
  }

  /**
   * 初始化配置服务
   */
  async initialize(): Promise<void> {
    try {
      const savedConfig = await this.loadConfig();
      if (savedConfig) {
        const validation = GridValidator.validateGridConfig(savedConfig);
        if (validation.isValid) {
          this.config = savedConfig;
          logger.info('已加载保存的网格配置', { config: savedConfig });
        } else {
          logger.warn('保存的配置无效，使用默认配置', { 
            errors: validation.errors 
          });
        }
      }
    } catch (error) {
      logger.error('初始化网格配置服务失败:', error);
    }
  }
}