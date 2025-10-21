// 软件管理控制器
import { Request, Response } from 'express';
import { SoftwareControlService } from '@/services/software-control.service';
import { SoftwareWhitelistService } from '@/services/software-whitelist.service';
import { ProcessMonitorService } from '@/services/process-monitor.service';
import { ValidationError, ClientNotConnectedError, SoftwareNotAllowedError } from '@/utils/errors';
import { logger } from '@/utils';

export class SoftwareController {
  private softwareService = new SoftwareControlService();
  private whitelistService = new SoftwareWhitelistService();
  private processService = new ProcessMonitorService();

  /**
   * 启动客户端软件
   */
  async startSoftware(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      const { softwareName, parameters, workingDirectory, timeout } = req.body;

      if (!softwareName) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: '软件名称不能为空'
          },
          timestamp: new Date().toISOString()
        });
        return;
      }

      const success = await this.softwareService.startSoftware(clientId, softwareName, {
        parameters,
        workingDirectory,
        timeout
      });

      res.json({
        success,
        message: success ? '软件启动命令已发送' : '软件启动失败',
        data: {
          softwareName,
          clientId
        },
        timestamp: new Date().toISOString()
      });

      if (success) {
        logger.info('软件启动命令发送成功', {
          clientId,
          softwareName,
          operatedBy: (req as any).user?.userId
        });
      }

    } catch (error) {
      logger.error('启动软件失败:', error);

      if (error instanceof ValidationError || 
          error instanceof ClientNotConnectedError || 
          error instanceof SoftwareNotAllowedError) {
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
            message: '启动软件失败'
          },
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  /**
   * 停止客户端软件
   */
  async stopSoftware(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      const { softwareName, force = false } = req.body;

      if (!softwareName) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: '软件名称不能为空'
          },
          timestamp: new Date().toISOString()
        });
        return;
      }

      const success = await this.softwareService.stopSoftware(clientId, softwareName, force);

      res.json({
        success,
        message: success ? '软件停止命令已发送' : '软件停止失败',
        data: {
          softwareName,
          clientId,
          force
        },
        timestamp: new Date().toISOString()
      });

      if (success) {
        logger.info('软件停止命令发送成功', {
          clientId,
          softwareName,
          force,
          operatedBy: (req as any).user?.userId
        });
      }

    } catch (error) {
      logger.error('停止软件失败:', error);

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
            message: '停止软件失败'
          },
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  /**
   * 获取客户端软件状态
   */
  async getSoftwareStatus(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;

      const statusList = await this.softwareService.getSoftwareStatus(clientId);

      res.json({
        success: true,
        data: {
          software: statusList.map(status => ({
            name: status.name,
            isRunning: status.isRunning,
            processId: status.processId,
            startTime: status.startTime
          }))
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('获取软件状态失败:', error);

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
            message: '获取软件状态失败'
          },
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  /**
   * 获取客户端允许的软件列表
   */
  async getAllowedSoftware(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;

      const allowedSoftware = await this.softwareService.getAllowedSoftware(clientId);

      res.json({
        success: true,
        data: {
          allowedSoftware
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('获取允许软件列表失败:', error);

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
            message: '获取允许软件列表失败'
          },
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  /**
   * 设置客户端允许的软件列表
   */
  async setAllowedSoftware(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      const { softwareList } = req.body;

      if (!Array.isArray(softwareList)) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: '软件列表必须是数组'
          },
          timestamp: new Date().toISOString()
        });
        return;
      }

      const success = await this.softwareService.setAllowedSoftware(clientId, softwareList);

      res.json({
        success,
        message: success ? '软件白名单更新成功' : '软件白名单更新失败',
        data: {
          softwareCount: softwareList.length
        },
        timestamp: new Date().toISOString()
      });

      if (success) {
        logger.info('软件白名单更新成功', {
          clientId,
          softwareCount: softwareList.length,
          updatedBy: (req as any).user?.userId
        });
      }

    } catch (error) {
      logger.error('设置允许软件列表失败:', error);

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
            message: '设置允许软件列表失败'
          },
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  /**
   * 获取客户端进程列表
   */
  async getProcesses(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;

      const processes = await this.processService.getClientProcesses(clientId);

      res.json({
        success: true,
        data: {
          processes: processes.map(process => ({
            processId: process.processId,
            name: process.name,
            executablePath: process.path,
            startTime: process.startTime,
            cpuUsage: process.cpuUsage,
            memoryUsage: process.memoryUsage,
            status: process.status
          }))
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('获取进程列表失败:', error);
      
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: '获取进程列表失败'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 终止客户端进程
   */
  async terminateProcess(req: Request, res: Response): Promise<void> {
    try {
      const { clientId, processId } = req.params;
      const { force = false } = req.body;

      const success = await this.processService.terminateProcess(
        clientId, 
        parseInt(processId), 
        force
      );

      res.json({
        success,
        message: success ? '进程终止命令已发送' : '进程终止失败',
        data: {
          processId: parseInt(processId),
          force
        },
        timestamp: new Date().toISOString()
      });

      if (success) {
        logger.info('进程终止命令发送成功', {
          clientId,
          processId: parseInt(processId),
          force,
          operatedBy: (req as any).user?.userId
        });
      }

    } catch (error) {
      logger.error('终止进程失败:', error);
      
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: '终止进程失败'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 获取全局软件白名单
   */
  async getGlobalWhitelist(req: Request, res: Response): Promise<void> {
    try {
      const { category, search } = req.query;

      const filters: any = {};
      if (category) filters.category = category as string;
      if (search) filters.search = search as string;

      const whitelist = this.whitelistService.getWhitelist(filters);

      res.json({
        success: true,
        data: {
          whitelist: whitelist.map(entry => ({
            id: entry.id,
            name: entry.name,
            displayName: entry.displayName,
            description: entry.description,
            category: entry.category,
            securityLevel: entry.securityLevel,
            isActive: entry.isActive,
            createdAt: entry.createdAt,
            updatedAt: entry.updatedAt
          })),
          total: whitelist.length
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('获取全局软件白名单失败:', error);
      
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: '获取全局软件白名单失败'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 添加软件到全局白名单
   */
  async addToWhitelist(req: Request, res: Response): Promise<void> {
    try {
      const { name, displayName, description, category, securityLevel, executablePath } = req.body;

      const entry = await this.whitelistService.addToWhitelist({
        name,
        displayName,
        description,
        category,
        securityLevel,
        executablePath,
        isActive: true
      });

      res.status(201).json({
        success: true,
        data: {
          entry: {
            id: entry.id,
            name: entry.name,
            displayName: entry.displayName,
            description: entry.description,
            category: entry.category,
            securityLevel: entry.securityLevel,
            isActive: entry.isActive,
            createdAt: entry.createdAt
          }
        },
        timestamp: new Date().toISOString()
      });

      logger.info('软件添加到全局白名单成功', {
        entryId: entry.id,
        name: entry.name,
        addedBy: (req as any).user?.userId
      });

    } catch (error) {
      logger.error('添加软件到白名单失败:', error);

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
            message: '添加软件到白名单失败'
          },
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  /**
   * 获取客户端软件执行日志
   */
  async getExecutionLogs(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      const { limit = 50 } = req.query;

      const logs = await this.softwareService.monitorSoftwareExecution(clientId);
      const limitedLogs = logs.slice(0, parseInt(limit as string));

      res.json({
        success: true,
        data: {
          logs: limitedLogs.map(log => ({
            id: log.id,
            softwareName: log.softwareName,
            action: log.action,
            timestamp: log.timestamp,
            success: log.success,
            errorMessage: log.errorMessage
          })),
          total: logs.length
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('获取执行日志失败:', error);
      
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: '获取执行日志失败'
        },
        timestamp: new Date().toISOString()
      });
    }
  }
}