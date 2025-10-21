// 用户管理服务
import bcrypt from 'bcryptjs';
import { IUserManagementService } from '@/interfaces/services';
import { User, Permission, AuthToken } from '@/types';
import { UserCreateRequest, UserUpdateRequest, UserFilters } from '@/types/api';
import { RepositoryFactory } from '@/repositories';
import { JWTManager } from '@/utils/jwt';
import { Validator } from '@/utils/validation';
import { 
  AuthenticationError, 
  UserNotFoundError, 
  ValidationError,
  DatabaseError 
} from '@/utils/errors';
import { logger } from '@/utils';
import config from '@/config';

export class UserManagementService implements IUserManagementService {
  private userRepository = RepositoryFactory.getUserRepository();

  /**
   * 用户认证
   */
  async authenticate(username: string, password: string): Promise<AuthToken> {
    try {
      // 验证输入参数
      Validator.validateRequired(username, '用户名');
      Validator.validateRequired(password, '密码');

      // 查找用户
      const user = await this.userRepository.findByUsername(username);
      if (!user) {
        logger.warn('用户认证失败 - 用户不存在', { username });
        throw new AuthenticationError('用户名或密码错误');
      }

      // 检查用户是否激活
      if (!user.isActive) {
        logger.warn('用户认证失败 - 用户已禁用', { username, userId: user.id });
        throw new AuthenticationError('用户账号已被禁用');
      }

      // 验证密码
      const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
      if (!isPasswordValid) {
        logger.warn('用户认证失败 - 密码错误', { username, userId: user.id });
        throw new AuthenticationError('用户名或密码错误');
      }

      // 更新最后活动时间
      await this.userRepository.updateLastActivity(user.id);

      // 生成JWT token
      const token = JWTManager.generateToken(user);
      const expiresIn = JWTManager.getTokenRemainingTime(token);

      logger.info('用户认证成功', { 
        username: user.username, 
        userId: user.id,
        permissions: user.permissions.length 
      });

      return {
        token,
        expiresIn,
        user: {
          id: user.id,
          username: user.username,
          passwordHash: user.passwordHash,
          permissions: user.permissions,
          isActive: user.isActive,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt
        }
      };
    } catch (error) {
      if (error instanceof AuthenticationError) {
        throw error;
      }
      logger.error('用户认证过程中发生错误:', error);
      throw new DatabaseError('认证服务暂时不可用');
    }
  }

  /**
   * 创建用户
   */
  async createUser(userData: UserCreateRequest): Promise<User> {
    try {
      // 验证输入数据
      this.validateUserData(userData);

      // 检查用户名是否已存在
      const existingUser = await this.userRepository.findByUsername(userData.username);
      if (existingUser) {
        throw new ValidationError('用户名已存在');
      }

      // 加密密码
      const passwordHash = await bcrypt.hash(userData.password, config.auth.bcryptRounds);

      // 创建用户
      const user = await this.userRepository.createWithPermissions({
        username: userData.username,
        passwordHash,
        permissions: [],
        isActive: true,
        // createdAt: new Date(),
        // updatedAt: new Date()
      }, userData.permissions || []);

      logger.info('用户创建成功', { 
        username: user.username, 
        userId: user.id,
        permissions: user.permissions.length 
      });

      return user;
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      logger.error('创建用户失败:', error);
      throw new DatabaseError('创建用户失败');
    }
  }

