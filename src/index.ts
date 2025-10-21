// 应用程序入口点
import 'module-alias/register';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { createServer } from 'http';
import config from '@/config';
import { logger } from '@/utils';
import { DatabaseManager } from '@/database/connection';
import { FTPServiceManager } from '@/ftp';
import { WebSocketService, GridManagerService } from '@/grid';
import { SocketService } from '@/services/socket.service';
import apiRoutes from './routes';

const app = express();
const httpServer = createServer(app);

// 基础中间件
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https:"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'", "ws:", "wss:"],
      fontSrc: ["'self'", "https:", "data:"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
}));
app.use(cors(config.cors));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 速率限制
const limiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  message: {
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: '请求过于频繁，请稍后再试'
    }
  }
});
app.use(limiter);

// 健康检查端点
app.get('/health', async (req, res) => {
  try {
    const dbHealth = await DatabaseManager.getInstance().healthCheck();
    const ftpStatus = FTPServiceManager.getInstance().getStatus();
    
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0',
      services: {
        database: {
          sqlite: dbHealth.sqlite ? 'connected' : 'disconnected',
          redis: dbHealth.redis ? 'connected' : 'disconnected'
        },
        ftp: {
          server: ftpStatus.ftpServer.isRunning ? 'running' : 'stopped',
          connections: ftpStatus.ftpServer.totalConnections,
          queue: ftpStatus.transferQueue.totalQueued
        }
      }
    });
  } catch (error) {
    res.status(503).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      error: 'Health check failed'
    });
  }
});

// 静态文件服务
app.use(express.static('public'));

// API路由
app.use(config.server.apiPrefix, apiRoutes);

// 404处理
app.use('*', (req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `路径 ${req.originalUrl} 不存在`
    },
    timestamp: new Date().toISOString(),
    path: req.originalUrl
  });
});

// 全局错误处理中间件
app.use((error: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('Unhandled error:', error);
  
  res.status(error.statusCode || 500).json({
    error: {
      code: error.code || 'INTERNAL_ERROR',
      message: error.message || '内部服务器错误'
    },
    timestamp: new Date().toISOString(),
    path: req.path
  });
});

// 启动服务器
const startServer = async () => {
  try {
    // 初始化数据库
    await DatabaseManager.getInstance().initializeSQLite();
    try {
      await DatabaseManager.getInstance().initializeRedis();
    } catch (error) {
      logger.warn('Redis连接失败，将使用降级模式:', error);
    }

    // 初始化FTP服务
    await FTPServiceManager.getInstance().initialize();

    // 初始化网格管理服务
    const gridManager = GridManagerService.getInstance();
    await gridManager.initialize();

    // 初始化WebSocket服务
    const webSocketService = WebSocketService.getInstance();
    webSocketService.initialize(httpServer);

    // 初始化Socket.io服务
    const database = DatabaseManager.getInstance().getSQLiteDatabase();
    const socketService = new SocketService(httpServer, database);

    // 启动HTTP服务器
    httpServer.listen(config.server.port, config.server.host, () => {
      logger.info(`FTP管理系统服务器启动成功`, {
        host: config.server.host,
        port: config.server.port,
        apiPrefix: config.server.apiPrefix,
        ftpPort: config.ftp.port
      });
    });
  } catch (error) {
    logger.error('服务器启动失败:', error);
    process.exit(1);
  }
};

// 优雅关闭处理
process.on('SIGTERM', () => {
  logger.info('收到SIGTERM信号，正在关闭服务器...');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('收到SIGINT信号，正在关闭服务器...');
  process.exit(0);
});

// 未捕获异常处理
process.on('uncaughtException', (error) => {
  logger.error('未捕获的异常:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('未处理的Promise拒绝:', { reason, promise });
  process.exit(1);
});

if (require.main === module) {
  startServer();
}

export default app;