// 权限装饰器
import { Request, Response, NextFunction } from 'express';
import { PermissionMiddleware } from '@/middleware/permission.middleware';

/**
 * 权限装饰器工厂
 */
export function RequirePermission(resource: string, action: string) {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;

    descriptor.value = async function (req: Request, res: Response, next: NextFunction) {
      try {
        // 执行权限检查
        await new Promise<void>((resolve, reject) => {
          PermissionMiddleware.checkResourcePermission(resource, action)(req, res, (error?: any) => {
            if (error) reject(error);
            else resolve();
          });
        });

        // 权限检查通过，执行原方法
        return await method.call(this, req, res, next);
      } catch (error) {
        next(error);
      }
    };

    return descriptor;
  };
}

/**
 * 管理员权限装饰器
 */
export function RequireAdmin() {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;

    descriptor.value = async function (req: Request, res: Response, next: NextFunction) {
      try {
        // 执行管理员权限检查
        await new Promise<void>((resolve, reject) => {
          PermissionMiddleware.requireAdmin()(req, res, (error?: any) => {
            if (error) reject(error);
            else resolve();
          });
        });

        // 权限检查通过，执行原方法
        return await method.call(this, req, res, next);
      } catch (error) {
        next(error);
      }
    };

    return descriptor;
  };
}

/**
 * 文件权限装饰器
 */
export function RequireFilePermission(action: 'read' | 'write' | 'delete') {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;

    descriptor.value = async function (req: Request, res: Response, next: NextFunction) {
      try {
        // 执行文件权限检查
        await new Promise<void>((resolve, reject) => {
          PermissionMiddleware.checkFilePermission(action)(req, res, (error?: any) => {
            if (error) reject(error);
            else resolve();
          });
        });

        // 权限检查通过，执行原方法
        return await method.call(this, req, res, next);
      } catch (error) {
        next(error);
      }
    };

    return descriptor;
  };
}

/**
 * 资源所有权装饰器
 */
export function RequireOwnership(resourceType: 'user' | 'client' | 'transfer') {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;

    descriptor.value = async function (req: Request, res: Response, next: NextFunction) {
      try {
        // 执行所有权检查
        await new Promise<void>((resolve, reject) => {
          PermissionMiddleware.checkOwnership(resourceType)(req, res, (error?: any) => {
            if (error) reject(error);
            else resolve();
          });
        });

        // 权限检查通过，执行原方法
        return await method.call(this, req, res, next);
      } catch (error) {
        next(error);
      }
    };

    return descriptor;
  };
}

/**
 * 组合权限装饰器
 */
export function RequireAnyPermission(...permissions: Array<{resource: string, action: string}>) {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;

    descriptor.value = async function (req: Request, res: Response, next: NextFunction) {
      try {
        if (!req.user) {
          throw new Error('用户未认证');
        }

        // 检查是否有任一权限
        const userService = new (await import('@/services/user-management.service')).UserManagementService();
        
        let hasAnyPermission = false;
        for (const perm of permissions) {
          const hasPermission = await userService.hasPermission(
            req.user.userId,
            perm.resource,
            perm.action
          );
          if (hasPermission) {
            hasAnyPermission = true;
            break;
          }
        }

        if (!hasAnyPermission) {
          throw new Error('权限不足');
        }

        // 权限检查通过，执行原方法
        return await method.call(this, req, res, next);
      } catch (error) {
        next(error);
      }
    };

    return descriptor;
  };
}

/**
 * 权限缓存装饰器
 */
export function CachePermission(ttlSeconds: number = 300) {
  const cache = new Map<string, { result: boolean; expiry: number }>();

  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;

    descriptor.value = async function (req: Request, res: Response, next: NextFunction) {
      try {
        if (!req.user) {
          throw new Error('用户未认证');
        }

        const cacheKey = `${req.user.userId}:${req.path}:${req.method}`;
        const now = Date.now();

        // 检查缓存
        const cached = cache.get(cacheKey);
        if (cached && cached.expiry > now) {
          if (cached.result) {
            return await method.call(this, req, res, next);
          } else {
            throw new Error('权限不足');
          }
        }

        // 执行权限检查
        const userService = new (await import('@/services/user-management.service')).UserManagementService();
        const hasPermission = await userService.hasPermission(
          req.user.userId,
          '*', // 这里需要根据实际情况提取资源和操作
          'read'
        );

        // 缓存结果
        cache.set(cacheKey, {
          result: hasPermission,
          expiry: now + (ttlSeconds * 1000)
        });

        if (!hasPermission) {
          throw new Error('权限不足');
        }

        // 权限检查通过，执行原方法
        return await method.call(this, req, res, next);
      } catch (error) {
        next(error);
      }
    };

    return descriptor;
  };
}