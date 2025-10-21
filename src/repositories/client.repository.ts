// 客户端数据访问仓储
import { BaseRepository } from './base.repository';
import { Client, ClientConfig } from '@/types';
import { logger } from '@/utils';

interface ClientRow {
  id: string;
  ip_address: string;
  mac_address: string | null;
  hostname: string | null;
  user_id: string | null;
  status: string;
  last_seen: string | null;
  connected_at: string | null;
  created_at: string;
  updated_at: string;
}

interface ClientConfigRow {
  id: string;
  client_id: string;
  allowed_paths: string | null;
  allowed_software: string | null;
  transfer_rate_limit: number;
  session_timeout: number;
  created_at: string;
  updated_at: string;
}

export class ClientRepository extends BaseRepository<Client> {
  constructor() {
    super('clients');
  }

  mapRowToEntity(row: ClientRow): Client {
    return {
      id: row.id,
      ipAddress: row.ip_address,
      macAddress: row.mac_address || '',
      hostname: row.hostname || '',
      userId: row.user_id || '',
      status: row.status as 'connected' | 'disconnected' | 'error',
      lastSeen: row.last_seen ? new Date(row.last_seen) : new Date(),
      config: {
        allowedPaths: [],
        allowedSoftware: [],
        transferRateLimit: 0,
        sessionTimeout: 3600
      } // 将在查询时单独加载
    };
  }

  mapEntityToRow(entity: Partial<Client>): Partial<ClientRow> {
    const row: any = {};
    
    if (entity.id) row.id = entity.id;
    if (entity.ipAddress) row.ip_address = entity.ipAddress;
    if (entity.macAddress) row.mac_address = entity.macAddress;
    if (entity.hostname) row.hostname = entity.hostname;
    if (entity.userId) row.user_id = entity.userId;
    if (entity.status) row.status = entity.status;
    if (entity.lastSeen) row.last_seen = entity.lastSeen.toISOString();
    
    return row;
  }

  // 重写findById以包含配置信息
  async findById(id: string): Promise<Client | null> {
    try {
      const client = await super.findById(id);
      if (!client) return null;

      client.config = await this.getClientConfig(id);
      return client;
    } catch (error) {
      logger.error('查询客户端失败:', error);
      throw error;
    }
  }

  // 重写findAll以包含配置信息
  async findAll(filters: any = {}): Promise<Client[]> {
    try {
      const clients = await super.findAll(filters);
      
      // 为每个客户端加载配置
      for (const client of clients) {
        client.config = await this.getClientConfig(client.id);
      }

      return clients;
    } catch (error) {
      logger.error('查询客户端列表失败:', error);
      throw error;
    }
  }

  // 根据IP地址查找客户端
  async findByIpAddress(ipAddress: string): Promise<Client | null> {
    try {
      const row = await this.db.get(
        'SELECT * FROM clients WHERE ip_address = ?',
        [ipAddress]
      );

      if (!row) return null;

      const client = this.mapRowToEntity(row);
      client.config = await this.getClientConfig(client.id);
      return client;
    } catch (error) {
      logger.error('根据IP地址查询客户端失败:', error);
      throw error;
    }
  }

  // 获取连接的客户端
  async getConnectedClients(): Promise<Client[]> {
    try {
      const rows = await this.db.all(
        'SELECT * FROM clients WHERE status = ? ORDER BY connected_at DESC',
        ['connected']
      );

      const clients = rows.map(row => this.mapRowToEntity(row));
      
      // 为每个客户端加载配置
      for (const client of clients) {
        client.config = await this.getClientConfig(client.id);
      }

      return clients;
    } catch (error) {
      logger.error('查询连接客户端失败:', error);
      throw error;
    }
  }

  // 更新客户端状态
  async updateStatus(clientId: string, status: 'connected' | 'disconnected' | 'error'): Promise<void> {
    try {
      const now = new Date().toISOString();
      
      if (status === 'connected') {
        await this.db.run(
          'UPDATE clients SET status = ?, connected_at = ?, last_seen = ? WHERE id = ?',
          [status, now, now, clientId]
        );
      } else {
        await this.db.run(
          'UPDATE clients SET status = ?, last_seen = ? WHERE id = ?',
          [status, now, clientId]
        );
      }
    } catch (error) {
      logger.error('更新客户端状态失败:', error);
      throw error;
    }
  }

