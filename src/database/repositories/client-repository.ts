// 客户端仓储类
import { BaseRepository } from './base-repository';
import { Client, ClientConfig, ClientFilters, PaginatedResult } from '@/types/database';

export class ClientRepository extends BaseRepository {

  /**
   * 根据ID查找客户端
   */
  async findById(id: string): Promise<Client | null> {
    const sql = `
      SELECT id, ip_address as ipAddress, mac_address as macAddress, hostname,
             user_id as userId, status, last_seen as lastSeen, 
             created_at as createdAt, updated_at as updatedAt
      FROM clients 
      WHERE id = ?
    `;
    
    const row = await this.queryOne(sql, [id]);
    return row ? this.transformRow<Client>(row) : null;
  }

  /**
   * 根据IP地址查找客户端
   */
  async findByIpAddress(ipAddress: string): Promise<Client | null> {
    const sql = `
      SELECT id, ip_address as ipAddress, mac_address as macAddress, hostname,
             user_id as userId, status, last_seen as lastSeen, 
             created_at as createdAt, updated_at as updatedAt
      FROM clients 
      WHERE ip_address = ?
    `;
    
    const row = await this.queryOne(sql, [ipAddress]);
    return row ? this.transformRow<Client>(row) : null;
  }

  /**
   * 创建或更新客户端
   */
  async createOrUpdate(clientData: Omit<Client, 'id' | 'createdAt' | 'updatedAt'>): Promise<Client> {
    this.validateRequired(clientData, ['ipAddress']);

    // 检查是否已存在
    const existingClient = await this.findByIpAddress(clientData.ipAddress);
    
    if (existingClient) {
      // 更新现有客户端
      return await this.update(existingClient.id, clientData);
    } else {
      // 创建新客户端
      return await this.create(clientData);
    }
  }

