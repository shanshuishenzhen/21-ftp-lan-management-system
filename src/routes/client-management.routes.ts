// 客户机管理路由
import { Router } from 'express';
import { ClientManagementService } from '@/services/client-management-service';
import { logger } from '@/utils';

const router = Router();
const clientManagementService = new ClientManagementService();

/**
 * 获取客户机列表
 */
router.get('/list', async (req, res) => {
  try {
    const clients = await clientManagementService.getClientList();
    
    res.json({
      success: true,
      clients: clients
    });
  } catch (error) {
    logger.error('获取客户机列表失败:', error);
    res.status(500).json({
      error: {
        code: 'GET_CLIENTS_FAILED',
        message: error instanceof Error ? error.message : '获取客户机列表失败'
      }
    });
  }
});

/**
 * 获取客户机详细信息
 */
router.get('/:clientId/info', async (req, res) => {
  try {
    const { clientId } = req.params;
    const info = await clientManagementService.getClientInfo(clientId);
    
    res.json({
      success: true,
      info: info
    });
  } catch (error) {
    logger.error('获取客户机信息失败:', error);
    res.status(500).json({
      error: {
        code: 'GET_CLIENT_INFO_FAILED',
        message: error instanceof Error ? error.message : '获取客户机信息失败'
      }
    });
  }
});

/**
 * 批量执行软件命令
 */
router.post('/software/execute', async (req, res) => {
  try {
    const { clientIds, action, softwareName, parameters } = req.body;

    if (!clientIds || !Array.isArray(clientIds) || clientIds.length === 0) {
      return res.status(400).json({
        error: {
          code: 'INVALID_PARAMS',
          message: '请选择要操作的客户机'
        }
      });
    }

    if (!action) {
      return res.status(400).json({
        error: {
          code: 'INVALID_PARAMS',
          message: '请指定要执行的操作'
        }
      });
    }

    const command = await clientManagementService.executeSoftwareCommand(clientIds, {
      action,
      softwareName,
      parameters
    });

    res.json({
      success: true,
      commandId: command.id,
      message: `已向 ${clientIds.length} 台客户机发送${action}命令`
    });

    logger.info('批量软件命令执行', {
      commandId: command.id,
      action,
      clientCount: clientIds.length,
      softwareName
    });

  } catch (error) {
    logger.error('执行软件命令失败:', error);
    res.status(500).json({
      error: {
        code: 'EXECUTE_SOFTWARE_FAILED',
        message: error instanceof Error ? error.message : '执行软件命令失败'
      }
    });
  }
});

/**
 * 批量执行文件命令
 */
router.post('/file/execute', async (req, res) => {
  try {
    const { clientIds, action, sourcePath, targetPath, recursive } = req.body;

    if (!clientIds || !Array.isArray(clientIds) || clientIds.length === 0) {
      return res.status(400).json({
        error: {
          code: 'INVALID_PARAMS',
          message: '请选择要操作的客户机'
        }
      });
    }

    if (!action) {
      return res.status(400).json({
        error: {
          code: 'INVALID_PARAMS',
          message: '请指定要执行的操作'
        }
      });
    }

    const command = await clientManagementService.executeFileCommand(clientIds, {
      action,
      sourcePath,
      targetPath,
      recursive
    });

    res.json({
      success: true,
      commandId: command.id,
      message: `已向 ${clientIds.length} 台客户机发送${action}命令`
    });

    logger.info('批量文件命令执行', {
      commandId: command.id,
      action,
      clientCount: clientIds.length,
      sourcePath,
      targetPath
    });

  } catch (error) {
    logger.error('执行文件命令失败:', error);
    res.status(500).json({
      error: {
        code: 'EXECUTE_FILE_FAILED',
        message: error instanceof Error ? error.message : '执行文件命令失败'
      }
    });
  }
});

/**
 * 批量文件传输
 */