  // 更新客户端心跳
  async updateHeartbeat(clientId: string): Promise<void> {
    try {
      await this.db.run(
        'UPDATE clients SET last_seen = CURRENT_TIMESTAMP WHERE id = ?',
        [clientId]
      );
    } catch (error) {
      logger.error('更新客户端心跳失败:', error);
      throw error;
    }
  }

  // 获取客户端配置
  async getClientConfig(clientId: string): Promise<ClientConfig> {
    try {
      const row = await this.db.get(
        'SELECT * FROM client_configs WHERE client_id = ?',
        [clientId]
      );

      if (!row) {
        // 如果没有配置，创建默认配置
        return await this.createDefaultConfig(clientId);
      }

      return {
        allowedPaths: row.allowed_paths ? JSON.parse(row.allowed_paths) : [],
        allowedSoftware: row.allowed_software ? JSON.parse(row.allowed_software) : [],
        transferRateLimit: row.transfer_rate_limit || 0,
        sessionTimeout: row.session_timeout || 3600
      };
    } catch (error) {
      logger.error('查询客户端配置失败:', error);
      throw error;
    }
  }

  // 更新客户端配置
  async updateClientConfig(clientId: string, config: ClientConfig): Promise<void> {
    try {
      const existing = await this.db.get(
        'SELECT id FROM client_configs WHERE client_id = ?',
        [clientId]
      );

      if (existing) {
        await this.db.run(
          `UPDATE client_configs SET 
           allowed_paths = ?, 
           allowed_software = ?, 
           transfer_rate_limit = ?, 
           session_timeout = ?
           WHERE client_id = ?`,
          [
            JSON.stringify(config.allowedPaths),
            JSON.stringify(config.allowedSoftware),
            config.transferRateLimit,
            config.sessionTimeout,
            clientId
          ]
        );
      } else {
        await this.createClientConfig(clientId, config);
      }
    } catch (error) {
      logger.error('更新客户端配置失败:', error);
      throw error;
    }
  }

  // 创建客户端配置
  private async createClientConfig(clientId: string, config: ClientConfig): Promise<void> {
    const configId = this.generateId();
    await this.db.run(
      `INSERT INTO client_configs 
       (id, client_id, allowed_paths, allowed_software, transfer_rate_limit, session_timeout)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        configId,
        clientId,
        JSON.stringify(config.allowedPaths),
        JSON.stringify(config.allowedSoftware),
        config.transferRateLimit,
        config.sessionTimeout
      ]
    );
  }

  // 创建默认配置
  private async createDefaultConfig(clientId: string): Promise<ClientConfig> {
    const defaultConfig: ClientConfig = {
      allowedPaths: ['/home', '/tmp'],
      allowedSoftware: [],
      transferRateLimit: 0,
      sessionTimeout: 3600
    };

    await this.createClientConfig(clientId, defaultConfig);
    return defaultConfig;
  }

  // 注册新客户端
  async registerClient(clientData: {
    ipAddress: string;
    macAddress?: string;
    hostname?: string;
    userId?: string;
  }): Promise<Client> {
    return await this.executeTransaction(async (db) => {
      // 检查是否已存在相同IP的客户端
      const existing = await this.findByIpAddress(clientData.ipAddress);
      if (existing) {
        // 更新现有客户端信息
        await this.updateStatus(existing.id, 'connected');
        return await this.findById(existing.id) as Client;
      }

      // 创建新客户端
      const client = await this.create({
        ipAddress: clientData.ipAddress,
        macAddress: clientData.macAddress || '',
        hostname: clientData.hostname || '',
        userId: clientData.userId || '',
        status: 'connected',
        lastSeen: new Date()
      });

      // 创建默认配置
      client.config = await this.createDefaultConfig(client.id);

      return client;
    });
  }

  private generateId(): string {
    return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
  }
}