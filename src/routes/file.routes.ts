// 文件管理路由
import { Router } from 'express';
import { ControllerFactory } from '@/utils/controller-factory';
import multer from 'multer';

import { PermissionMiddleware } from '@/middleware/permission.middleware';

const router = Router();


// 配置文件上传
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB
    files: 10
  },
  fileFilter: (req, file, cb) => {
    // 这里可以添加文件类型过滤逻辑
    cb(null, true);
  }
});

/**
 * @swagger
 * /files/upload:
 *   post:
 *     summary: 上传文件到客户端
 *     tags: [Files]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - file
 *               - clientId
 *               - targetPath
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *               clientId:
 *                 type: string
 *                 description: 目标客户端ID
 *               targetPath:
 *                 type: string
 *                 description: 目标路径
 *               overwrite:
 *                 type: boolean
 *                 default: false
 *                 description: 是否覆盖已存在文件
 *     responses:
 *       200:
 *         description: 文件上传成功
 */
router.post('/upload',
  PermissionMiddleware.checkFilePermission('write'),
  upload.single('file'),
  (req, res) => ControllerFactory.getFileController().uploadFile(req, res)
);

/**
 * @swagger
 * /files/download/{clientId}:
 *   get:
 *     summary: 从客户端下载文件
 *     tags: [Files]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: clientId
 *         required: true
 *         schema:
 *           type: string
 *         description: 客户端ID
 *       - in: query
 *         name: filePath
 *         required: true
 *         schema:
 *           type: string
 *         description: 文件路径
 *     responses:
 *       200:
 *         description: 文件下载成功
 *         content:
 *           application/octet-stream:
 *             schema:
 *               type: string
 *               format: binary
 */
router.get('/download/:clientId',
  PermissionMiddleware.checkFilePermission('read'),
  (req, res) => ControllerFactory.getFileController().downloadFile(req, res)
);

/**
 * @swagger
 * /files/{clientId}:
 *   delete:
 *     summary: 删除客户端文件
 *     tags: [Files]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: clientId
 *         required: true
 *         schema:
 *           type: string
 *         description: 客户端ID
 *       - in: query
 *         name: filePath
 *         required: true
 *         schema:
 *           type: string
 *         description: 文件路径
 *     responses:
 *       200:
 *         description: 文件删除成功
 */
router.delete('/:clientId',
  PermissionMiddleware.checkFilePermission('delete'),
  (req, res) => ControllerFactory.getFileController().deleteFile(req, res)
);

/**
 * @swagger
 * /files/transfers:
 *   get:
 *     summary: 获取文件传输列表
 *     tags: [Files]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: clientId
 *         schema:
 *           type: string
 *         description: 客户端ID
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, in_progress, completed, failed]
 *         description: 传输状态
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
 *     responses:
 *       200:
 *         description: 传输列表获取成功
 */
router.get('/transfers',
  PermissionMiddleware.checkFilePermission('read'),
  (req, res) => ControllerFactory.getFileController().getTransfers(req, res)
);

/**
 * @swagger
 * /files/transfers/{transferId}:
 *   get:
 *     summary: 获取传输状态
 *     tags: [Files]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: transferId
 *         required: true
 *         schema:
 *           type: string
 *         description: 传输ID
 *     responses:
 *       200:
 *         description: 传输状态获取成功
 */
router.get('/transfers/:transferId',
  PermissionMiddleware.checkFilePermission('read'),
  (req, res) => ControllerFactory.getFileController().getTransferStatus(req, res)
);

/**
 * @swagger
 * /files/transfers/{transferId}/cancel:
 *   post:
 *     summary: 取消文件传输
 *     tags: [Files]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: transferId
 *         required: true
 *         schema:
 *           type: string
 *         description: 传输ID
 *     responses:
 *       200:
 *         description: 传输取消成功
 */
router.post('/transfers/:transferId/cancel',
  PermissionMiddleware.checkFilePermission('write'),
  (req, res) => ControllerFactory.getFileController().cancelTransfer(req, res)
);

/**
 * @swagger
 * /files/list/{clientId}:
 *   get:
 *     summary: 列出客户端目录内容
 *     tags: [Files]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: clientId
 *         required: true
 *         schema:
 *           type: string
 *         description: 客户端ID
 *       - in: query
 *         name: path
 *         schema:
 *           type: string
 *           default: /
 *         description: 目录路径
 *     responses:
 *       200:
 *         description: 目录内容获取成功
 */
router.get('/list/:clientId',
  PermissionMiddleware.checkFilePermission('read'),
  (req, res) => ControllerFactory.getFileController().listDirectory(req, res)
);

/**
 * @swagger
 * /files/mkdir/{clientId}:
 *   post:
 *     summary: 在客户端创建目录
 *     tags: [Files]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: clientId
 *         required: true
 *         schema:
 *           type: string
 *         description: 客户端ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - path
 *             properties:
 *               path:
 *                 type: string
 *                 description: 目录路径
 *               recursive:
 *                 type: boolean
 *                 default: false
 *                 description: 是否递归创建
 *     responses:
 *       200:
 *         description: 目录创建成功
 */
router.post('/mkdir/:clientId',
  PermissionMiddleware.checkFilePermission('write'),
  (req, res) => ControllerFactory.getFileController().createDirectory(req, res)
);

export default router;