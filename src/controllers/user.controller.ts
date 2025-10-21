// 用户管理控制器
import { Request, Response } from 'express';
import { UserManagementService } from '@/services/user-management.service';
import { ValidationError, UserNotFoundError } from '@/utils/errors';
import { logger } from '@/utils';

export class UserController {
  private userService = new UserManagementService();

  /**
   * 获取用户列表
   */
  async getUsers(req: Request, res: Response): Promise<void> {
    try {
      const { page = 1, limit = 20, status, search } = req.query;

      const filters = {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        status: status as 'active' | 'inactive' | undefined,
        search: search as string | undefined
      };

      const users = await this.userService.listUsers(filters);

      res.json({
        success: true,
        data: {
          users: users.map(user => ({
            id: user.id,
            username: user.username,
            permissions: user.permissions,
            isActive: user.isActive,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt
          })),
          pagination: {
            page: filters.page,
            limit: filters.limit,
            total: users.length
          }
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('获取用户列表失败:', error);
      
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: '获取用户列表失败'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 创建用户
   */
  async createUser(req: Request, res: Response): Promise<void> {
    try {
      const { username, password, permissions = [] } = req.body;

      const user = await this.userService.createUser({
        username,
        password,
        permissions
      });

      res.status(201).json({
        success: true,
        data: {
          user: {
            id: user.id,
            username: user.username,
            permissions: user.permissions,
            isActive: user.isActive,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt
          }
        },
        timestamp: new Date().toISOString()
      });

      logger.info('用户创建成功', { 
        userId: user.id,
        username: user.username,
        createdBy: (req as any).user?.userId 
      });

    } catch (error) {
      logger.error('创建用户失败:', error);

      if (error instanceof ValidationError) {
        res.status(400).json({
          success: false,
          error: {
            code: error.code,
            message: error.message
          },
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(500).json({
          success: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: '创建用户失败'
          },
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  /**
   * 获取用户详情
   */
  async getUserById(req: Request, res: Response): Promise<void> {
    try {
      const { userId } = req.params;

      const user = await this.userService.getUserById(userId);
      
      if (!user) {
        res.status(404).json({
          success: false,
          error: {
            code: 'USER_NOT_FOUND',
            message: '用户不存在'
          },
          timestamp: new Date().toISOString()
        });
        return;
      }

      res.json({
        success: true,
        data: {
          user: {
            id: user.id,
            username: user.username,
            permissions: user.permissions,
            isActive: user.isActive,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt
          }
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('获取用户详情失败:', error);
      
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: '获取用户详情失败'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 更新用户信息
   */
  async updateUser(req: Request, res: Response): Promise<void> {
    try {
      const { userId } = req.params;
      const updateData = req.body;

      const user = await this.userService.updateUser(userId, updateData);

      res.json({
        success: true,
        data: {
          user: {
            id: user.id,
            username: user.username,
            permissions: user.permissions,
            isActive: user.isActive,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt
          }
        },
        timestamp: new Date().toISOString()
      });

      logger.info('用户更新成功', { 
        userId: user.id,
        username: user.username,
        updatedBy: (req as any).user?.userId 
      });

    } catch (error) {
      logger.error('更新用户失败:', error);

      if (error instanceof ValidationError || error instanceof UserNotFoundError) {
        res.status(400).json({
          success: false,
          error: {
            code: error.code,
            message: error.message
          },
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(500).json({
          success: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: '更新用户失败'
          },
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  /**
   * 删除用户
   */
  async deleteUser(req: Request, res: Response): Promise<void> {
    try {
      const { userId } = req.params;

      const deleted = await this.userService.deleteUser(userId);

      if (!deleted) {
        res.status(404).json({
          success: false,
          error: {
            code: 'USER_NOT_FOUND',
            message: '用户不存在'
          },
          timestamp: new Date().toISOString()
        });
        return;
      }

      res.json({
        success: true,
        message: '用户删除成功',
        timestamp: new Date().toISOString()
      });

      logger.info('用户删除成功', { 
        userId,
        deletedBy: (req as any).user?.userId 
      });

    } catch (error) {
      logger.error('删除用户失败:', error);

      if (error instanceof ValidationError || error instanceof UserNotFoundError) {
        res.status(400).json({
          success: false,
          error: {
            code: error.code,
            message: error.message
          },
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(500).json({
          success: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: '删除用户失败'
          },
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  /**
   * 分配用户权限
   */
  async assignPermissions(req: Request, res: Response): Promise<void> {
    try {
      const { userId } = req.params;
      const { permissions } = req.body;

      const success = await this.userService.assignPermissions(userId, permissions);

      res.json({
        success,
        message: success ? '权限分配成功' : '权限分配失败',
        timestamp: new Date().toISOString()
      });

      if (success) {
        logger.info('用户权限分配成功', { 
          userId,
          permissionsCount: permissions.length,
          assignedBy: (req as any).user?.userId 
        });
      }

    } catch (error) {
      logger.error('分配用户权限失败:', error);

      if (error instanceof ValidationError || error instanceof UserNotFoundError) {
        res.status(400).json({
          success: false,
          error: {
            code: error.code,
            message: error.message
          },
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(500).json({
          success: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: '分配权限失败'
          },
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  /**
   * 撤销用户权限
   */
  async revokePermissions(req: Request, res: Response): Promise<void> {
    try {
      const { userId } = req.params;
      const { permissions } = req.body;

      const success = await this.userService.revokePermissions(userId, permissions);

      res.json({
        success,
        message: success ? '权限撤销成功' : '权限撤销失败',
        timestamp: new Date().toISOString()
      });

      if (success) {
        logger.info('用户权限撤销成功', { 
          userId,
          permissionsCount: permissions.length,
          revokedBy: (req as any).user?.userId 
        });
      }

    } catch (error) {
      logger.error('撤销用户权限失败:', error);

      if (error instanceof ValidationError || error instanceof UserNotFoundError) {
        res.status(400).json({
          success: false,
          error: {
            code: error.code,
            message: error.message
          },
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(500).json({
          success: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: '撤销权限失败'
          },
          timestamp: new Date().toISOString()
        });
      }
    }
  }
}