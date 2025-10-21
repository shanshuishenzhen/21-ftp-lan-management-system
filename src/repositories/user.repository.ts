// 用户数据访问仓储
import { BaseRepository } from './base.repository';
import { User, Permission } from '@/types';
import { UserFilters } from '@/types/api';
import { logger } from '@/utils';

interface UserRow {
  id: string;
  username: string;
  password_hash: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

interface PermissionRow {
  id: string;
  user_id: string;
  resource: string;
  actions: string;
  constraints: string | null;
  created_at: string;
}

export class UserRepository extends BaseRepository<User> {
  constructor() {
    super('users');
  }

  mapRowToEntity(row: UserRow): User {
    return {
      id: row.id,
      username: row.username,
      passwordHash: row.password_hash,
      permissions: [], // 将在查询时单独加载
      isActive: Boolean(row.is_active),
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at)
    };
  }

  mapEntityToRow(entity: Partial<User>): Partial<UserRow> {
    const row: any = {};
    
    if (entity.id) row.id = entity.id;
    if (entity.username) row.username = entity.username;
    if (entity.passwordHash) row.password_hash = entity.passwordHash;
    if (entity.isActive !== undefined) row.is_active = entity.isActive ? 1 : 0;
    
    return row;
  }

  // 重写findById以包含权限信息
  async findById(id: string): Promise<User | null> {
    try {
      const user = await super.findById(id);
      if (!user) return null;

      user.permissions = await this.getUserPermissions(id);
      return user;
    } catch (error) {
      logger.error('查询用户失败:', error);
      throw error;
    }
  }

  // 重写findAll以包含权限信息
  async findAll(filters: UserFilters = {}): Promise<User[]> {
    try {
      const { page = 1, limit = 50, status, search } = filters;
      const offset = (page - 1) * limit;

      let whereConditions: string[] = [];
      let params: any[] = [];

      if (status) {
        whereConditions.push('is_active = ?');
        params.push(status === 'active' ? 1 : 0);
      }

      if (search) {
        whereConditions.push('username LIKE ?');
        params.push(`%${search}%`);
      }

      const whereClause = whereConditions.length > 0 
        ? ` WHERE ${whereConditions.join(' AND ')}`
        : '';

      const query = `
        SELECT * FROM ${this.tableName}
        ${whereClause}
        ORDER BY created_at DESC
        LIMIT ? OFFSET ?
      `;

      const rows = await this.db.all(query, [...params, limit, offset]);
      const users = rows.map((row: any) => this.mapRowToEntity(row));

      // 为每个用户加载权限
      for (const user of users) {
        user.permissions = await this.getUserPermissions(user.id);
      }

      return users;
    } catch (error) {
      logger.error('查询用户列表失败:', error);
      throw error;
    }
  }

  // 根据用户名查找用户
  async findByUsername(username: string): Promise<User | null> {
    try {
      const row = await this.db.get(
        'SELECT * FROM users WHERE username = ?',
        [username]
      );

      if (!row) return null;

      const user = this.mapRowToEntity(row);
      user.permissions = await this.getUserPermissions(user.id);
      return user;
    } catch (error) {
      logger.error('根据用户名查询用户失败:', error);
      throw error;
    }
  }

  // 创建用户（包含权限）
  async createWithPermissions(userData: Omit<User, 'id' | 'createdAt' | 'updatedAt'>, permissions: Permission[] = []): Promise<User> {
    return await this.executeTransaction(async (db) => {
      // 创建用户
      const user = await this.create(userData);

      // 添加权限
      if (permissions.length > 0) {
        await this.setUserPermissions(user.id, permissions);
        user.permissions = permissions;
      }

      return user;
    });
  }

  // 获取用户权限
  async getUserPermissions(userId: string): Promise<Permission[]> {
    try {
      const rows = await this.db.all(
        'SELECT * FROM permissions WHERE user_id = ?',
        [userId]
      );

      return rows.map((row: PermissionRow) => ({
        resource: row.resource,
        actions: JSON.parse(row.actions),
        constraints: row.constraints ? JSON.parse(row.constraints) : undefined
      }));
    } catch (error) {
      logger.error('查询用户权限失败:', error);
      throw error;
    }
  }

  // 设置用户权限
  async setUserPermissions(userId: string, permissions: Permission[]): Promise<void> {
    return await this.executeTransaction(async (db) => {
      // 删除现有权限
      await db.run('DELETE FROM permissions WHERE user_id = ?', [userId]);

      // 添加新权限
      for (const permission of permissions) {
        const permissionId = this.generateId();
        await db.run(
          'INSERT INTO permissions (id, user_id, resource, actions, constraints) VALUES (?, ?, ?, ?, ?)',
          [
            permissionId,
            userId,
            permission.resource,
            JSON.stringify(permission.actions),
            permission.constraints ? JSON.stringify(permission.constraints) : null
          ]
        );
      }
    });
  }

  // 检查用户是否有特定权限
  async hasPermission(userId: string, resource: string, action: string): Promise<boolean> {
    try {
      const permissions = await this.getUserPermissions(userId);
      
      return permissions.some(permission => {
        // 检查通配符权限
        if (permission.resource === '*' && permission.actions.includes('*')) {
          return true;
        }
        
        // 检查资源匹配
        if (permission.resource === resource || permission.resource === '*') {
          return permission.actions.includes(action) || permission.actions.includes('*');
        }
        
        return false;
      });
    } catch (error) {
      logger.error('检查用户权限失败:', error);
      throw error;
    }
  }

  // 更新用户最后活动时间
  async updateLastActivity(userId: string): Promise<void> {
    try {
      await this.db.run(
        'UPDATE users SET updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [userId]
      );
    } catch (error) {
      logger.error('更新用户活动时间失败:', error);
      throw error;
    }
  }

  private generateId(): string {
    return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
  }
}