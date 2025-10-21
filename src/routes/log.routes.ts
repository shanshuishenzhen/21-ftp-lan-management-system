// 日志相关路由
import { Router } from 'express';
import { ControllerFactory } from '@/utils/controller-factory';
import { PermissionMiddleware } from '@/middleware/permission.middleware';

const router = Router();

/**
 * @swagger
 * /logs:
 *   get:
 *     summary: 获取系统日志
 *     tags: [Logs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: level
 *         schema:
 *           type: string
 *           enum: [info, error, warning, debug]
 *         description: 日志级别
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 100
 *         description: 返回记录数量
 *     responses:
 *       200:
 *         description: 系统日志获取成功
 */
router.get('/',
  PermissionMiddleware.checkLogPermission('read'),
  (req, res) => ControllerFactory.getLogController().getLogs(req, res)
);

export default router;