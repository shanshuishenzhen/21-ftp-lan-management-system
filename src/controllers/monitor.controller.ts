// 监控控制器
import { Request, Response } from 'express';
import { ConnectionMonitorService } from '@/services/connection-monitor.service';
import { FTPServiceManager } from '@/ftp';
import { DatabaseManager } from '@/database/connection';
import { logger } from '@/utils';

export class MonitorController {
  private monitorService = new ConnectionMonitorService();

  /**
   * 获取系统状态
   */
  async getSystemStatus(req: Request, res: Response): Promise<void> {
    try {
      const dbHealth = await DatabaseManager.getInstance().healthCheck();
      const ftpStatus = FTPServiceManager.getInstance().getStatus();
      const clientHealth = this.monitorService.getAllClientHealth();

      res.json({
        success: true,
        data: {
          system: {
            uptime: process.uptime(),
            memory: process.memoryUsage(),
            cpu: process.cpuUsage()
          },
          database: {
            sqlite: dbHealth.sqlite ? 'connected' : 'disconnected',
            redis: dbHealth.redis ? 'connected' : 'disconnected'
          },
          ftp: {
            isRunning: ftpStatus.ftpServer.isRunning,
            connections: ftpStatus.ftpServer.totalConnections,
            authenticatedSessions: ftpStatus.ftpServer.authenticatedSessions
          },
          clients: {
            total: clientHealth.length,
            healthy: clientHealth.filter(c => c.isHealthy).length,
            unhealthy: clientHealth.filter(c => !c.isHealthy).length
          }
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('获取系统状态失败:', error);
      
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: '获取系统状态失败'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 获取客户端状态
   */
  async getClientsStatus(req: Request, res: Response): Promise<void> {
    try {
      const clientHealth = this.monitorService.getAllClientHealth();

      res.json({
        success: true,
        data: {
          clients: clientHealth.map(health => ({
            clientId: health.clientId,
            isHealthy: health.isHealthy,
            healthScore: health.healthScore,
            lastCheck: health.lastCheck,
            responseTime: health.responseTime,
            issues: health.issues.length
          }))
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('获取客户端状态失败:', error);
      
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