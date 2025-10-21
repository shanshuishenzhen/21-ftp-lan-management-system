// JWT认证工具类
import jwt from 'jsonwebtoken';
import config from '@/config';
import { User } from '@/types';
import { AuthenticationError } from './errors';
import logger from './logger';

export interface JWTPayload {
  id: string;
  userId: string;
  username: string;
  permissions: string[];
  iat?: number;
  exp?: number;
}

export class JWTManager {
  private static readonly SECRET = config.auth.jwtSecret;
  private static readonly EXPIRES_IN = config.auth.jwtExpiresIn;

  /**
   * 生成JWT token
   */
  static generateToken(user: User): string {
    try {
      const payload: JWTPayload = {
        id: user.id,
        userId: user.id,
        username: user.username,
        permissions: user.permissions.map(p => `${p.resource}:${p.actions.join(',')}`)
      };

      const token = jwt.sign(payload, this.SECRET, {
        expiresIn: this.EXPIRES_IN,
        issuer: 'ftp-management-system',
        audience: 'ftp-clients'
      } as jwt.SignOptions);

      logger.info('JWT token生成成功', { userId: user.id, username: user.username });
      return token;
    } catch (error) {
      logger.error('JWT token生成失败:', error);
      throw new AuthenticationError('Token生成失败');
    }
  }

  /**
   * 验证JWT token
   */
  static verifyToken(token: string): JWTPayload {
    try {
      const decoded = jwt.verify(token, this.SECRET, {
        issuer: 'ftp-management-system',
        audience: 'ftp-clients'
      }) as JWTPayload;

      return decoded;
    } catch (error) {
      logger.error('JWT token验证失败:', error);
      
      if (error instanceof jwt.TokenExpiredError) {
        throw new AuthenticationError('Token已过期');
      } else if (error instanceof jwt.JsonWebTokenError) {
        throw new AuthenticationError('Token无效');
      } else {
        throw new AuthenticationError('Token验证失败');
      }
    }
  }

  /**
   * 刷新JWT token
   */
  static refreshToken(token: string): string {
    try {
      // 验证当前token（忽略过期时间）
      const decoded = jwt.verify(token, this.SECRET, {
        ignoreExpiration: true,
        issuer: 'ftp-management-system',
        audience: 'ftp-clients'
      }) as JWTPayload;

      // 检查token是否在可刷新时间范围内（例如：过期后1小时内可刷新）
      const now = Math.floor(Date.now() / 1000);
      const expiredTime = decoded.exp || 0;
      const refreshWindow = 3600; // 1小时

      if (now - expiredTime > refreshWindow) {
        throw new AuthenticationError('Token过期时间过长，无法刷新');
      }

      // 生成新token
      const newPayload: JWTPayload = {
        id: decoded.id,
        userId: decoded.userId,
        username: decoded.username,
        permissions: decoded.permissions
      };

      const newToken = jwt.sign(newPayload, this.SECRET, {
        expiresIn: this.EXPIRES_IN,
        issuer: 'ftp-management-system',
        audience: 'ftp-clients'
      } as jwt.SignOptions);

      logger.info('JWT token刷新成功', { userId: decoded.userId });
      return newToken;
    } catch (error) {
      logger.error('JWT token刷新失败:', error);
      throw new AuthenticationError('Token刷新失败');
    }
  }

  /**
   * 解码JWT token（不验证签名）
   */
  static decodeToken(token: string): JWTPayload | null {
    try {
      const decoded = jwt.decode(token) as JWTPayload;
      return decoded;
    } catch (error) {
      logger.error('JWT token解码失败:', error);
      return null;
    }
  }

  /**
   * 检查token是否即将过期
   */
  static isTokenExpiringSoon(token: string, thresholdMinutes: number = 15): boolean {
    try {
      const decoded = this.decodeToken(token);
      if (!decoded || !decoded.exp) {
        return true;
      }

      const now = Math.floor(Date.now() / 1000);
      const threshold = thresholdMinutes * 60;
      
      return (decoded.exp - now) < threshold;
    } catch (error) {
      return true;
    }
  }

  /**
   * 获取token剩余有效时间（秒）
   */
  static getTokenRemainingTime(token: string): number {
    try {
      const decoded = this.decodeToken(token);
      if (!decoded || !decoded.exp) {
        return 0;
      }

      const now = Math.floor(Date.now() / 1000);
      return Math.max(0, decoded.exp - now);
    } catch (error) {
      return 0;
    }
  }

  /**
   * 从token中提取用户权限
   */
  static extractPermissions(token: string): Array<{resource: string, actions: string[]}> {
    try {
      const decoded = this.decodeToken(token);
      if (!decoded || !decoded.permissions) {
        return [];
      }

      return decoded.permissions.map(perm => {
        const [resource, actions] = perm.split(':');
        return {
          resource,
          actions: actions.split(',')
        };
      });
    } catch (error) {
      logger.error('提取权限信息失败:', error);
      return [];
    }
  }
}