  /**
   * 创建客户端
   */
  async create(clientData: Omit<Client, 'id' | 'createdAt' | 'updatedAt'>): Promise<Client> {
    const clientId = this.generateId();
    
    const insertData = this.prepareInsertData({
      id: clientId,
      ip_address: clientData.ipAddress,
      mac_address: clientData.macAddress,
      hostname: clientData.hostname,
      user_id: clientData.userId,
      status: clientData.status || 'disconnected',
      last_seen: clientData.lastSeen || new Date(),
      created_at: new Date(),
      updated_at: new Date()
    });

    const sql = `
      INSERT INTO clients (id, ip_address, mac_address, hostname, user_id, status, last_seen, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const result = await this.execute(sql, [
      insertData.id,
      insertData.ip_address,
      insertData.mac_address,
      insertData.hostname,
      insertData.user_id,
      insertData.status,
      insertData.last_seen,
      insertData.created_at,
      insertData.updated_at
    ]);

    if (!result.success) {
      throw new Error(`创建客户端失败: ${result.error}`);
    }

    // 创建默认配置
    await this.createDefaultConfig(clientId);

    const client = await this.findById(clientId);
    if (!client) {
      throw new Error('创建客户端后查询失败');
    }

    return client;
  }

  /**
   * 更新客户端
   */
  async update(id: string, clientData: Partial<Omit<Client, 'id' | 'createdAt' | 'updatedAt'>>): Promise<Client> {
    const existingClient = await this.findById(id);
    if (!existingClient) {
      throw new Error('客户端不存在');
    }

    const updateData = this.prepareInsertData({
      ip_address: clientData.ipAddress,
      mac_address: clientData.macAddress,
      hostname: clientData.hostname,
      user_id: clientData.userId,
      status: clientData.status,
      last_seen: clientData.lastSeen || new Date(),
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
      return existingClient;
    }

    params.push(id);
    const sql = `UPDATE clients SET ${updateFields.join(', ')} WHERE id = ?`;

    const result = await this.execute(sql, params);
    if (!result.success) {
      throw new Error(`更新客户端失败: ${result.error}`);
    }

    const updatedClient = await this.findById(id);
    if (!updatedClient) {
      throw new Error('更新客户端后查询失败');
    }

    return updatedClient;
  }

  /**
   * 删除客户端
   */
  async delete(id: string): Promise<boolean> {
    const existingClient = await this.findById(id);
    if (!existingClient) {
      throw new Error('客户端不存在');
    }

    const sql = 'DELETE FROM clients WHERE id = ?';
    const result = await this.execute(sql, [id]);

    return result.success && (result.affectedRows || 0) > 0;
  }

  /**
   * 分页查询客户端
   */
  async findMany(filters: ClientFilters = {}): Promise<PaginatedResult<Client>> {
    const { page = 1, limit = 10, ...whereFilters } = filters;
    
    const { where, params } = this.buildWhereClause(whereFilters);
    
    const sql = `
      SELECT id, ip_address as ipAddress, mac_address as macAddress, hostname,
             user_id as userId, status, last_seen as lastSeen, 
             created_at as createdAt, updated_at as updatedAt
      FROM clients 
      ${where}
      ORDER BY last_seen DESC
    `;

    const countSql = `SELECT COUNT(*) as count FROM clients ${where}`;

    const result = await this.queryPaginated<Client>(sql, countSql, params, page, limit);
    
    return {
      ...result,
      data: result.data.map(row => this.transformRow<Client>(row))
    };
  }

  /**
   * 获取连接的客户端
   */
  async getConnectedClients(): Promise<Client[]> {
    const sql = `
      SELECT id, ip_address as ipAddress, mac_address as macAddress, hostname,
             user_id as userId, status, last_seen as lastSeen, 
             created_at as createdAt, updated_at as updatedAt
      FROM clients 
      WHERE status = 'connected'
      ORDER BY last_seen DESC
    `;

    const rows = await this.queryMany(sql);
    return rows.map(row => this.transformRow<Client>(row));
  }

  /**
   * 更新客户端状态
   */
  async updateStatus(id: string, status: 'connected' | 'disconnected' | 'error'): Promise<boolean> {
    const sql = 'UPDATE clients SET status = ?, last_seen = ?, updated_at = ? WHERE id = ?';
    const now = new Date().toISOString();
    
    const result = await this.execute(sql, [status, now, now, id]);
    return result.success && (result.affectedRows || 0) > 0;
  }

  /**
   * 更新最后活跃时间
   */
  async updateLastSeen(id: string): Promise<boolean> {
    const sql = 'UPDATE clients SET last_seen = ? WHERE id = ?';
    const result = await this.execute(sql, [new Date().toISOString(), id]);
    return result.success && (result.affectedRows || 0) > 0;
  }

  /**
   * 获取客户端配置
   */
  async getConfig(clientId: string): Promise<ClientConfig | null> {
    const sql = `
      SELECT id, client_id as clientId, allowed_paths as allowedPaths, 
             allowed_software as allowedSoftware, transfer_rate_limit as transferRateLimit,
             session_timeout as sessionTimeout, created_at as createdAt, updated_at as updatedAt
      FROM client_configs 
      WHERE client_id = ?
    `;
    
    const row = await this.queryOne(sql, [clientId]);
    return row ? this.transformRow<ClientConfig>(row) : null;
  }

  /**
   * 创建默认配置
   */
  async createDefaultConfig(clientId: string): Promise<ClientConfig> {
    const configId = this.generateId();
    
    const insertData = this.prepareInsertData({
      id: configId,
      client_id: clientId,
      allowed_paths: ['/home', '/tmp'],
      allowed_software: ['*'],
      transfer_rate_limit: 0,
      session_timeout: 3600,
      created_at: new Date(),
      updated_at: new Date()
    });

    const sql = `
      INSERT INTO client_configs (id, client_id, allowed_paths, allowed_software, transfer_rate_limit, session_timeout, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const result = await this.execute(sql, [
      insertData.id,
      insertData.client_id,
      insertData.allowed_paths,
      insertData.allowed_software,
      insertData.transfer_rate_limit,
      insertData.session_timeout,
      insertData.created_at,
      insertData.updated_at
    ]);

    if (!result.success) {
      throw new Error(`创建客户端配置失败: ${result.error}`);
    }

    const config = await this.getConfig(clientId);
    if (!config) {
      throw new Error('创建客户端配置后查询失败');
    }

    return config;
  }

  /**
   * 更新客户端配置
   */
  async updateConfig(clientId: string, configData: Partial<Omit<ClientConfig, 'id' | 'clientId' | 'createdAt' | 'updatedAt'>>): Promise<ClientConfig> {
    const existingConfig = await this.getConfig(clientId);
    if (!existingConfig) {
      throw new Error('客户端配置不存在');
    }

    const updateData = this.prepareInsertData({
      allowed_paths: configData.allowedPaths,
      allowed_software: configData.allowedSoftware,
      transfer_rate_limit: configData.transferRateLimit,
      session_timeout: configData.sessionTimeout,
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
      return existingConfig;
    }

    params.push(clientId);
    const sql = `UPDATE client_configs SET ${updateFields.join(', ')} WHERE client_id = ?`;

    const result = await this.execute(sql, params);
    if (!result.success) {
      throw new Error(`更新客户端配置失败: ${result.error}`);
    }

    const updatedConfig = await this.getConfig(clientId);
    if (!updatedConfig) {
      throw new Error('更新客户端配置后查询失败');
    }

    return updatedConfig;
  }

  /**
   * 获取客户端统计信息
   */
  async getClientStats(): Promise<{ total: number; connected: number; disconnected: number; error: number }> {
    const sql = `
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'connected' THEN 1 ELSE 0 END) as connected,
        SUM(CASE WHEN status = 'disconnected' THEN 1 ELSE 0 END) as disconnected,
        SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) as error
      FROM clients
    `;

    const result = await this.queryOne<{total: number; connected: number; disconnected: number; error: number}>(sql);
    return {
      total: result?.total || 0,
      connected: result?.connected || 0,
      disconnected: result?.disconnected || 0,
      error: result?.error || 0
    };
  }

  /**
   * 清理长时间未活跃的客户端
   */
  async cleanupInactiveClients(timeoutMinutes: number = 30): Promise<number> {
    const cutoffTime = new Date(Date.now() - timeoutMinutes * 60 * 1000).toISOString();
    
    const sql = `
      UPDATE clients 
      SET status = 'disconnected', updated_at = ? 
      WHERE status = 'connected' AND last_seen < ?
    `;

    const result = await this.execute(sql, [new Date().toISOString(), cutoffTime]);
    return result.affectedRows || 0;
  }
}