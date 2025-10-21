// 监控相关路由
import { Router } from 'express';
import { ControllerFactory } from '@/utils/controller-factory';
import { PermissionMiddleware } from '@/middleware/permission.middleware';

const router = Router();

/**
 * @swagger
 * /monitor/system:
 *   get:
 *     summary: 获取系统监控信息
 *     tags: [Monitor]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 系统监控信息获取成功
 */
router.get('/system',
  PermissionMiddleware.checkResourcePermission('monitor', 'read'),
  (req, res) => ControllerFactory.getMonitorController().getSystemStatus(req, res)
);

/**
 * @swagger
 * /monitor/clients:
 *   get:
 *     summary: 获取客户端监控信息
 *     tags: [Monitor]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 客户端监控信息获取成功
 */
router.get('/clients',
  PermissionMiddleware.checkResourcePermission('monitor', 'read'),
  (req, res) => ControllerFactory.getMonitorController().getClientsStatus(req, res)
);

export default router;