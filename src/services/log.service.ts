// 系统日志服务
import { EventEmitter } from 'events';
import { ILogService, LogFilters, LogEntry } from '@/interfaces/services';
import { DatabaseManager } from '@/database/connection';
import { logger, generateId } from '@/utils';

export class LogService extends EventEmitter implements ILogService {
  private redisClient = DatabaseManager.getInstance().getRedisClient();
  private dbManager = DatabaseManager.getInstance();

  /**
   * 记录信息日志
   */
  async logInfo(message: string, metadata?: any): Promise<void> {
    await this.writeLog('info', message, metadata);
  }

  /**
   * 记录错误日志
   */
  async logError(message: string, error?: Error, metadata?: any): Promise<void> {
    const errorMetadata = {
      ...metadata,
      error: error ? {
        name: error.name,
        message: error.message,
        stack: error.stack
      } : undefined
    };
    await this.writeLog('error', message, errorMetadata);
  }

  /**
   * 记录警告日志
   */
  async logWarning(message: string, metadata?: any): Promise<void> {
    await this.writeLog('warning', message, metadata);
  }

  /**
   * 记录调试日志
   */
  async logDebug(message: string, metadata?: any): Promise<void> {
    await this.writeLog('debug', message, metadata);
  }

  /**
   * 获取日志列表
   */
  async getLogs(filters: LogFilters): Promise<LogEntry[]> {
    try {
      const db = this.dbManager.getSQLiteDb();
      
      let query = 'SELECT * FROM system_logs WHERE 1=1';
      const params: any[] = [];

      if (filters.level) {
        query += ' AND level = ?';
        params.push(filters.level);
      }

      if (filters.startDate) {
        query += ' AND timestamp >= ?';
        params.push(filters.startDate.toISOString());
      }

      if (filters.endDate) {
        query += ' AND timestamp <= ?';
        params.push(filters.endDate.toISOString());
      }

      if (filters.userId) {
        query += ' AND user_id = ?';
        params.push(filters.userId);
      }

      if (filters.clientId) {
        query += ' AND client_id = ?';
        params.push(filters.clientId);
      }

      query += ' ORDER BY timestamp DESC';

      if (filters.limit) {
        query += ' LIMIT ?';
        params.push(filters.limit);
      }

      if (filters.offset) {
        query += ' OFFSET ?';
        params.push(filters.offset);
      }

      const rows = await db.all(query, params);
      
      return rows.map((row: any) => ({
        id: row.id,
        level: row.level,
        message: row.message,
        timestamp: new Date(row.timestamp),
        userId: row.user_id,
        clientId: row.client_id,
        metadata: row.metadata ? JSON.parse(row.metadata) : undefined
      }));

    } catch (error) {
      logger.error('获取日志失败:', error);
      return [];
    }
  }

  /**
   * 搜索日志
   */
  async searchLogs(query: string, filters?: LogFilters): Promise<LogEntry[]> {
    try {
      const db = this.dbManager.getSQLiteDb();
      
      let sql = 'SELECT * FROM system_logs WHERE message LIKE ?';
      const params: any[] = [`%${query}%`];

      if (filters?.level) {
        sql += ' AND level = ?';
        params.push(filters.level);
      }

      if (filters?.startDate) {
        sql += ' AND timestamp >= ?';
        params.push(filters.startDate.toISOString());
      }

      if (filters?.endDate) {
        sql += ' AND timestamp <= ?';
        params.push(filters.endDate.toISOString());
      }

      sql += ' ORDER BY timestamp DESC LIMIT ?';
      params.push(filters?.limit || 100);

      const rows = await db.all(sql, params);
      
      return rows.map((row: any) => ({
        id: row.id,
        level: row.level,
        message: row.message,
        timestamp: new Date(row.timestamp),
        userId: row.user_id,
        clientId: row.client_id,
        metadata: row.metadata ? JSON.parse(row.metadata) : undefined
      }));

    } catch (error) {
      logger.error('搜索日志失败:', error);
      return [];
    }
  }

  /**
   * 写入日志
   */
  private async writeLog(level: string, message: string, metadata?: any): Promise<void> {
    try {
      const db = this.dbManager.getSQLiteDb();
      const logId = generateId();
      
      await db.run(
        'INSERT INTO system_logs (id, level, message, metadata, timestamp) VALUES (?, ?, ?, ?, ?)',
        [
          logId,
          level,
          message,
          metadata ? JSON.stringify(metadata) : null,
          new Date().toISOString()
        ]
      );

      // 发送日志事件
      this.emit('logWritten', {
        id: logId,
        level,
        message,
        metadata,
        timestamp: new Date()
      });

    } catch (error) {
      console.error('写入系统日志失败:', error);
    }
  }
}