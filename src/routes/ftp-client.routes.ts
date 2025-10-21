// FTP客户端路由
import { Router } from 'express';
import { FTPClientService } from '@/services/ftp-client-service';
import { logger } from '@/utils';

const router = Router();
const ftpClientService = new FTPClientService();

/**
 * 连接到FTP服务器
 */
router.post('/connect', async (req, res) => {
  try {
    const { host, port, username, password } = req.body;

    if (!host || !username || !password) {
      return res.status(400).json({
        error: {
          code: 'INVALID_PARAMS',
          message: '缺少必要的连接参数'
        }
      });
    }

    const connection = await ftpClientService.connect({
      host,
      port: port || 21,
      username,
      password,
      userId: 'anonymous' // 简化处理，暂时使用匿名用户
    });

    logger.info('FTP连接成功', { host, username, userId: 'anonymous' });

    res.json({
      success: true,
      connectionId: connection.id,
      message: '连接成功'
    });
  } catch (error) {
    logger.error('FTP连接失败:', error);
    res.status(500).json({
      error: {
        code: 'CONNECTION_FAILED',
        message: error instanceof Error ? error.message : '连接失败'
      }
    });
  }
});

/**
 * 断开FTP连接
 */
router.post('/disconnect/:connectionId', async (req, res) => {
  try {
    const { connectionId } = req.params;

    await ftpClientService.disconnect(connectionId, 'anonymous');

    logger.info('FTP连接已断开', { connectionId, userId: 'anonymous' });

    res.json({
      success: true,
      message: '连接已断开'
    });
  } catch (error) {
    logger.error('断开FTP连接失败:', error);
    res.status(500).json({
      error: {
        code: 'DISCONNECT_FAILED',
        message: error instanceof Error ? error.message : '断开连接失败'
      }
    });
  }
});

/**
 * 获取远程目录列表
 */
router.get('/list/:connectionId', async (req, res) => {
  try {
    const { connectionId } = req.params;
    const { path = '/' } = req.query;

    const files = await ftpClientService.listDirectory(
      connectionId, 
      path as string, 
      'anonymous'
    );

    res.json(files);
  } catch (error) {
    logger.error('获取目录列表失败:', error);
    res.status(500).json({
      error: {
        code: 'LIST_FAILED',
        message: error instanceof Error ? error.message : '获取目录列表失败'
      }
    });
  }
});

/**
 * 上传文件
 */
router.post('/upload/:connectionId', async (req, res) => {
  try {
    const { connectionId } = req.params;
    const { localPath, remotePath } = req.body;

    if (!localPath || !remotePath) {
      return res.status(400).json({
        error: {
          code: 'INVALID_PARAMS',
          message: '缺少文件路径参数'
        }
      });
    }

    const result = await ftpClientService.uploadFile(
      connectionId,
      localPath,
      remotePath,
      'anonymous'
    );

    logger.info('文件上传成功', { localPath, remotePath, userId: 'anonymous' });

    res.json({
      success: true,
      transferId: result.transferId,
      message: '上传成功'
    });
  } catch (error) {
    logger.error('文件上传失败:', error);
    res.status(500).json({
      error: {
        code: 'UPLOAD_FAILED',
        message: error instanceof Error ? error.message : '上传失败'
      }
    });
  }
});

/**
 * 下载文件
 */
router.post('/download/:connectionId', async (req, res) => {
  try {
    const { connectionId } = req.params;
    const { remotePath, localPath } = req.body;

    if (!remotePath || !localPath) {
      return res.status(400).json({
        error: {
          code: 'INVALID_PARAMS',
          message: '缺少文件路径参数'
        }
      });
    }

    const result = await ftpClientService.downloadFile(
      connectionId,
      remotePath,
      localPath,
      'anonymous'
    );

    logger.info('文件下载成功', { remotePath, localPath, userId: 'anonymous' });

    res.json({
      success: true,
      transferId: result.transferId,
      message: '下载成功'
    });
  } catch (error) {
    logger.error('文件下载失败:', error);
    res.status(500).json({
      error: {
        code: 'DOWNLOAD_FAILED',
        message: error instanceof Error ? error.message : '下载失败'
      }
    });
  }
});

