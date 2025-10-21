// 客户端管理路由
import { Router } from 'express';
import { ControllerFactory } from '@/utils/controller-factory';

import { PermissionMiddleware } from '@/middleware/permission.middleware';

const router = Router();


/**
 * @swagger
 * /clients:
 *   get:
 *     summary: 获取客户端列表
 *     tags: [Clients]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [connected, disconnected, error]
 *         description: 连接状态
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: 搜索关键词（IP或主机名）
 *     responses:
 *       200:
 *         description: 客户端列表获取成功
 */
router.get('/',
  PermissionMiddleware.checkClientPermission('read'),
  (req, res) => ControllerFactory.getClientController().getClients(req, res)
);

/**
 * @swagger
 * /clients/{clientId}:
 *   get:
 *     summary: 获取客户端详情
 *     tags: [Clients]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: clientId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: 客户端详情获取成功
 */
router.get('/:clientId',
  PermissionMiddleware.checkClientPermission('read'),
  (req, res) => ControllerFactory.getClientController().getClientById(req, res)
);

/**
 * @swagger
 * /clients/{clientId}/disconnect:
 *   post:
 *     summary: 断开客户端连接
 *     tags: [Clients]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: clientId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: 客户端断开成功
 */
router.post('/:clientId/disconnect',
  PermissionMiddleware.checkClientPermission('manage'),
  (req, res) => ControllerFactory.getClientController().disconnectClient(req, res)
);

/**
 * @swagger
 * /clients/{clientId}/config:
 *   get:
 *     summary: 获取客户端配置
 *     tags: [Clients]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: clientId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: 客户端配置获取成功
 */
router.get('/:clientId/config',
  PermissionMiddleware.checkClientPermission('read'),
  (req, res) => ControllerFactory.getClientController().getClientConfig(req, res)
);

/**
 * @swagger
 * /clients/{clientId}/config:
 *   put:
 *     summary: 更新客户端配置
 *     tags: [Clients]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: clientId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ClientConfig'
 *     responses:
 *       200:
 *         description: 客户端配置更新成功
 */
router.put('/:clientId/config',
  PermissionMiddleware.checkClientPermission('write'),
  (req, res) => ControllerFactory.getClientController().updateClientConfig(req, res)
);

/**
 * @swagger
 * /clients/{clientId}/status:
 *   get:
 *     summary: 获取客户端状态
 *     tags: [Clients]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: clientId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: 客户端状态获取成功
 */
router.get('/:clientId/status',
  PermissionMiddleware.checkClientPermission('read'),
  (req, res) => ControllerFactory.getClientController().getClientStatus(req, res)
);

/**
 * @swagger
 * /clients/{clientId}/health:
 *   get:
 *     summary: 获取客户端健康状态
 *     tags: [Clients]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: clientId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: 客户端健康状态获取成功
 */
router.get('/:clientId/health',
  PermissionMiddleware.checkClientPermission('read'),
  (req, res) => ControllerFactory.getClientController().getClientHealth(req, res)
);

/**
 * @swagger
 * /clients/register:
 *   post:
 *     summary: 注册新客户端
 *     tags: [Clients]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - ipAddress
 *             properties:
 *               ipAddress:
 *                 type: string
 *               macAddress:
 *                 type: string
 *               hostname:
 *                 type: string
 *               userId:
 *                 type: string
 *     responses:
 *       201:
 *         description: 客户端注册成功
 */
router.post('/register',
  PermissionMiddleware.checkClientPermission('write'),
  (req, res) => ControllerFactory.getClientController().registerClient(req, res)
);

/**
 * 客户机状态报告 (无需认证)
 */
router.post('/status', async (req, res) => {
  try {
    const { client_name, ip_address, status, system_info, last_seen } = req.body;
    
    if (!client_name || !ip_address) {
      return res.status(400).json({
        error: 'client_name and ip_address are required'
      });
    }
    
    // 这里可以添加实际的状态处理逻辑
    // 暂时返回成功响应
    res.json({
      success: true,
      message: 'Status updated successfully',
      client: {
        id: client_name,
        ip: ip_address,
        status: status
      }
    });
    
  } catch (error) {
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

export default router;