// 认证相关路由
import { Router } from 'express';
import { ControllerFactory } from '@/utils/controller-factory';
import { userRateLimit } from '@/middleware/auth.middleware';

const router = Router();

// 应用速率限制
router.use(userRateLimit(10, 15 * 60 * 1000)); // 15分钟内最多10次请求

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: 用户登录
 *     tags: [Authentication]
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
 *                 description: 用户名
 *               password:
 *                 type: string
 *                 description: 密码
 *     responses:
 *       200:
 *         description: 登录成功
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     token:
 *                       type: string
 *                     expiresIn:
 *                       type: number
 *                     user:
 *                       $ref: '#/components/schemas/User'
 *       401:
 *         description: 认证失败
 */
router.post('/login', (req, res) => ControllerFactory.getAuthController().login(req, res));

/**
 * @swagger
 * /auth/logout:
 *   post:
 *     summary: 用户登出
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 登出成功
 */
router.post('/logout', (req, res) => ControllerFactory.getAuthController().logout(req, res));

/**
 * @swagger
 * /auth/refresh:
 *   post:
 *     summary: 刷新访问令牌
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - token
 *             properties:
 *               token:
 *                 type: string
 *                 description: 当前访问令牌
 *     responses:
 *       200:
 *         description: 令牌刷新成功
 */
router.post('/refresh', (req, res) => ControllerFactory.getAuthController().refreshToken(req, res));

/**
 * @swagger
 * /auth/verify:
 *   get:
 *     summary: 验证访问令牌
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 令牌有效
 */
router.get('/verify', (req, res) => ControllerFactory.getAuthController().verifyToken(req, res));

export default router;