  /**
   * 更新用户
   */
  async updateUser(userId: string, userData: UserUpdateRequest): Promise<User> {
    try {
      // 验证用户ID
      Validator.validateRequired(userId, '用户ID');

      // 查找用户
      const existingUser = await this.userRepository.findById(userId);
      if (!existingUser) {
        throw new UserNotFoundError();
      }

      // 验证更新数据
      if (userData.username) {
        Validator.isValidUsername(userData.username);
        
        // 检查用户名是否被其他用户使用
        const userWithSameName = await this.userRepository.findByUsername(userData.username);
        if (userWithSameName && userWithSameName.id !== userId) {
          throw new ValidationError('用户名已被其他用户使用');
        }
      }

      if (userData.password) {
        if (!Validator.isValidPassword(userData.password)) {
          throw new ValidationError('密码必须至少8个字符，包含字母和数字');
        }
        userData.password = await bcrypt.hash(userData.password, config.auth.bcryptRounds);
      }

      // 更新用户基本信息
      const updateData: any = {};
      if (userData.username) updateData.username = userData.username;
      if (userData.password) updateData.passwordHash = userData.password;
      if (userData.isActive !== undefined) updateData.isActive = userData.isActive;

      let updatedUser: User | null = null;
      if (Object.keys(updateData).length > 0) {
        updatedUser = await this.userRepository.update(userId, updateData);
      } else {
        updatedUser = existingUser;
      }

      if (!updatedUser) {
        throw new DatabaseError('更新用户失败');
      }

      // 更新权限
      if (userData.permissions) {
        await this.userRepository.setUserPermissions(userId, userData.permissions);
        updatedUser.permissions = userData.permissions;
      }

      logger.info('用户更新成功', { 
        username: updatedUser.username, 
        userId: updatedUser.id 
      });

      return updatedUser;
    } catch (error) {
      if (error instanceof ValidationError || error instanceof UserNotFoundError) {
        throw error;
      }
      logger.error('更新用户失败:', error);
      throw new DatabaseError('更新用户失败');
    }
  }

  /**
   * 删除用户
   */
  async deleteUser(userId: string): Promise<boolean> {
    try {
      // 验证用户ID
      Validator.validateRequired(userId, '用户ID');

      // 查找用户
      const user = await this.userRepository.findById(userId);
      if (!user) {
        throw new UserNotFoundError();
      }

      // 防止删除管理员用户
      if (user.username === 'admin') {
        throw new ValidationError('不能删除管理员用户');
      }

      // 删除用户
      const deleted = await this.userRepository.delete(userId);

      if (deleted) {
        logger.info('用户删除成功', { 
          username: user.username, 
          userId: user.id 
        });
      }

      return deleted;
    } catch (error) {
      if (error instanceof ValidationError || error instanceof UserNotFoundError) {
        throw error;
      }
      logger.error('删除用户失败:', error);
      throw new DatabaseError('删除用户失败');
    }
  }

  /**
   * 获取用户列表
   */
  async listUsers(filters: UserFilters = {}): Promise<User[]> {
    try {
      const users = await this.userRepository.findAll(filters);
      
      logger.debug('查询用户列表成功', { 
        count: users.length,
        filters 
      });

      return users;
    } catch (error) {
      logger.error('查询用户列表失败:', error);
      throw new DatabaseError('查询用户列表失败');
    }
  }

  /**
   * 根据ID获取用户
   */
  async getUserById(userId: string): Promise<User | null> {
    try {
      Validator.validateRequired(userId, '用户ID');
      
      const user = await this.userRepository.findById(userId);
      
      if (user) {
        logger.debug('查询用户成功', { userId, username: user.username });
      }

      return user;
    } catch (error) {
      logger.error('查询用户失败:', error);
      throw new DatabaseError('查询用户失败');
    }
  }

  /**
   * 分配权限
   */
  async assignPermissions(userId: string, permissions: Permission[]): Promise<boolean> {
    try {
      // 验证用户ID
      Validator.validateRequired(userId, '用户ID');
      Validator.validateArray(permissions, '权限列表');

      // 查找用户
      const user = await this.userRepository.findById(userId);
      if (!user) {
        throw new UserNotFoundError();
      }

      // 验证权限格式
      this.validatePermissions(permissions);

      // 合并现有权限和新权限
      const existingPermissions = user.permissions;
      const mergedPermissions = this.mergePermissions(existingPermissions, permissions);

      // 设置权限
      await this.userRepository.setUserPermissions(userId, mergedPermissions);

      logger.info('用户权限分配成功', { 
        userId, 
        username: user.username,
        newPermissions: permissions.length,
        totalPermissions: mergedPermissions.length
      });

      return true;
    } catch (error) {
      if (error instanceof ValidationError || error instanceof UserNotFoundError) {
        throw error;
      }
      logger.error('分配权限失败:', error);
      throw new DatabaseError('分配权限失败');
    }
  }