router.post('/transfer/batch', async (req, res) => {
  try {
    const { clientIds, type, sourcePath, targetPath } = req.body;

    if (!clientIds || !Array.isArray(clientIds) || clientIds.length === 0) {
      return res.status(400).json({
        error: {
          code: 'INVALID_PARAMS',
          message: '请选择要操作的客户机'
        }
      });
    }

    if (!type || !['upload', 'download'].includes(type)) {
      return res.status(400).json({
        error: {
          code: 'INVALID_PARAMS',
          message: '请指定传输类型'
        }
      });
    }

    if (!sourcePath || !targetPath) {
      return res.status(400).json({
        error: {
          code: 'INVALID_PARAMS',
          message: '请指定源路径和目标路径'
        }
      });
    }

    const tasks = await clientManagementService.batchFileTransfer(
      clientIds,
      type,
      sourcePath,
      targetPath
    );

    res.json({
      success: true,
      tasks: tasks.map(task => ({
        id: task.id,
        clientId: task.clientId,
        type: task.type,
        status: task.status
      })),
      message: `已开始向 ${clientIds.length} 台客户机${type === 'upload' ? '上传' : '下载'}文件`
    });

    logger.info('批量文件传输开始', {
      type,
      clientCount: clientIds.length,
      sourcePath,
      targetPath
    });

  } catch (error) {
    logger.error('批量文件传输失败:', error);
    res.status(500).json({
      error: {
        code: 'BATCH_TRANSFER_FAILED',
        message: error instanceof Error ? error.message : '批量文件传输失败'
      }
    });
  }
});

/**
 * 设置传输速率限制
 */
router.post('/transfer/rate-limit', async (req, res) => {
  try {
    const { clientIds, rateLimit } = req.body;

    if (!clientIds || !Array.isArray(clientIds) || clientIds.length === 0) {
      return res.status(400).json({
        error: {
          code: 'INVALID_PARAMS',
          message: '请选择要操作的客户机'
        }
      });
    }

    if (typeof rateLimit !== 'number' || rateLimit < 0) {
      return res.status(400).json({
        error: {
          code: 'INVALID_PARAMS',
          message: '请输入有效的速率限制值'
        }
      });
    }

    await clientManagementService.setTransferRateLimit(clientIds, rateLimit);

    res.json({
      success: true,
      message: `已设置 ${clientIds.length} 台客户机的传输速率限制为 ${rateLimit} KB/s`
    });

    logger.info('设置传输速率限制', {
      clientCount: clientIds.length,
      rateLimit
    });

  } catch (error) {
    logger.error('设置传输速率限制失败:', error);
    res.status(500).json({
      error: {
        code: 'SET_RATE_LIMIT_FAILED',
        message: error instanceof Error ? error.message : '设置传输速率限制失败'
      }
    });
  }
});

/**
 * 获取命令执行状态
 */
router.get('/command/:commandId/status', (req, res) => {
  try {
    const { commandId } = req.params;
    const command = clientManagementService.getCommandStatus(commandId);

    if (!command) {
      return res.status(404).json({
        error: {
          code: 'COMMAND_NOT_FOUND',
          message: '命令不存在'
        }
      });
    }

    res.json({
      success: true,
      command: command
    });
  } catch (error) {
    logger.error('获取命令状态失败:', error);
    res.status(500).json({
      error: {
        code: 'GET_COMMAND_STATUS_FAILED',
        message: error instanceof Error ? error.message : '获取命令状态失败'
      }
    });
  }
});

/**
 * 获取传输任务状态
 */
router.get('/transfer/:taskId/status', (req, res) => {
  try {
    const { taskId } = req.params;
    const task = clientManagementService.getTransferStatus(taskId);

    if (!task) {
      return res.status(404).json({
        error: {
          code: 'TASK_NOT_FOUND',
          message: '传输任务不存在'
        }
      });
    }

    res.json({
      success: true,
      task: task
    });
  } catch (error) {
    logger.error('获取传输状态失败:', error);
    res.status(500).json({
      error: {
        code: 'GET_TRANSFER_STATUS_FAILED',
        message: error instanceof Error ? error.message : '获取传输状态失败'
      }
    });
  }
});