/**
 * 删除远程文件
 */
router.delete('/file/:connectionId', async (req, res) => {
  try {
    const { connectionId } = req.params;
    const { path } = req.body;

    if (!path) {
      return res.status(400).json({
        error: {
          code: 'INVALID_PARAMS',
          message: '缺少文件路径参数'
        }
      });
    }

    await ftpClientService.deleteFile(connectionId, path, 'anonymous');

    logger.info('文件删除成功', { path, userId: 'anonymous' });

    res.json({
      success: true,
      message: '删除成功'
    });
  } catch (error) {
    logger.error('文件删除失败:', error);
    res.status(500).json({
      error: {
        code: 'DELETE_FAILED',
        message: error instanceof Error ? error.message : '删除失败'
      }
    });
  }
});

/**
 * 创建远程目录
 */
router.post('/mkdir/:connectionId', async (req, res) => {
  try {
    const { connectionId } = req.params;
    const { path } = req.body;

    if (!path) {
      return res.status(400).json({
        error: {
          code: 'INVALID_PARAMS',
          message: '缺少目录路径参数'
        }
      });
    }

    await ftpClientService.createDirectory(connectionId, path, 'anonymous');

    logger.info('目录创建成功', { path, userId: 'anonymous' });

    res.json({
      success: true,
      message: '目录创建成功'
    });
  } catch (error) {
    logger.error('目录创建失败:', error);
    res.status(500).json({
      error: {
        code: 'MKDIR_FAILED',
        message: error instanceof Error ? error.message : '目录创建失败'
      }
    });
  }
});

/**
 * 重命名文件/目录
 */
router.post('/rename/:connectionId', async (req, res) => {
  try {
    const { connectionId } = req.params;
    const { oldPath, newPath } = req.body;

    if (!oldPath || !newPath) {
      return res.status(400).json({
        error: {
          code: 'INVALID_PARAMS',
          message: '缺少路径参数'
        }
      });
    }

    await ftpClientService.renameFile(connectionId, oldPath, newPath, 'anonymous');

    logger.info('文件重命名成功', { oldPath, newPath, userId: 'anonymous' });

    res.json({
      success: true,
      message: '重命名成功'
    });
  } catch (error) {
    logger.error('文件重命名失败:', error);
    res.status(500).json({
      error: {
        code: 'RENAME_FAILED',
        message: error instanceof Error ? error.message : '重命名失败'
      }
    });
  }
});

/**
 * 获取传输进度
 */
router.get('/transfer/:transferId/progress', async (req, res) => {
  try {
    const { transferId } = req.params;

    const progress = await ftpClientService.getTransferProgress(transferId, 'anonymous');

    res.json(progress);
  } catch (error) {
    logger.error('获取传输进度失败:', error);
    res.status(500).json({
      error: {
        code: 'PROGRESS_FAILED',
        message: error instanceof Error ? error.message : '获取进度失败'
      }
    });
  }
});

/**
 * 取消传输
 */
router.post('/transfer/:transferId/cancel', async (req, res) => {
  try {
    const { transferId } = req.params;

    await ftpClientService.cancelTransfer(transferId, 'anonymous');

    logger.info('传输已取消', { transferId, userId: 'anonymous' });

    res.json({
      success: true,
      message: '传输已取消'
    });
  } catch (error) {
    logger.error('取消传输失败:', error);
    res.status(500).json({
      error: {
        code: 'CANCEL_FAILED',
        message: error instanceof Error ? error.message : '取消传输失败'
      }
    });
  }
});

/**
 * 获取连接状态
 */
router.get('/connections', async (req, res) => {
  try {
    const connections = await ftpClientService.getUserConnections('anonymous');

    res.json(connections);
  } catch (error) {
    logger.error('获取连接列表失败:', error);
    res.status(500).json({
      error: {
        code: 'LIST_CONNECTIONS_FAILED',
        message: error instanceof Error ? error.message : '获取连接列表失败'
      }
    });
  }
});

export default router;