// 用户仓储类
import { BaseRepository } from './base-repository';
import { User, UserCreateRequest, UserUpdateRequest, UserFilters, Permission, PaginatedResult } from '@/types/database';
import * as bcrypt from 'bcryptjs';
import config from '@/config';

export class UserRepository extends BaseRepository {
  
  /**
   * 根据ID查找用户
   */
  async findById(id: string): Promise<User | null> {
    const sql = `
      SELECT id, username, password_hash as passwordHash, email, full_name as fullName,
             id_card as idCard, role, is_active as isActive, created_at as createdAt, 
             updated_at as updatedAt, last_login as lastLogin
      FROM users 
      WHERE id = ?
    `;
    
    const row = await this.queryOne(sql, [id]);
    return row ? this.transformRow<User>(row) : null;
  }

  /**
   * 根据用户名查找用户
   */
  async findByUsername(username: string): Promise<User | null> {
    const sql = `
      SELECT id, username, password_hash as passwordHash, email, full_name as fullName,
             id_card as idCard, role, is_active as isActive, created_at as createdAt, 
             updated_at as updatedAt, last_login as lastLogin
      FROM users 
      WHERE username = ?
    `;
    
    const row = await this.queryOne(sql, [username]);
    return row ? this.transformRow<User>(row) : null;
  }