/**
 * 获取客户机的传输任务
 */
router.get('/:clientId/transfers', (req, res) => {
  try {
    const { clientId } = req.params;
    const transfers = clientManagementService.getClientTransfers(clientId);

    res.json({
      success: true,
      transfers: transfers
    });
  } catch (error) {
    logger.error('获取客户机传输任务失败:', error);
    res.status(500).json({
      error: {
        code: 'GET_CLIENT_TRANSFERS_FAILED',
        message: error instanceof Error ? error.message : '获取客户机传输任务失败'
      }
    });
  }
});

/**
 * 暂停/恢复传输任务
 */
router.post('/transfer/:taskId/pause', async (req, res) => {
  try {
    const { taskId } = req.params;
    const { pause } = req.body;

    await clientManagementService.pauseResumeTransfer(taskId, pause);

    res.json({
      success: true,
      message: pause ? '传输任务已暂停' : '传输任务已恢复'
    });
  } catch (error) {
    logger.error('暂停/恢复传输失败:', error);
    res.status(500).json({
      error: {
        code: 'PAUSE_RESUME_FAILED',
        message: error instanceof Error ? error.message : '暂停/恢复传输失败'
      }
    });
  }
});

/**
 * 取消传输任务
 */
router.post('/transfer/:taskId/cancel', async (req, res) => {
  try {
    const { taskId } = req.params;

    await clientManagementService.cancelTransfer(taskId);

    res.json({
      success: true,
      message: '传输任务已取消'
    });
  } catch (error) {
    logger.error('取消传输失败:', error);
    res.status(500).json({
      error: {
        code: 'CANCEL_TRANSFER_FAILED',
        message: error instanceof Error ? error.message : '取消传输失败'
      }
    });
  }
});

/**
 * 创建测试客户机数据
 */
router.post('/create-test-data', async (req, res) => {
  try {
    const { ClientRepository } = await import('@/database/repositories/client-repository');
    const { DatabaseManager } = await import('@/database/connection');
    
    const dbManager = DatabaseManager.getInstance();
    const clientRepo = new ClientRepository(dbManager.getSQLiteDb());
    
    // 创建5个测试客户机
    const testClients = [
      { ipAddress: '192.168.1.101', hostname: '教师机-01', macAddress: '00:11:22:33:44:01' },
      { ipAddress: '192.168.1.102', hostname: '学生机-01', macAddress: '00:11:22:33:44:02' },
      { ipAddress: '192.168.1.103', hostname: '学生机-02', macAddress: '00:11:22:33:44:03' },
      { ipAddress: '192.168.1.104', hostname: '学生机-03', macAddress: '00:11:22:33:44:04' },
      { ipAddress: '192.168.1.105', hostname: '学生机-04', macAddress: '00:11:22:33:44:05' }
    ];
    
    for (const clientData of testClients) {
      await clientRepo.createOrUpdate({
        ...clientData,
        status: Math.random() > 0.3 ? 'connected' : 'disconnected',
        lastSeen: new Date()
      });
    }
    
    res.json({
      success: true,
      message: '测试数据创建成功',
      count: testClients.length
    });
    
  } catch (error) {
    logger.error('创建测试数据失败:', error);
    res.status(500).json({
      error: {
        code: 'CREATE_TEST_DATA_FAILED',
        message: error instanceof Error ? error.message : '创建测试数据失败'
      }
    });
  }
});

/**
 * 获取系统统计信息
 */
router.get('/stats', async (req, res) => {
  try {
    const stats = await clientManagementService.getSystemStats();

    res.json({
      success: true,
      stats: stats
    });
  } catch (error) {
    logger.error('获取系统统计失败:', error);
    res.status(500).json({
      error: {
        code: 'GET_STATS_FAILED',
        message: error instanceof Error ? error.message : '获取系统统计失败'
      }
    });
  }
});

export default router;