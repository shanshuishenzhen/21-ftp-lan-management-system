// 客户端管理控制器
import { Request, Response } from 'express';
import { ClientManagementService } from '@/services/client-management.service';
import { ConnectionMonitorService } from '@/services/connection-monitor.service';
import { ValidationError, ClientNotConnectedError } from '@/utils/errors';
import { logger } from '@/utils';

export class ClientController {
  private clientService = new ClientManagementService();
  private monitorService = new ConnectionMonitorService();

  /**
   * 获取客户端列表
   */
  async getClients(req: Request, res: Response): Promise<void> {
    try {
      const { status, search } = req.query;

      let clients = await this.clientService.getConnectedClients();

      // 过滤状态
      if (status) {
        clients = clients.filter(client => client.status === status);
      }

      // 搜索过滤
      if (search) {
        const searchTerm = (search as string).toLowerCase();
        clients = clients.filter(client => 
          client.ipAddress.toLowerCase().includes(searchTerm) ||
          client.hostname.toLowerCase().includes(searchTerm)
        );
      }

      res.json({
        success: true,
        data: {
          clients: clients.map(client => ({
            id: client.id,
            ipAddress: client.ipAddress,
            hostname: client.hostname,
            status: client.status,
            lastSeen: client.lastSeen,
            connectedAt: client.connectedAt
          })),
          total: clients.length
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('获取客户端列表失败:', error);
      
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: '获取客户端列表失败'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 获取客户端详情
   */
  async getClientById(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;

      const status = await this.clientService.getClientStatus(clientId);
      const health = this.monitorService.getClientHealth(clientId);

      res.json({
        success: true,
        data: {
          client: {
            id: status.id,
            isConnected: status.isConnected,
            lastHeartbeat: status.lastHeartbeat,
            activeTransfers: status.activeTransfers,
            runningSoftware: status.runningSoftware
          },
          health: health ? {
            isHealthy: health.isHealthy,
            healthScore: health.healthScore,
            lastCheck: health.lastCheck,
            issues: health.issues
          } : null
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('获取客户端详情失败:', error);

      if (error instanceof ClientNotConnectedError) {
        res.status(404).json({
          success: false,
          error: {
            code: error.code,
            message: error.message
          },
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(500).json({
          success: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: '获取客户端详情失败'
          },
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  /**
   * 断开客户端连接
   */
  async disconnectClient(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;

      const success = await this.clientService.disconnectClient(clientId);

      res.json({
        success,
        message: success ? '客户端连接已断开' : '断开客户端连接失败',
        timestamp: new Date().toISOString()
      });

      if (success) {
        logger.info('客户端连接断开成功', {
          clientId,
          operatedBy: (req as any).user?.userId
        });
      }

    } catch (error) {
      logger.error('断开客户端连接失败:', error);

      if (error instanceof ClientNotConnectedError) {
        res.status(404).json({
          success: false,
          error: {
            code: error.code,
            message: error.message
          },
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(500).json({
          success: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: '断开客户端连接失败'
          },
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  /**
   * 获取客户端配置
   */
  async getClientConfig(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;

      const config = await this.clientService.getClientConfig(clientId);

      res.json({
        success: true,
        data: {
          config: {
            allowedPaths: config.allowedPaths,
            allowedSoftware: config.allowedSoftware,
            transferRateLimit: config.transferRateLimit,
            sessionTimeout: config.sessionTimeout
          }
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('获取客户端配置失败:', error);

      if (error instanceof ClientNotConnectedError) {
        res.status(404).json({
          success: false,
          error: {
            code: error.code,
            message: error.message
          },
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(500).json({
          success: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: '获取客户端配置失败'
          },
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  /**
   * 更新客户端配置
   */
  async updateClientConfig(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      const config = req.body;

      const success = await this.clientService.updateClientConfig(clientId, config);

      res.json({
        success,
        message: success ? '客户端配置更新成功' : '客户端配置更新失败',
        timestamp: new Date().toISOString()
      });

      if (success) {
        logger.info('客户端配置更新成功', {
          clientId,
          updatedBy: (req as any).user?.userId
        });
      }

    } catch (error) {
      logger.error('更新客户端配置失败:', error);

      if (error instanceof ValidationError || error instanceof ClientNotConnectedError) {
        res.status(400).json({
          success: false,
          error: {
            code: error.code,
            message: error.message
          },
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(500).json({
          success: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: '更新客户端配置失败'
          },
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  /**
   * 获取客户端状态
   */
  async getClientStatus(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;

      const status = await this.clientService.getClientStatus(clientId);

      res.json({
        success: true,
        data: {
          status: {
            id: status.id,
            isConnected: status.isConnected,
            lastHeartbeat: status.lastHeartbeat,
            activeTransfers: status.activeTransfers,
            runningSoftware: status.runningSoftware
          }
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('获取客户端状态失败:', error);

      if (error instanceof ClientNotConnectedError) {
        res.status(404).json({
          success: false,
          error: {
            code: error.code,
            message: error.message
          },
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(500).json({
          success: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: '获取客户端状态失败'
          },
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  /**
   * 获取客户端健康状态
   */
  async getClientHealth(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;

      const health = this.monitorService.getClientHealth(clientId);

      if (!health) {
        res.status(404).json({
          success: false,
          error: {
            code: 'HEALTH_DATA_NOT_FOUND',
            message: '客户端健康数据不存在'
          },
          timestamp: new Date().toISOString()
        });
        return;
      }

      res.json({
        success: true,
        data: {
          health: {
            clientId: health.clientId,
            isHealthy: health.isHealthy,
            healthScore: health.healthScore,
            lastCheck: health.lastCheck,
            responseTime: health.responseTime,
            errorCount: health.errorCount,
            consecutiveFailures: health.consecutiveFailures,
            issues: health.issues.map(issue => ({
              type: issue.type,
              severity: issue.severity,
              message: issue.message,
              timestamp: issue.timestamp
            }))
          }
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('获取客户端健康状态失败:', error);
      
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: '获取客户端健康状态失败'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 注册新客户端
   */
  async registerClient(req: Request, res: Response): Promise<void> {
    try {
      const { ipAddress, macAddress, hostname, userId } = req.body;

      if (!ipAddress) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'IP地址不能为空'
          },
          timestamp: new Date().toISOString()
        });
        return;
      }

      const client = await this.clientService.registerClient({
        ipAddress,
        macAddress,
        hostname,
        userId
      });

      res.status(201).json({
        success: true,
        data: {
          client: {
            id: client.id,
            ipAddress: client.ipAddress,
            macAddress: client.macAddress,
            hostname: client.hostname,
            userId: client.userId,
            status: client.status,
            config: client.config
          }
        },
        timestamp: new Date().toISOString()
      });

      logger.info('客户端注册成功', {
        clientId: client.id,
        ipAddress: client.ipAddress,
        registeredBy: (req as any).user?.userId
      });

    } catch (error) {
      logger.error('注册客户端失败:', error);

      if (error instanceof ValidationError) {
        res.status(400).json({
          success: false,
          error: {
            code: error.code,
            message: error.message
          },
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(500).json({
          success: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: '注册客户端失败'
          },
          timestamp: new Date().toISOString()
        });
      }
    }
  }
}