  /**
   * 创建用户
   */
  async create(userData: UserCreateRequest): Promise<User> {
    this.validateRequired(userData, ['username', 'password']);

    // 检查用户名是否已存在
    const existingUser = await this.findByUsername(userData.username);
    if (existingUser) {
      throw new Error('用户名已存在');
    }

    const userId = this.generateId();
    const passwordHash = await bcrypt.hash(userData.password, config.auth.bcryptRounds);

    const insertData = this.prepareInsertData({
      id: userId,
      username: userData.username,
      password_hash: passwordHash,
      email: userData.email,
      full_name: userData.fullName,
      id_card: userData.idCard,
      role: userData.role || 'user',
      is_active: 1,
      created_at: new Date(),
      updated_at: new Date()
    });

    const sql = `
      INSERT INTO users (id, username, password_hash, email, full_name, id_card, role, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const result = await this.execute(sql, [
      insertData.id,
      insertData.username,
      insertData.password_hash,
      insertData.email,
      insertData.full_name,
      insertData.id_card,
      insertData.role,
      insertData.is_active,
      insertData.created_at,
      insertData.updated_at
    ]);

    if (!result.success) {
      throw new Error(`创建用户失败: ${result.error}`);
    }

    // 如果提供了权限，创建权限记录
    if (userData.permissions && userData.permissions.length > 0) {
      await this.createUserPermissions(userId, userData.permissions);
    }

    const user = await this.findById(userId);
    if (!user) {
      throw new Error('创建用户后查询失败');
    }

    return user;
  }

  /**
   * 更新用户
   */
  async update(id: string, userData: UserUpdateRequest): Promise<User> {
    const existingUser = await this.findById(id);
    if (!existingUser) {
      throw new Error('用户不存在');
    }

    const updateData = this.prepareInsertData({
      email: userData.email,
      full_name: userData.fullName,
      id_card: userData.idCard,
      role: userData.role,
      is_active: userData.isActive !== undefined ? (userData.isActive ? 1 : 0) : undefined,
      updated_at: new Date()
    });

    // 构建动态更新SQL
    const updateFields: string[] = [];
    const params: any[] = [];

    Object.entries(updateData).forEach(([key, value]) => {
      if (value !== undefined) {
        updateFields.push(`${key} = ?`);
        params.push(value);
      }
    });

    if (updateFields.length === 0) {
      return existingUser;
    }

    params.push(id);
    const sql = `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`;

    const result = await this.execute(sql, params);
    if (!result.success) {
      throw new Error(`更新用户失败: ${result.error}`);
    }

    // 如果提供了权限，更新权限
    if (userData.permissions) {
      await this.updateUserPermissions(id, userData.permissions);
    }

    const updatedUser = await this.findById(id);
    if (!updatedUser) {
      throw new Error('更新用户后查询失败');
    }

    return updatedUser;
  }

  /**
   * 删除用户
   */
  async delete(id: string): Promise<boolean> {
    const existingUser = await this.findById(id);
    if (!existingUser) {
      throw new Error('用户不存在');
    }

    const sql = 'DELETE FROM users WHERE id = ?';
    const result = await this.execute(sql, [id]);

    return result.success && (result.affectedRows || 0) > 0;
  }

  /**
   * 分页查询用户
   */
  async findMany(filters: UserFilters = {}): Promise<PaginatedResult<User>> {
    const { page = 1, limit = 10, ...whereFilters } = filters;
    
    const { where, params } = this.buildWhereClause(whereFilters);
    
    const sql = `
      SELECT id, username, password_hash as passwordHash, email, full_name as fullName,
             id_card as idCard, role, is_active as isActive, created_at as createdAt, 
             updated_at as updatedAt, last_login as lastLogin
      FROM users 
      ${where}
      ORDER BY created_at DESC
    `;

    const countSql = `SELECT COUNT(*) as count FROM users ${where}`;

    const result = await this.queryPaginated<User>(sql, countSql, params, page, limit);
    
    return {
      ...result,
      data: result.data.map(row => this.transformRow<User>(row))
    };
  }

  /**
   * 验证用户密码
   */
  async validatePassword(username: string, password: string): Promise<User | null> {
    const user = await this.findByUsername(username);
    if (!user || !user.isActive) {
      return null;
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      return null;
    }

    // 更新最后登录时间
    await this.updateLastLogin(user.id);

    return user;
  }

  /**
   * 更新最后登录时间
   */
  async updateLastLogin(id: string): Promise<void> {
    const sql = 'UPDATE users SET last_login = ? WHERE id = ?';
    await this.execute(sql, [new Date().toISOString(), id]);
  }

  /**
   * 修改密码
   */
  async changePassword(id: string, newPassword: string): Promise<boolean> {
    const passwordHash = await bcrypt.hash(newPassword, config.auth.bcryptRounds);
    const sql = 'UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?';
    
    const result = await this.execute(sql, [passwordHash, new Date().toISOString(), id]);
    return result.success && (result.affectedRows || 0) > 0;
  }

  /**
   * 获取用户权限
   */
  async getUserPermissions(userId: string): Promise<Permission[]> {
    const sql = `
      SELECT id, user_id as userId, resource, actions, constraints, created_at as createdAt
      FROM permissions 
      WHERE user_id = ?
      ORDER BY created_at ASC
    `;

    const rows = await this.queryMany(sql, [userId]);
    return rows.map(row => this.transformRow<Permission>(row));
  }

  /**
   * 创建用户权限
   */
  async createUserPermissions(userId: string, permissions: Omit<Permission, 'id' | 'userId' | 'createdAt'>[]): Promise<void> {
    const sql = `
      INSERT INTO permissions (id, user_id, resource, actions, constraints, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `;

    for (const permission of permissions) {
      const permissionData = this.prepareInsertData({
        id: this.generateId(),
        user_id: userId,
        resource: permission.resource,
        actions: permission.actions,
        constraints: permission.constraints,
        created_at: new Date()
      });

      await this.execute(sql, [
        permissionData.id,
        permissionData.user_id,
        permissionData.resource,
        permissionData.actions,
        permissionData.constraints,
        permissionData.created_at
      ]);
    }
  }

  /**
   * 更新用户权限
   */
  async updateUserPermissions(userId: string, permissions: Omit<Permission, 'id' | 'userId' | 'createdAt'>[]): Promise<void> {
    await this.transaction(async () => {
      // 删除现有权限
      await this.execute('DELETE FROM permissions WHERE user_id = ?', [userId]);
      
      // 创建新权限
      if (permissions.length > 0) {
        await this.createUserPermissions(userId, permissions);
      }
    });
  }

  /**
   * 检查用户是否有特定权限
   */
  async hasPermission(userId: string, resource: string, action: string): Promise<boolean> {
    const sql = `
      SELECT COUNT(*) as count
      FROM permissions 
      WHERE user_id = ? 
        AND (resource = ? OR resource = '*')
        AND (actions LIKE '%"' || ? || '"%' OR actions LIKE '%"*"%')
    `;

    const result = await this.queryOne<{count: number}>(sql, [userId, resource, action]);
    return (result?.count || 0) > 0;
  }

  /**
   * 获取活跃用户数量
   */
  async getActiveUserCount(): Promise<number> {
    const sql = 'SELECT COUNT(*) as count FROM users WHERE is_active = 1';
    const result = await this.queryOne<{count: number}>(sql);
    return result?.count || 0;
  }

  /**
   * 获取用户统计信息
   */
  async getUserStats(): Promise<{ total: number; active: number; inactive: number }> {
    const sql = `
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) as active,
        SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) as inactive
      FROM users
    `;

    const result = await this.queryOne<{total: number; active: number; inactive: number}>(sql);
    return {
      total: result?.total || 0,
      active: result?.active || 0,
      inactive: result?.inactive || 0
    };
  }
}