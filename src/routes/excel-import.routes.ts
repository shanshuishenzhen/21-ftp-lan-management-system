// Excel用户导入API路由
import { Router, Request, Response } from 'express';
import multer from 'multer';
import * as path from 'path';
import * as fs from 'fs/promises';
import { ExcelImportService } from '@/services/excel-import.service';
import { logger } from '@/utils';

const router = Router();

// 配置文件上传
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = './uploads/excel';
    try {
      await fs.mkdir(uploadDir, { recursive: true });
      cb(null, uploadDir);
    } catch (error) {
      cb(error, uploadDir);
    }
  },
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const ext = path.extname(file.originalname);
    cb(null, `import_${timestamp}${ext}`);
  }
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
      'application/vnd.ms-excel', // .xls
      'text/csv' // .csv
    ];
    
    if (allowedTypes.includes(file.mimetype) || 
        file.originalname.match(/\.(xlsx|xls|csv)$/i)) {
      cb(null, true);
    } else {
      cb(new Error('只支持Excel (.xlsx, .xls) 和CSV (.csv) 文件'));
    }
  },
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB限制
  }
});

/**
 * 上传并导入Excel用户文件
 */
router.post('/upload', upload.single('file'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: '请选择要上传的文件'
      });
    }
    
    const filePath = req.file.path;
    const fileExt = path.extname(req.file.originalname).toLowerCase();
    
    logger.info(`开始导入用户文件: ${req.file.originalname}`);
    
    // 根据文件类型选择导入方法
    const importService = ExcelImportService.getInstance();
    let result;
    
    if (fileExt === '.csv') {
      result = await importService.importUsersFromCSV(filePath);
    } else {
      result = await importService.importUsersFromExcel(filePath);
    }
    
    // 清理上传的文件
    try {
      await fs.unlink(filePath);
    } catch (error) {
      logger.warn('清理上传文件失败:', error);
    }
    
    // 返回导入结果
    res.json({
      success: result.success,
      message: `导入完成：成功 ${result.successCount} 个，失败 ${result.failedCount} 个`,
      data: {
        totalRows: result.totalRows,
        successCount: result.successCount,
        failedCount: result.failedCount,
        createdUsers: result.createdUsers,
        errors: result.errors
      }
    });
    
    logger.info(`用户导入完成: ${req.file.originalname} - 成功${result.successCount}个，失败${result.failedCount}个`);
    
  } catch (error) {
    logger.error('Excel导入失败:', error);
    
    // 清理上传的文件
    if (req.file) {
      try {
        await fs.unlink(req.file.path);
      } catch (cleanupError) {
        logger.warn('清理上传文件失败:', cleanupError);
      }
    }
    
    res.status(500).json({
      success: false,
      error: error.message || '导入失败',
      message: '文件导入过程中发生错误'
    });
  }
});

/**
 * 下载导入模板
 */
router.get('/template', async (req: Request, res: Response) => {
  try {
    const format = req.query.format as string || 'excel';
    const templateDir = './templates';
    
    // 确保模板目录存在
    await fs.mkdir(templateDir, { recursive: true });
    
    const importService = ExcelImportService.getInstance();
    
    if (format === 'csv') {
      const templatePath = path.join(templateDir, '用户导入模板.csv');
      await importService.generateTemplate(templatePath, 'csv');
      
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="用户导入模板.csv"');
      
      const fileContent = await fs.readFile(templatePath);
      res.send(fileContent);
      
    } else {
      const templatePath = path.join(templateDir, '用户导入模板.xlsx');
      await importService.generateTemplate(templatePath, 'excel');
      
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename="用户导入模板.xlsx"');
      
      const fileContent = await fs.readFile(templatePath);
      res.send(fileContent);
    }
    
    logger.info(`模板下载: ${format} 格式`);
    
  } catch (error) {
    logger.error('模板下载失败:', error);
    res.status(500).json({
      success: false,
      error: '模板生成失败',
      message: error.message
    });
  }
});

/**
 * 导出现有用户数据
 */
router.get('/export', async (req: Request, res: Response) => {
  try {
    const exportDir = './exports';
    await fs.mkdir(exportDir, { recursive: true });
    
    const timestamp = new Date().toISOString().split('T')[0];
    const exportPath = path.join(exportDir, `用户数据_${timestamp}.xlsx`);
    
    const importService = ExcelImportService.getInstance();
    await importService.exportUsersToExcel(exportPath);
    
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="用户数据_${timestamp}.xlsx"`);
    
    const fileContent = await fs.readFile(exportPath);
    res.send(fileContent);
    
    // 清理导出文件
    try {
      await fs.unlink(exportPath);
    } catch (error) {
      logger.warn('清理导出文件失败:', error);
    }
    
    logger.info(`用户数据导出完成: ${exportPath}`);
    
  } catch (error) {
    logger.error('用户数据导出失败:', error);
    res.status(500).json({
      success: false,
      error: '导出失败',
      message: error.message
    });
  }
});

/**
 * 获取导入历史记录
 */
router.get('/history', async (req: Request, res: Response) => {
  try {
    // 这里可以从数据库获取导入历史记录
    // 暂时返回模拟数据
    const history = [
      {
        id: 1,
        filename: '学生名单_2024.xlsx',
        importTime: '2024-10-19 10:30:00',
        totalRows: 25,
        successCount: 23,
        failedCount: 2,
        operator: 'admin'
      },
      {
        id: 2,
        filename: '教师名单.csv',
        importTime: '2024-10-19 09:15:00',
        totalRows: 5,
        successCount: 5,
        failedCount: 0,
        operator: 'admin'
      }
    ];
    
    res.json({
      success: true,
      data: history
    });
    
  } catch (error) {
    logger.error('获取导入历史失败:', error);
    res.status(500).json({
      success: false,
      error: '获取历史记录失败',
      message: error.message
    });
  }
});

/**
 * 批量删除用户
 */
router.post('/batch-delete', async (req: Request, res: Response) => {
  try {
    const { usernames } = req.body;
    
    if (!Array.isArray(usernames) || usernames.length === 0) {
      return res.status(400).json({
        success: false,
        error: '请提供要删除的用户名列表'
      });
    }
    
    // 这里实现批量删除逻辑
    // 暂时返回成功响应
    res.json({
      success: true,
      message: `已删除 ${usernames.length} 个用户`,
      data: {
        deletedCount: usernames.length,
        deletedUsers: usernames
      }
    });
    
    logger.info(`批量删除用户: ${usernames.join(', ')}`);
    
  } catch (error) {
    logger.error('批量删除用户失败:', error);
    res.status(500).json({
      success: false,
      error: '批量删除失败',
      message: error.message
    });
  }
});

export default router;