  /**
   * 撤销权限
   */
  async revokePermissions(userId: string, permissions: Permission[]): Promise<boolean> {
    try {
      // 验证用户ID
      Validator.validateRequired(userId, '用户ID');
      Validator.validateArray(permissions, '权限列表');

      // 查找用户
      const user = await this.userRepository.findById(userId);
      if (!user) {
        throw new UserNotFoundError();
      }

      // 从现有权限中移除指定权限
      const remainingPermissions = this.removePermissions(user.permissions, permissions);

      // 设置权限
      await this.userRepository.setUserPermissions(userId, remainingPermissions);

      logger.info('用户权限撤销成功', { 
        userId, 
        username: user.username,
        revokedPermissions: permissions.length,
        remainingPermissions: remainingPermissions.length
      });

      return true;
    } catch (error) {
      if (error instanceof ValidationError || error instanceof UserNotFoundError) {
        throw error;
      }
      logger.error('撤销权限失败:', error);
      throw new DatabaseError('撤销权限失败');
    }
  }

  /**
   * 检查用户权限
   */
  async hasPermission(userId: string, resource: string, action: string): Promise<boolean> {
    try {
      Validator.validateRequired(userId, '用户ID');
      Validator.validateRequired(resource, '资源');
      Validator.validateRequired(action, '操作');

      const hasPermission = await this.userRepository.hasPermission(userId, resource, action);

      logger.debug('权限检查', { 
        userId, 
        resource, 
        action, 
        hasPermission 
      });

      return hasPermission;
    } catch (error) {
      logger.error('权限检查失败:', error);
      return false;
    }
  }

  /**
   * 验证用户数据
   */
  private validateUserData(userData: UserCreateRequest): void {
    Validator.validateRequired(userData.username, '用户名');
    Validator.validateRequired(userData.password, '密码');

    if (!Validator.isValidUsername(userData.username)) {
      throw new ValidationError('用户名格式无效：3-20个字符，只能包含字母、数字、下划线');
    }

    if (!Validator.isValidPassword(userData.password)) {
      throw new ValidationError('密码格式无效：至少8个字符，包含字母和数字');
    }

    if (userData.permissions) {
      this.validatePermissions(userData.permissions);
    }
  }

  /**
   * 验证权限格式
   */
  private validatePermissions(permissions: Permission[]): void {
    const validResources = ['*', 'files', 'software', 'clients', 'users', 'logs'];
    const validActions = ['*', 'read', 'write', 'delete', 'execute', 'manage'];

    permissions.forEach((permission, index) => {
      if (!validResources.includes(permission.resource)) {
        throw new ValidationError(`权限${index + 1}的资源类型无效: ${permission.resource}`);
      }

      permission.actions.forEach(action => {
        if (!validActions.includes(action)) {
          throw new ValidationError(`权限${index + 1}的操作类型无效: ${action}`);
        }
      });
    });
  }

  /**
   * 合并权限
   */
  private mergePermissions(existing: Permission[], newPermissions: Permission[]): Permission[] {
    const merged = [...existing];

    newPermissions.forEach(newPerm => {
      const existingIndex = merged.findIndex(p => p.resource === newPerm.resource);
      
      if (existingIndex >= 0) {
        // 合并操作权限
        const existingActions = new Set(merged[existingIndex].actions);
        newPerm.actions.forEach(action => existingActions.add(action));
        merged[existingIndex].actions = Array.from(existingActions);
        
        // 合并约束
        if (newPerm.constraints) {
          merged[existingIndex].constraints = {
            ...merged[existingIndex].constraints,
            ...newPerm.constraints
          };
        }
      } else {
        merged.push(newPerm);
      }
    });

    return merged;
  }

  /**
   * 移除权限
   */
  private removePermissions(existing: Permission[], toRemove: Permission[]): Permission[] {
    return existing.filter(existingPerm => {
      return !toRemove.some(removePerm => 
        removePerm.resource === existingPerm.resource &&
        removePerm.actions.every(action => existingPerm.actions.includes(action))
      );
    });
  }
}