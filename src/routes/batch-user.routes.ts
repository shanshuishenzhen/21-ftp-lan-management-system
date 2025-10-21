// 批量用户管理路由
import { Router } from 'express';
import multer from 'multer';
import { BatchUserService } from '@/services/batch-user-service';
import { logger } from '@/utils';

const router = Router();
const batchUserService = new BatchUserService();

// 配置multer用于文件上传
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
  fileFilter: (req, file, cb) => {
    // 只允许Excel文件
    const allowedMimes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
      'application/vnd.ms-excel', // .xls
    ];
    
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('只支持Excel文件格式 (.xlsx, .xls)'));
    }
  }
});

/**
 * 下载Excel模板
 */
router.get('/template', (req, res) => {
  try {
    const templateBuffer = batchUserService.generateTemplate();
    
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="user-import-template.xlsx"');
    res.send(templateBuffer);
    
    logger.info('Excel模板下载成功');
  } catch (error) {
    logger.error('生成Excel模板失败:', error);
    res.status(500).json({
      error: {
        code: 'TEMPLATE_GENERATION_FAILED',
        message: '生成模板失败'
      }
    });
  }
});

/**
 * 预览Excel文件内容
 */
router.post('/preview', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: {
          code: 'NO_FILE',
          message: '请选择要上传的Excel文件'
        }
      });
    }

    const excelData = batchUserService.parseExcelFile(req.file.buffer);
    
    // 验证前10行数据作为预览
    const previewData = excelData.slice(0, 10);
    const validationResults = [];
    
    for (let i = 0; i < previewData.length; i++) {
      const errors = batchUserService.validateUserData(previewData[i], i + 2);
      validationResults.push({
        row: i + 2,
        data: previewData[i],
        valid: errors.length === 0,
        errors: errors
      });
    }

    res.json({
      success: true,
      total: excelData.length,
      preview: validationResults,
      hasMore: excelData.length > 10
    });

    logger.info('Excel文件预览成功', { 
      filename: req.file.originalname,
      total: excelData.length 
    });

  } catch (error) {
    logger.error('预览Excel文件失败:', error);
    res.status(400).json({
      error: {
        code: 'PREVIEW_FAILED',
        message: error instanceof Error ? error.message : '预览失败'
      }
    });
  }
});

/**
 * 批量导入用户
 */
router.post('/import', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: {
          code: 'NO_FILE',
          message: '请选择要上传的Excel文件'
        }
      });
    }

    logger.info('开始批量导入用户', { 
      filename: req.file.originalname,
      size: req.file.size 
    });

    // 解析Excel文件
    const excelData = batchUserService.parseExcelFile(req.file.buffer);
    
    // 执行导入
    const result = await batchUserService.importUsers(excelData);

    res.json({
      success: result.success,
      message: `导入完成：成功 ${result.imported} 个，失败 ${result.failed} 个`,
      result: result
    });

    logger.info('批量导入用户完成', {
      filename: req.file.originalname,
      total: result.total,
      imported: result.imported,
      failed: result.failed
    });

  } catch (error) {
    logger.error('批量导入用户失败:', error);
    res.status(500).json({
      error: {
        code: 'IMPORT_FAILED',
        message: error instanceof Error ? error.message : '导入失败'
      }
    });
  }
});

/**
 * 获取导入统计信息
 */
router.get('/stats', async (req, res) => {
  try {
    const stats = await batchUserService.getImportStats();
    
    res.json({
      success: true,
      stats: stats
    });

  } catch (error) {
    logger.error('获取导入统计失败:', error);
    res.status(500).json({
      error: {
        code: 'STATS_FAILED',
        message: '获取统计信息失败'
      }
    });
  }
});

/**
 * 验证Excel文件格式
 */
router.post('/validate', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: {
          code: 'NO_FILE',
          message: '请选择要验证的Excel文件'
        }
      });
    }

    const excelData = batchUserService.parseExcelFile(req.file.buffer);
    
    // 验证所有数据
    const validationResults = [];
    let validCount = 0;
    let invalidCount = 0;
    
    for (let i = 0; i < excelData.length; i++) {
      const errors = batchUserService.validateUserData(excelData[i], i + 2);
      const isValid = errors.length === 0;
      
      if (isValid) {
        validCount++;
      } else {
        invalidCount++;
        validationResults.push({
          row: i + 2,
          data: excelData[i],
          errors: errors
        });
      }
    }

    res.json({
      success: true,
      total: excelData.length,
      valid: validCount,
      invalid: invalidCount,
      errors: validationResults
    });

    logger.info('Excel文件验证完成', {
      filename: req.file.originalname,
      total: excelData.length,
      valid: validCount,
      invalid: invalidCount
    });

  } catch (error) {
    logger.error('验证Excel文件失败:', error);
    res.status(400).json({
      error: {
        code: 'VALIDATION_FAILED',
        message: error instanceof Error ? error.message : '验证失败'
      }
    });
  }
});

export default router;