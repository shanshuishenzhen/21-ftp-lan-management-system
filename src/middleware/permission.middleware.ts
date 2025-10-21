// 权限控制中间件
import { Request, Response, NextFunction } from 'express';
import { AuthorizationError, AuthenticationError } from '@/utils/errors';
import { logger } from '@/utils';

/**
 * 基于角色的访问控制(RBAC)中间件
 */
export class PermissionMiddleware {
  private static getUserService() {
    if (!(global as any).userManagementService) {
      const { UserManagementService } = require('@/services/user-management.service');
      (global as any).userManagementService = new UserManagementService();
    }
    return (global as any).userManagementService;
  }

  /**
   * 检查资源权限
   */
  static checkResourcePermission(resource: string, action: string) {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        if (!req.user) {
          throw new AuthenticationError('用户未认证');
        }

        const hasPermission = await this.getUserService().hasPermission(
          req.user.userId,
          resource,
          action
        );

        if (!hasPermission) {
          logger.warn('权限检查失败', {
            userId: req.user.userId,
            username: req.user.username,
            resource,
            action,
            path: req.path,
            method: req.method
          });

          throw new AuthorizationError(`缺少${resource}资源的${action}权限`);
        }

        logger.debug('权限检查通过', {
          userId: req.user.userId,
          resource,
          action
        });

        next();
      } catch (error) {
        this.handlePermissionError(error, req, res);
      }
    };
  }

  /**
   * 检查文件操作权限
   */
  static checkFilePermission(action: 'read' | 'write' | 'delete') {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        if (!req.user) {
          throw new AuthenticationError('用户未认证');
        }

        // 检查基本文件权限
        const hasBasicPermission = await this.getUserService().hasPermission(
          req.user.userId,
          'files',
          action
        );

        if (!hasBasicPermission) {
          throw new AuthorizationError(`缺少文件${action}权限`);
        }

        // 检查路径权限
        const filePath = req.params.filePath || req.body.filePath;
        if (filePath) {
          const hasPathPermission = await this.checkPathPermission(req.user.userId, filePath);
          if (!hasPathPermission) {
            throw new AuthorizationError('文件路径不在允许范围内');
          }
        }

        next();
      } catch (error) {
        this.handlePermissionError(error, req, res);
      }
    };
  }

  /**
   * 检查客户端操作权限
   */
  static checkClientPermission(action: 'read' | 'write' | 'manage') {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        if (!req.user) {
          throw new AuthenticationError('用户未认证');
        }

        const hasPermission = await this.getUserService().hasPermission(
          req.user.userId,
          'clients',
          action
        );

        if (!hasPermission) {
          throw new AuthorizationError(`缺少客户端${action}权限`);
        }

        // 检查客户端访问权限
        const clientId = req.params.clientId;
        if (clientId) {
          const hasClientAccess = await this.checkClientAccess(req.user.userId, clientId);
          if (!hasClientAccess) {
            throw new AuthorizationError('无权访问该客户端');
          }
        }

        next();
      } catch (error) {
        this.handlePermissionError(error, req, res);
      }
    };
  }

  /**
   * 检查软件控制权限
   */
  static checkSoftwarePermission(action: 'execute' | 'manage') {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        if (!req.user) {
          throw new AuthenticationError('用户未认证');
        }

        const hasPermission = await this.getUserService().hasPermission(
          req.user.userId,
          'software',
          action
        );

        if (!hasPermission) {
          throw new AuthorizationError(`缺少软件${action}权限`);
        }

        next();
      } catch (error) {
        this.handlePermissionError(error, req, res);
      }
    };
  }

  /**
   * 检查用户管理权限
   */
  static checkUserManagementPermission(action: 'read' | 'write' | 'delete' | 'manage') {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        if (!req.user) {
          throw new AuthenticationError('用户未认证');
        }

        const hasPermission = await this.getUserService().hasPermission(
          req.user.userId,
          'users',
          action
        );

        if (!hasPermission) {
          throw new AuthorizationError(`缺少用户管理${action}权限`);
        }

        // 防止用户删除自己
        if (action === 'delete' && req.params.userId === req.user.userId) {
          throw new AuthorizationError('不能删除自己的账户');
        }

        next();
      } catch (error) {
        this.handlePermissionError(error, req, res);
      }
    };
  }

  /**
   * 检查日志访问权限
   */
  static checkLogPermission(action: 'read' | 'manage') {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        if (!req.user) {
          throw new AuthenticationError('用户未认证');
        }

        const hasPermission = await this.getUserService().hasPermission(
          req.user.userId,
          'logs',
          action
        );

        if (!hasPermission) {
          throw new AuthorizationError(`缺少日志${action}权限`);
        }

        next();
      } catch (error) {
        this.handlePermissionError(error, req, res);
      }
    };
  }

  /**
   * 要求管理员权限
   */
  static requireAdmin() {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        if (!req.user) {
          throw new AuthenticationError('用户未认证');
        }

        const isAdmin = await this.getUserService().hasPermission(
          req.user.userId,
          '*',
          '*'
        );

        if (!isAdmin) {
          throw new AuthorizationError('需要管理员权限');
        }

        next();
      } catch (error) {
        this.handlePermissionError(error, req, res);
      }
    };
  }

  /**
   * 检查资源所有权
   */
  static checkOwnership(resourceType: 'user' | 'client' | 'transfer') {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        if (!req.user) {
          throw new AuthenticationError('用户未认证');
        }

        // 管理员可以访问所有资源
        const isAdmin = await this.getUserService().hasPermission(req.user.userId, '*', '*');
        if (isAdmin) {
          next();
          return;
        }

        // 检查资源所有权
        const hasOwnership = await this.checkResourceOwnership(
          req.user.userId,
          resourceType,
          req.params
        );

        if (!hasOwnership) {
          throw new AuthorizationError('只能访问自己的资源');
        }

        next();
      } catch (error) {
        this.handlePermissionError(error, req, res);
      }
    };
  }

  /**
   * 动态权限检查
   */
  static dynamicPermissionCheck() {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        if (!req.user) {
          throw new AuthenticationError('用户未认证');
        }

        // 从请求中提取资源和动作
        const { resource, action } = this.extractPermissionFromRequest(req);
        
        const hasPermission = await this.getUserService().hasPermission(
          req.user.userId,
          resource,
          action
        );

        if (!hasPermission) {
          throw new AuthorizationError(`缺少${resource}资源的${action}权限`);
        }

        next();
      } catch (error) {
        this.handlePermissionError(error, req, res);
      }
    };
  }

  // 私有辅助方法
  private static async checkPathPermission(userId: string, filePath: string): Promise<boolean> {
    try {
      const user = await this.getUserService().getUserById(userId);
      if (!user) return false;

      // 获取用户的路径约束
      const pathConstraints = user.permissions
        .filter((p: any) => p.resource === 'files')
        .flatMap((p: any) => p.constraints?.paths || []);

      if (pathConstraints.length === 0) {
        return true; // 没有路径限制
      }

      // 检查文件路径是否在允许的路径内
      return pathConstraints.some((allowedPath: string) => 
        filePath.startsWith(allowedPath)
      );
    } catch (error) {
      logger.error('检查路径权限失败:', error);
      return false;
    }
  }

  private static async checkClientAccess(userId: string, clientId: string): Promise<boolean> {
    try {
      const user = await this.getUserService().getUserById(userId);
      if (!user) return false;

      // 获取用户的客户端约束
      const clientConstraints = user.permissions
        .filter((p: any) => p.resource === 'clients')
        .flatMap((p: any) => p.constraints?.clients || []);

      if (clientConstraints.length === 0) {
        return true; // 没有客户端限制
      }

      return clientConstraints.includes(clientId);
    } catch (error) {
      logger.error('检查客户端访问权限失败:', error);
      return false;
    }
  }

  private static async checkResourceOwnership(
    userId: string,
    resourceType: string,
    params: any
  ): Promise<boolean> {
    try {
      switch (resourceType) {
        case 'user':
          return params.userId === userId;
        case 'client':
          // 这里可以添加更复杂的客户端所有权检查逻辑
          return true;
        case 'transfer':
          // 这里可以添加传输记录所有权检查逻辑
          return true;
        default:
          return false;
      }
    } catch (error) {
      logger.error('检查资源所有权失败:', error);
      return false;
    }
  }

  private static extractPermissionFromRequest(req: Request): { resource: string; action: string } {
    const method = req.method.toLowerCase();
    const path = req.path;

    // 根据HTTP方法映射动作
    const actionMap: Record<string, string> = {
      get: 'read',
      post: 'write',
      put: 'write',
      patch: 'write',
      delete: 'delete'
    };

    // 从路径提取资源
    const pathSegments = path.split('/').filter(Boolean);
    const resource = pathSegments[1] || 'unknown'; // 假设资源在第二个路径段

    return {
      resource,
      action: actionMap[method] || 'read'
    };
  }

  private static handlePermissionError(error: any, req: Request, res: Response): void {
    logger.error('权限检查失败', {
      error: error.message,
      userId: req.user?.userId,
      path: req.path,
      method: req.method
    });

    const statusCode = error instanceof AuthorizationError ? 403 : 401;
    res.status(statusCode).json({
      success: false,
      error: {
        code: error.code || (error instanceof AuthorizationError ? 'PERMISSION_DENIED' : 'AUTH_FAILED'),
        message: error.message || '权限验证失败'
      },
      timestamp: new Date().toISOString()
    });
  }
}