// 认证控制器
import { Request, Response } from 'express';
import { UserManagementService } from '@/services/user-management.service';
import { JWTManager } from '@/utils/jwt';
import { AuthenticationError, ValidationError } from '@/utils/errors';
import { logger } from '@/utils';

export class AuthController {
  private userService = new UserManagementService();

  /**
   * 用户登录
   */
  async login(req: Request, res: Response): Promise<void> {
    try {
      const { username, password } = req.body;

      if (!username || !password) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: '用户名和密码不能为空'
          },
          timestamp: new Date().toISOString()
        });
        return;
      }

      const authResult = await this.userService.authenticate(username, password);

      res.json({
        success: true,
        data: {
          token: authResult.token,
          expiresIn: authResult.expiresIn,
          user: {
            id: authResult.user.id,
            username: authResult.user.username,
            permissions: authResult.user.permissions,
            isActive: authResult.user.isActive
          }
        },
        timestamp: new Date().toISOString()
      });

      logger.info('用户登录成功', { 
        username, 
        userId: authResult.user.id,
        ip: req.ip 
      });

    } catch (error) {
      logger.error('用户登录失败:', error);

      if (error instanceof AuthenticationError) {
        res.status(401).json({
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
            message: '登录服务暂时不可用'
          },
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  /**
   * 用户登出
   */
  async logout(req: Request, res: Response): Promise<void> {
    try {
      // 这里可以实现token黑名单机制
      // 暂时只返回成功响应

      res.json({
        success: true,
        message: '登出成功',
        timestamp: new Date().toISOString()
      });

      if ((req as any).user) {
        logger.info('用户登出成功', { 
          userId: (req as any).user.userId,
          username: (req as any).user.username,
          ip: req.ip 
        });
      }

    } catch (error) {
      logger.error('用户登出失败:', error);
      
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: '登出失败'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 刷新访问令牌
   */
  async refreshToken(req: Request, res: Response): Promise<void> {
    try {
      const { token } = req.body;

      if (!token) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: '令牌不能为空'
          },
          timestamp: new Date().toISOString()
        });
        return;
      }

      const newToken = JWTManager.refreshToken(token);
      const remainingTime = JWTManager.getTokenRemainingTime(newToken);

      res.json({
        success: true,
        data: {
          token: newToken,
          expiresIn: remainingTime
        },
        timestamp: new Date().toISOString()
      });

      logger.info('令牌刷新成功', { ip: req.ip });

    } catch (error) {
      logger.error('令牌刷新失败:', error);

      if (error instanceof AuthenticationError) {
        res.status(401).json({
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
            message: '令牌刷新失败'
          },
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  /**
   * 验证访问令牌
   */
  async verifyToken(req: Request, res: Response): Promise<void> {
    try {
      // 如果能到达这里，说明token已经通过中间件验证
      const user = (req as any).user;
      
      if (!user) {
        res.status(401).json({
          success: false,
          error: {
            code: 'INVALID_TOKEN',
            message: '令牌无效'
          },
          timestamp: new Date().toISOString()
        });
        return;
      }

      res.json({
        success: true,
        data: {
          valid: true,
          user: {
            id: user.userId,
            username: user.username,
            permissions: user.permissions
          }
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('令牌验证失败:', error);
      
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: '令牌验证失败'
        },
        timestamp: new Date().toISOString()
      });
    }
  }
}