// 软件管理路由
import { Router } from 'express';
import { ControllerFactory } from '@/utils/controller-factory';

import { PermissionMiddleware } from '@/middleware/permission.middleware';

const router = Router();


/**
 * @swagger
 * /software/{clientId}/start:
 *   post:
 *     summary: 启动客户端软件
 *     tags: [Software]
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
 *             type: object
 *             required:
 *               - softwareName
 *             properties:
 *               softwareName:
 *                 type: string
 *               parameters:
 *                 type: array
 *                 items:
 *                   type: string
 *               workingDirectory:
 *                 type: string
 *               timeout:
 *                 type: integer
 *     responses:
 *       200:
 *         description: 软件启动命令发送成功
 */
router.post('/:clientId/start',
  PermissionMiddleware.checkSoftwarePermission('execute'),
  (req, res) => ControllerFactory.getSoftwareController().startSoftware(req, res)
);

/**
 * @swagger
 * /software/{clientId}/stop:
 *   post:
 *     summary: 停止客户端软件
 *     tags: [Software]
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
 *             type: object
 *             required:
 *               - softwareName
 *             properties:
 *               softwareName:
 *                 type: string
 *               force:
 *                 type: boolean
 *                 default: false
 *     responses:
 *       200:
 *         description: 软件停止命令发送成功
 */
router.post('/:clientId/stop',
  PermissionMiddleware.checkSoftwarePermission('execute'),
  (req, res) => ControllerFactory.getSoftwareController().stopSoftware(req, res)
);

/**
 * @swagger
 * /software/{clientId}/status:
 *   get:
 *     summary: 获取客户端软件状态
 *     tags: [Software]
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
 *         description: 软件状态获取成功
 */
router.get('/:clientId/status',
  PermissionMiddleware.checkSoftwarePermission('execute'),
  (req, res) => ControllerFactory.getSoftwareController().getSoftwareStatus(req, res)
);

/**
 * @swagger
 * /software/{clientId}/whitelist:
 *   get:
 *     summary: 获取客户端软件白名单
 *     tags: [Software]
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
 *         description: 软件白名单获取成功
 */
router.get('/:clientId/whitelist',
  PermissionMiddleware.checkSoftwarePermission('manage'),
  (req, res) => ControllerFactory.getSoftwareController().getAllowedSoftware(req, res)
);

/**
 * @swagger
 * /software/{clientId}/whitelist:
 *   put:
 *     summary: 更新客户端软件白名单
 *     tags: [Software]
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
 *             type: object
 *             required:
 *               - softwareList
 *             properties:
 *               softwareList:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: 软件白名单更新成功
 */
router.put('/:clientId/whitelist',
  PermissionMiddleware.checkSoftwarePermission('manage'),
  (req, res) => ControllerFactory.getSoftwareController().setAllowedSoftware(req, res)
);

/**
 * @swagger
 * /software/{clientId}/processes:
 *   get:
 *     summary: 获取客户端进程列表
 *     tags: [Software]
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
 *         description: 进程列表获取成功
 */
router.get('/:clientId/processes',
  PermissionMiddleware.checkSoftwarePermission('execute'),
  (req, res) => ControllerFactory.getSoftwareController().getProcesses(req, res)
);

/**
 * @swagger
 * /software/{clientId}/processes/{processId}/terminate:
 *   post:
 *     summary: 终止客户端进程
 *     tags: [Software]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: clientId
 *         required: true
 *         schema:
 *           type: string
 *       - in: path
 *         name: processId
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               force:
 *                 type: boolean
 *                 default: false
 *     responses:
 *       200:
 *         description: 进程终止命令发送成功
 */
router.post('/:clientId/processes/:processId/terminate',
  PermissionMiddleware.checkSoftwarePermission('manage'),
  (req, res) => ControllerFactory.getSoftwareController().terminateProcess(req, res)
);

/**
 * @swagger
 * /software/whitelist:
 *   get:
 *     summary: 获取全局软件白名单
 *     tags: [Software]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *         description: 软件分类
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: 搜索关键词
 *     responses:
 *       200:
 *         description: 全局软件白名单获取成功
 */
router.get('/whitelist',
  PermissionMiddleware.checkSoftwarePermission('manage'),
  (req, res) => ControllerFactory.getSoftwareController().getGlobalWhitelist(req, res)
);

/**
 * @swagger
 * /software/whitelist:
 *   post:
 *     summary: 添加软件到全局白名单
 *     tags: [Software]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - displayName
 *               - category
 *               - securityLevel
 *             properties:
 *               name:
 *                 type: string
 *               displayName:
 *                 type: string
 *               description:
 *                 type: string
 *               category:
 *                 type: string
 *               securityLevel:
 *                 type: string
 *                 enum: [low, medium, high, critical]
 *               executablePath:
 *                 type: string
 *     responses:
 *       201:
 *         description: 软件添加到白名单成功
 */
router.post('/whitelist',
  PermissionMiddleware.checkSoftwarePermission('manage'),
  (req, res) => ControllerFactory.getSoftwareController().addToWhitelist(req, res)
);

/**
 * @swagger
 * /software/execution-logs/{clientId}:
 *   get:
 *     summary: 获取客户端软件执行日志
 *     tags: [Software]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: clientId
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 50
 *         description: 返回记录数量
 *     responses:
 *       200:
 *         description: 执行日志获取成功
 */
router.get('/execution-logs/:clientId',
  PermissionMiddleware.checkSoftwarePermission('execute'),
  (req, res) => ControllerFactory.getSoftwareController().getExecutionLogs(req, res)
);

export default router;