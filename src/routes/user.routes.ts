// 用户管理路由
import { Router } from 'express';
import { ControllerFactory } from '@/utils/controller-factory';
import { PermissionMiddleware } from '@/middleware/permission.middleware';

const router = Router();

/**
 * @swagger
 * /users:
 *   get:
 *     summary: 获取用户列表
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: 页码
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *         description: 每页数量
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, inactive]
 *         description: 用户状态
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: 搜索关键词
 *     responses:
 *       200:
 *         description: 用户列表获取成功
 */
router.get('/', 
  PermissionMiddleware.checkUserManagementPermission('read'),
  (req, res) => ControllerFactory.getUserController().getUsers(req, res)
);

/**
 * @swagger
 * /users:
 *   post:
 *     summary: 创建用户
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - username
 *               - password
 *             properties:
 *               username:
 *                 type: string
 *               password:
 *                 type: string
 *               permissions:
 *                 type: array
 *                 items:
 *                   $ref: '#/components/schemas/Permission'
 *     responses:
 *       201:
 *         description: 用户创建成功
 */
router.post('/',
  PermissionMiddleware.checkUserManagementPermission('write'),
  (req, res) => ControllerFactory.getUserController().createUser(req, res)
);

/**
 * @swagger
 * /users/{userId}:
 *   get:
 *     summary: 获取用户详情
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: 用户详情获取成功
 */
router.get('/:userId',
  PermissionMiddleware.checkUserManagementPermission('read'),
  (req, res) => ControllerFactory.getUserController().getUserById(req, res)
);

/**
 * @swagger
 * /users/{userId}:
 *   put:
 *     summary: 更新用户信息
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               username:
 *                 type: string
 *               password:
 *                 type: string
 *               permissions:
 *                 type: array
 *                 items:
 *                   $ref: '#/components/schemas/Permission'
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: 用户更新成功
 */
router.put('/:userId',
  PermissionMiddleware.checkUserManagementPermission('write'),
  (req, res) => ControllerFactory.getUserController().updateUser(req, res)
);

/**
 * @swagger
 * /users/{userId}:
 *   delete:
 *     summary: 删除用户
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: 用户删除成功
 */
router.delete('/:userId',
  PermissionMiddleware.checkUserManagementPermission('delete'),
  (req, res) => ControllerFactory.getUserController().deleteUser(req, res)
);

/**
 * @swagger
 * /users/{userId}/permissions:
 *   post:
 *     summary: 分配用户权限
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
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
 *               - permissions
 *             properties:
 *               permissions:
 *                 type: array
 *                 items:
 *                   $ref: '#/components/schemas/Permission'
 *     responses:
 *       200:
 *         description: 权限分配成功
 */
router.post('/:userId/permissions',
  PermissionMiddleware.checkUserManagementPermission('manage'),
  (req, res) => ControllerFactory.getUserController().assignPermissions(req, res)
);

/**
 * @swagger
 * /users/{userId}/permissions:
 *   delete:
 *     summary: 撤销用户权限
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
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
 *               - permissions
 *             properties:
 *               permissions:
 *                 type: array
 *                 items:
 *                   $ref: '#/components/schemas/Permission'
 *     responses:
 *       200:
 *         description: 权限撤销成功
 */
router.delete('/:userId/permissions',
  PermissionMiddleware.checkUserManagementPermission('manage'),
  (req, res) => ControllerFactory.getUserController().revokePermissions(req, res)
);

export default router;