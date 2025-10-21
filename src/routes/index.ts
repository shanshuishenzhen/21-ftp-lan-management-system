// API路由统一配置
import { Router } from 'express';
import { authenticateToken } from '@/middleware/auth.middleware';
import { PermissionMiddleware } from '@/middleware/permission.middleware';

// 导入各模块路由
import authRoutes from './auth.routes';
import userRoutes from './user.routes';
import clientRoutes from './client.routes';
import fileRoutes from './file.routes';
import softwareRoutes from './software.routes';
import monitorRoutes from './monitor.routes';
import logRoutes from './log.routes';
import ftpClientRoutes from './ftp-client.routes';
import batchUserRoutes from './batch-user.routes';
// import clientManagementRoutes from './client-management.routes';
import createClassroomRoutes from './classroom.routes';
import { DatabaseManager } from '../database/connection';
import { createGridRoutes } from '@/grid';

const router = Router();

// 健康检查端点（无需认证）
router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
    services: {
      database: 'connected',
      redis: 'connected',
      ftp: 'running'
    }
  });
});

// 认证相关路由（无需预先认证）
router.use('/auth', authRoutes);

// 需要认证的路由
router.use('/users', authenticateToken, userRoutes);
router.use('/clients', clientRoutes); // 移除认证以便客户机直接报告状态
router.use('/files', authenticateToken, fileRoutes);
router.use('/software', authenticateToken, softwareRoutes);
router.use('/monitor', authenticateToken, monitorRoutes);
router.use('/logs', authenticateToken, logRoutes);
router.use('/ftp', ftpClientRoutes); // FTP客户端路由（暂时不需要认证以便测试）
router.use('/batch-users', batchUserRoutes); // 批量用户管理路由（暂时不需要认证以便测试）
// router.use('/client-management', clientManagementRoutes); // 客户机管理路由（暂时禁用）
// 多媒体教室管理路由 - 延迟初始化
router.use('/classroom', (req, res, next) => {
  try {
    const db = DatabaseManager.getInstance().getSQLiteDatabase();
    const classroomRoutes = createClassroomRoutes(db);
    // 将请求转发给classroom路由处理器
    classroomRoutes(req, res, next);
  } catch (error) {
    console.error('Classroom路由初始化失败:', error);
    res.status(500).json({
      success: false,
      error: '服务暂时不可用'
    });
  }
});
router.use('/grid', createGridRoutes()); // 网格管理路由（暂时不需要认证以便测试）

// Excel用户导入路由
import excelImportRoutes from './excel-import.routes';
router.use('/excel-import', excelImportRoutes); // Excel导入路由（暂时不需要认证以便测试）

// API信息端点
router.get('/info', authenticateToken, (req, res) => {
  res.json({
    name: 'FTP局域网文件传输管理系统',
    version: '1.0.0',
    description: '基于FTP的局域网文件传输管理和客户端控制系统',
    endpoints: {
      auth: '/api/v1/auth',
      users: '/api/v1/users',
      clients: '/api/v1/clients',
      files: '/api/v1/files',
      software: '/api/v1/software',
      monitor: '/api/v1/monitor',
      logs: '/api/v1/logs',
      ftpClient: '/api/v1/ftp',
      batchUsers: '/api/v1/batch-users',
      // clientManagement: '/api/v1/client-management',
      grid: '/api/v1/grid'
    },
    documentation: '/api-docs'
  });
});

// 404处理
router.use('*', (req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `API端点 ${req.originalUrl} 不存在`
    },
    timestamp: new Date().toISOString(),
    path: req.originalUrl
  });
});

export default router;