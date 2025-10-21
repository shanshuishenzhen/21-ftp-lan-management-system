// 认证中间件
import { Request, Response, NextFunction } from 'express';
import { JWTManager, JWTPayload } from '@/utils/jwt';
import { AuthenticationError, AuthorizationError } from '@/utils/errors';
import { logger } from '@/utils';

// 扩展Request接口以包含用户信息
declare global {
  namespace Express {
    interface Request {
      user?: JWTPayload;
    }
  }
}

/**
 * JWT认证中间件
 */
export const authenticateToken = (req: Request, res: Response, next: NextFunction): void => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      throw new AuthenticationError('缺少访问令牌');
    }

    // 验证token
    const decoded = JWTManager.verifyToken(token);
    req.user = decoded;

    logger.debug('用户认证成功', { 
      userId: decoded.userId, 
      username: decoded.username,
      path: req.path 
    });

    next();
  } catch (error) {
    logger.error('认证失败:', error);
    
    const statusCode = error instanceof AuthenticationError ? 401 : 500;
    res.status(statusCode).json({
      error: {
        code: (error as any).code || 'AUTH_FAILED',
        message: (error as any).message || '认证失败'
      },
      timestamp: new Date().toISOString(),
      path: req.path
    });
  }
};

/**
 * 可选认证中间件（token可选）
 */
export const optionalAuth = (req: Request, res: Response, next: NextFunction): void => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (token) {
      const decoded = JWTManager.verifyToken(token);
      req.user = decoded;
    }

    next();
  } catch (error) {
    // 可选认证失败时不阻止请求，但记录日志
    logger.warn('可选认证失败:', error);
    next();
  }
};

/**
 * 权限检查中间件工厂
 */
export const requirePermission = (resource: string, action: string) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      if (!req.user) {
        throw new AuthenticationError('用户未认证');
      }

      const hasPermission = checkUserPermission(req.user, resource, action);
      
      if (!hasPermission) {
        throw new AuthorizationError(`缺少权限: ${resource}:${action}`);
      }

      logger.debug('权限检查通过', {
        userId: req.user.userId,
        resource,
        action,
        path: req.path
      });

      next();
    } catch (error) {
      logger.error('权限检查失败:', error);
      
      const statusCode = error instanceof AuthorizationError ? 403 : 401;
      res.status(statusCode).json({
        error: {
          code: (error as any).code || 'PERMISSION_DENIED',
          message: (error as any).message || '权限不足'
        },
        timestamp: new Date().toISOString(),
        path: req.path
      });
    }
  };
};

/**
 * 管理员权限检查中间件
 */
export const requireAdmin = (req: Request, res: Response, next: NextFunction): void => {
  try {
    if (!req.user) {
      throw new AuthenticationError('用户未认证');
    }

    const isAdmin = checkUserPermission(req.user, '*', '*');
    
    if (!isAdmin) {
      throw new AuthorizationError('需要管理员权限');
    }

    next();
  } catch (error) {
    logger.error('管理员权限检查失败:', error);
    
    const statusCode = error instanceof AuthorizationError ? 403 : 401;
    res.status(statusCode).json({
      error: {
        code: (error as any).code || 'ADMIN_REQUIRED',
        message: (error as any).message || '需要管理员权限'
      },
      timestamp: new Date().toISOString(),
      path: req.path
    });
  }
};

/**
 * 检查用户权限
 */
function checkUserPermission(user: JWTPayload, resource: string, action: string): boolean {
  if (!user.permissions || user.permissions.length === 0) {
    return false;
  }

  return user.permissions.some(perm => {
    const [permResource, permActions] = perm.split(':');
    const actions = permActions.split(',');

    // 检查通配符权限
    if (permResource === '*' && actions.includes('*')) {
      return true;
    }

    // 检查资源匹配
    if (permResource === resource || permResource === '*') {
      return actions.includes(action) || actions.includes('*');
    }

    return false;
  });
}

/**
 * 速率限制中间件（基于用户）
 */
export const userRateLimit = (maxRequests: number = 100, windowMs: number = 15 * 60 * 1000) => {
  const userRequests = new Map<string, { count: number; resetTime: number }>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const userId = req.user?.userId || req.ip;
    const now = Date.now();

    // 清理过期记录
    for (const [key, value] of userRequests.entries()) {
      if (now > value.resetTime) {
        userRequests.delete(key);
      }
    }

    // 检查用户请求计数
    const userRecord = userRequests.get(userId!);
    
    if (!userRecord) {
      userRequests.set(userId!, { count: 1, resetTime: now + windowMs });
      next();
      return;
    }

    if (userRecord.count >= maxRequests) {
      logger.warn('用户请求频率超限', { userId, count: userRecord.count });
      
      res.status(429).json({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: '请求过于频繁，请稍后再试'
        },
        timestamp: new Date().toISOString(),
        path: req.path,
        retryAfter: Math.ceil((userRecord.resetTime - now) / 1000)
      });
      return;
    }

    userRecord.count++;
    next();
  };
};

/**
 * 会话验证中间件
 */
export const validateSession = (req: Request, res: Response, next: NextFunction): void => {
  try {
    if (!req.user) {
      throw new AuthenticationError('用户未认证');
    }

    // 检查token是否即将过期
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];
    
    if (token && JWTManager.isTokenExpiringSoon(token)) {
      // 在响应头中添加刷新提示
      res.setHeader('X-Token-Refresh-Required', 'true');
      res.setHeader('X-Token-Remaining-Time', JWTManager.getTokenRemainingTime(token));
    }

    next();
  } catch (error) {
    logger.error('会话验证失败:', error);
    
    res.status(401).json({
      error: {
        code: 'SESSION_INVALID',
        message: '会话无效'
      },
      timestamp: new Date().toISOString(),
      path: req.path
    });
  }
};