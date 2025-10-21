// 网格管理控制器
import { Request, Response } from 'express';
import { GridConfigService, GridManagerService } from '../services';
import { GridValidator } from '../utils/validation';
import { ClientOperation, ClientOperationRequest } from '../types';
import { logger } from '@/utils';

/**
 * 网格管理控制器
 */
export class GridController {
  private gridConfigService: GridConfigService;
  private gridManagerService: GridManagerService;

  constructor() {
    this.gridConfigService = GridConfigService.getInstance();
    this.gridManagerService = GridManagerService.getInstance();
  }

  /**
   * 获取网格配置
   */
  async getGridConfig(req: Request, res: Response): Promise<void> {
    try {
      const config = this.gridConfigService.getConfig();
      
      res.json({
        success: true,
        data: config,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      logger.error('获取网格配置失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'GET_CONFIG_FAILED',
          message: '获取网格配置失败'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 更新网格配置
   */
  async updateGridConfig(req: Request, res: Response): Promise<void> {
    try {
      const configUpdate = req.body;
      
      // 验证请求数据
      const validation = GridValidator.validateGridConfig(configUpdate);
      if (!validation.isValid) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_CONFIG',
            message: '配置数据无效',
            details: validation.errors
          },
          timestamp: new Date().toISOString()
        });
        return;
      }

      // 更新配置
      const result = await this.gridConfigService.updateConfig(configUpdate);
      
      if (result.success) {
        res.json({
          success: true,
          data: result.data,
          message: result.message,
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(400).json({
          success: false,
          error: {
            code: 'UPDATE_CONFIG_FAILED',
            message: result.message,
            details: result.error
          },
          timestamp: new Date().toISOString()
        });
      }
    } catch (error) {
      logger.error('更新网格配置失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'UPDATE_CONFIG_ERROR',
          message: '更新网格配置时发生错误'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 重置网格配置
   */
  async resetGridConfig(req: Request, res: Response): Promise<void> {
    try {
      const result = await this.gridConfigService.resetToDefault();
      
      if (result.success) {
        res.json({
          success: true,
          data: result.data,
          message: result.message,
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(500).json({
          success: false,
          error: {
            code: 'RESET_CONFIG_FAILED',
            message: result.message,
            details: result.error
          },
          timestamp: new Date().toISOString()
        });
      }
    } catch (error) {
      logger.error('重置网格配置失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'RESET_CONFIG_ERROR',
          message: '重置网格配置时发生错误'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 验证网格配置
   */
  async validateGridConfig(req: Request, res: Response): Promise<void> {
    try {
      const configToValidate = req.body;
      const result = this.gridConfigService.validateConfig(configToValidate);
      
      res.json({
        success: true,
        data: {
          isValid: result.success,
          errors: result.error ? [result.error] : [],
          warnings: result.data?.warnings || []
        },
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      logger.error('验证网格配置失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'VALIDATE_CONFIG_ERROR',
          message: '验证网格配置时发生错误'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 获取配置模板
   */
  async getConfigTemplate(req: Request, res: Response): Promise<void> {
    try {
      const result = this.gridConfigService.getConfigTemplate();
      
      res.json({
        success: true,
        data: result.data,
        message: result.message,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      logger.error('获取配置模板失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'GET_TEMPLATE_ERROR',
          message: '获取配置模板时发生错误'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 导出网格配置
   */
  async exportGridConfig(req: Request, res: Response): Promise<void> {
    try {
      const result = this.gridConfigService.exportConfig();
      
      if (result.success) {
        // 设置下载响应头
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', 'attachment; filename="grid-config.json"');
        
        res.json(result.data);
      } else {
        res.status(500).json({
          success: false,
          error: {
            code: 'EXPORT_CONFIG_FAILED',
            message: result.message,
            details: result.error
          },
          timestamp: new Date().toISOString()
        });
      }
    } catch (error) {
      logger.error('导出网格配置失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'EXPORT_CONFIG_ERROR',
          message: '导出网格配置时发生错误'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 导入网格配置
   */
  async importGridConfig(req: Request, res: Response): Promise<void> {
    try {
      const configData = req.body;
      const result = await this.gridConfigService.importConfig(configData);
      
      if (result.success) {
        res.json({
          success: true,
          data: result.data,
          message: result.message,
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(400).json({
          success: false,
          error: {
            code: 'IMPORT_CONFIG_FAILED',
            message: result.message,
            details: result.error
          },
          timestamp: new Date().toISOString()
        });
      }
    } catch (error) {
      logger.error('导入网格配置失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'IMPORT_CONFIG_ERROR',
          message: '导入网格配置时发生错误'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 获取网格统计信息
   */
  async getGridStats(req: Request, res: Response): Promise<void> {
    try {
      const stats = this.gridManagerService.getGridStats();

      res.json({
        success: true,
        data: stats,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      logger.error('获取网格统计信息失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'GET_STATS_ERROR',
          message: '获取网格统计信息时发生错误'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 获取网格数据
   */
  async getGridData(req: Request, res: Response): Promise<void> {
    try {
      const gridData = this.gridManagerService.getGridData();

      res.json({
        success: true,
        data: {
          config: gridData.config,
          cells: gridData.cells,
          clientCount: gridData.clients.size,
          lastUpdated: gridData.lastUpdated
        },
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      logger.error('获取网格数据失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'GET_GRID_DATA_ERROR',
          message: '获取网格数据时发生错误'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 获取所有客户机
   */
  async getAllClients(req: Request, res: Response): Promise<void> {
    try {
      const clients = this.gridManagerService.getAllClients();

      res.json({
        success: true,
        data: clients,
        count: clients.length,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      logger.error('获取客户机列表失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'GET_CLIENTS_ERROR',
          message: '获取客户机列表时发生错误'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 根据ID获取客户机
   */
  async getClientById(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      const client = this.gridManagerService.getClientById(clientId);

      if (!client) {
        res.status(404).json({
          success: false,
          error: {
            code: 'CLIENT_NOT_FOUND',
            message: '客户机不存在'
          },
          timestamp: new Date().toISOString()
        });
        return;
      }

      res.json({
        success: true,
        data: client,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      logger.error('获取客户机详情失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'GET_CLIENT_ERROR',
          message: '获取客户机详情时发生错误'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 断开客户机连接
   */
  async disconnectClient(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      
      const operationRequest: ClientOperationRequest = {
        clientId,
        operation: ClientOperation.DISCONNECT
      };

      const result = await this.gridManagerService.executeClientOperation(operationRequest);

      if (result.success) {
        res.json({
          success: true,
          message: result.message,
          data: result.data,
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(400).json({
          success: false,
          error: {
            code: 'DISCONNECT_CLIENT_FAILED',
            message: result.message,
            details: result.error
          },
          timestamp: new Date().toISOString()
        });
      }
    } catch (error) {
      logger.error('断开客户机连接失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'DISCONNECT_CLIENT_ERROR',
          message: '断开客户机连接时发生错误'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 分配客户机位置
   */
  async assignClientPosition(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      const { position } = req.body;

      if (!position || typeof position.row !== 'number' || typeof position.col !== 'number') {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_POSITION',
            message: '位置参数无效，需要包含row和col数字'
          },
          timestamp: new Date().toISOString()
        });
        return;
      }

      const operationRequest: ClientOperationRequest = {
        clientId,
        operation: ClientOperation.ASSIGN_POSITION,
        parameters: { position }
      };

      const result = await this.gridManagerService.executeClientOperation(operationRequest);

      if (result.success) {
        res.json({
          success: true,
          message: result.message,
          data: result.data,
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(400).json({
          success: false,
          error: {
            code: 'ASSIGN_POSITION_FAILED',
            message: result.message,
            details: result.error
          },
          timestamp: new Date().toISOString()
        });
      }
    } catch (error) {
      logger.error('分配客户机位置失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'ASSIGN_POSITION_ERROR',
          message: '分配客户机位置时发生错误'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 获取客户机传输历史
   */
  async getClientHistory(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      
      const operationRequest: ClientOperationRequest = {
        clientId,
        operation: ClientOperation.VIEW_HISTORY
      };

      const result = await this.gridManagerService.executeClientOperation(operationRequest);

      if (result.success) {
        res.json({
          success: true,
          data: result.data,
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(404).json({
          success: false,
          error: {
            code: 'GET_HISTORY_FAILED',
            message: result.message,
            details: result.error
          },
          timestamp: new Date().toISOString()
        });
      }
    } catch (error) {
      logger.error('获取客户机历史失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'GET_HISTORY_ERROR',
          message: '获取客户机历史时发生错误'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 搜索客户机
   */
  async searchClients(req: Request, res: Response): Promise<void> {
    try {
      const filter = req.body;
      
      // 验证搜索过滤器
      const validation = GridValidator.validateSearchFilter(filter);
      if (!validation.isValid) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_FILTER',
            message: '搜索过滤器无效',
            details: validation.errors
          },
          timestamp: new Date().toISOString()
        });
        return;
      }

      const clients = this.gridManagerService.searchClients(filter);

      res.json({
        success: true,
        data: clients,
        count: clients.length,
        filter,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      logger.error('搜索客户机失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'SEARCH_CLIENTS_ERROR',
          message: '搜索客户机时发生错误'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 清理离线客户机
   */
  async cleanupOfflineClients(req: Request, res: Response): Promise<void> {
    try {
      const { olderThanMinutes = 30 } = req.body;
      
      if (typeof olderThanMinutes !== 'number' || olderThanMinutes < 1) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_PARAMETER',
            message: '时间参数无效，必须是大于0的数字'
          },
          timestamp: new Date().toISOString()
        });
        return;
      }

      const result = await this.gridManagerService.cleanupOfflineClients(olderThanMinutes);

      if (result.success) {
        res.json({
          success: true,
          message: result.message,
          data: result.data,
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(500).json({
          success: false,
          error: {
            code: 'CLEANUP_FAILED',
            message: result.message,
            details: result.error
          },
          timestamp: new Date().toISOString()
        });
      }
    } catch (error) {
      logger.error('清理离线客户机失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'CLEANUP_ERROR',
          message: '清理离线客户机时发生错误'
        },
        timestamp: new Date().toISOString()
      });
    }
  }
}