// 日志控制器
import { Request, Response } from 'express';
import { LogService } from '@/services/log.service';
import { logger } from '@/utils';

export class LogController {
  private logService = new LogService();

  /**
   * 获取系统日志
   */
  async getLogs(req: Request, res: Response): Promise<void> {
    try {
      const { level, limit = 100, clientId, userId } = req.query;

      const filters = {
        level: level as 'info' | 'error' | 'warning' | 'debug' | undefined,
        limit: parseInt(limit as string),
        clientId: clientId as string,
        userId: userId as string
      };

      const logs = await this.logService.getLogs(filters);

      res.json({
        success: true,
        data: {
          logs: logs.map(log => ({
            id: log.id,
            level: log.level,
            message: log.message,
            timestamp: log.timestamp,
            userId: log.userId,
            clientId: log.clientId,
            metadata: log.metadata
          })),
          total: logs.length
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('获取系统日志失败:', error);
      
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: '获取系统日志失败'
        },
        timestamp: new Date().toISOString()
      });
    }
  }
}