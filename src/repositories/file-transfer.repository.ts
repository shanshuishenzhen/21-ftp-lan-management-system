// 文件传输数据访问仓储
import { BaseRepository } from './base.repository';
import { FileTransfer } from '@/types';
import { logger } from '@/utils';

interface FileTransferRow {
  id: string;
  client_id: string;
  user_id: string;
  file_path: string;
  direction: string;
  status: string;
  progress: number;
  file_size: number;
  bytes_transferred: number;
  transfer_rate: number;
  start_time: string | null;
  end_time: string | null;
  error_message: string | null;
  created_at: string;
}

export class FileTransferRepository extends BaseRepository<FileTransfer> {
  constructor() {
    super('file_transfers');
  }

  mapRowToEntity(row: FileTransferRow): FileTransfer {
    return {
      id: row.id,
      clientId: row.client_id,
      userId: row.user_id,
      filePath: row.file_path,
      direction: row.direction as 'upload' | 'download',
      status: row.status as 'pending' | 'in_progress' | 'completed' | 'failed',
      progress: row.progress,
      startTime: row.start_time ? new Date(row.start_time) : new Date(),
      endTime: row.end_time ? new Date(row.end_time) : undefined,
      errorMessage: row.error_message || undefined
    };
  }

  mapEntityToRow(entity: Partial<FileTransfer>): Partial<FileTransferRow> {
    const row: any = {};
    
    if (entity.id) row.id = entity.id;
    if (entity.clientId) row.client_id = entity.clientId;
    if (entity.userId) row.user_id = entity.userId;
    if (entity.filePath) row.file_path = entity.filePath;
    if (entity.direction) row.direction = entity.direction;
    if (entity.status) row.status = entity.status;
    if (entity.progress !== undefined) row.progress = entity.progress;
    if (entity.startTime) row.start_time = entity.startTime.toISOString();
    if (entity.endTime) row.end_time = entity.endTime.toISOString();
    if (entity.errorMessage) row.error_message = entity.errorMessage;
    
    return row;
  }

  // 根据客户端ID查询传输记录
  async findByClientId(clientId: string, status?: string): Promise<FileTransfer[]> {
    try {
      let query = 'SELECT * FROM file_transfers WHERE client_id = ?';
      const params: any[] = [clientId];

      if (status) {
        query += ' AND status = ?';
        params.push(status);
      }

      query += ' ORDER BY created_at DESC';

      const rows = await this.db.all(query, params);
      return rows.map(row => this.mapRowToEntity(row));
    } catch (error) {
      logger.error('根据客户端ID查询传输记录失败:', error);
      throw error;
    }
  }

  // 根据用户ID查询传输记录
  async findByUserId(userId: string, status?: string): Promise<FileTransfer[]> {
    try {
      let query = 'SELECT * FROM file_transfers WHERE user_id = ?';
      const params: any[] = [userId];

      if (status) {
        query += ' AND status = ?';
        params.push(status);
      }

      query += ' ORDER BY created_at DESC';

      const rows = await this.db.all(query, params);
      return rows.map(row => this.mapRowToEntity(row));
    } catch (error) {
      logger.error('根据用户ID查询传输记录失败:', error);
      throw error;
    }
  }

  // 获取活动的传输任务
  async getActiveTransfers(): Promise<FileTransfer[]> {
    try {
      const rows = await this.db.all(
        'SELECT * FROM file_transfers WHERE status IN (?, ?) ORDER BY created_at ASC',
        ['pending', 'in_progress']
      );
      return rows.map(row => this.mapRowToEntity(row));
    } catch (error) {
      logger.error('查询活动传输任务失败:', error);
      throw error;
    }
  }

  // 更新传输进度
  async updateProgress(transferId: string, progress: number, bytesTransferred?: number, transferRate?: number): Promise<void> {
    try {
      const updateData: any = { progress };
      
      if (bytesTransferred !== undefined) {
        updateData.bytes_transferred = bytesTransferred;
      }
      
      if (transferRate !== undefined) {
        updateData.transfer_rate = transferRate;
      }

      const columns = Object.keys(updateData);
      const setClause = columns.map(col => `${col} = ?`).join(', ');
      const values = [...Object.values(updateData), transferId];

      await this.db.run(
        `UPDATE file_transfers SET ${setClause} WHERE id = ?`,
        values
      );
    } catch (error) {
      logger.error('更新传输进度失败:', error);
      throw error;
    }
  }

  // 开始传输
  async startTransfer(transferId: string): Promise<void> {
    try {
      await this.db.run(
        'UPDATE file_transfers SET status = ?, start_time = CURRENT_TIMESTAMP WHERE id = ?',
        ['in_progress', transferId]
      );
    } catch (error) {
      logger.error('开始传输失败:', error);
      throw error;
    }
  }

  // 完成传输
  async completeTransfer(transferId: string): Promise<void> {
    try {
      await this.db.run(
        'UPDATE file_transfers SET status = ?, progress = 100, end_time = CURRENT_TIMESTAMP WHERE id = ?',
        ['completed', transferId]
      );
    } catch (error) {
      logger.error('完成传输失败:', error);
      throw error;
    }
  }

  // 传输失败
  async failTransfer(transferId: string, errorMessage: string): Promise<void> {
    try {
      await this.db.run(
        'UPDATE file_transfers SET status = ?, error_message = ?, end_time = CURRENT_TIMESTAMP WHERE id = ?',
        ['failed', errorMessage, transferId]
      );
    } catch (error) {
      logger.error('标记传输失败失败:', error);
      throw error;
    }
  }

  // 创建传输任务
  async createTransfer(transferData: {
    clientId: string;
    userId: string;
    filePath: string;
    direction: 'upload' | 'download';
    fileSize?: number;
  }): Promise<FileTransfer> {
    try {
      const transfer = await this.create({
        clientId: transferData.clientId,
        userId: transferData.userId,
        filePath: transferData.filePath,
        direction: transferData.direction,
        status: 'pending',
        progress: 0,
        startTime: new Date()
      });

      // 如果提供了文件大小，更新记录
      if (transferData.fileSize) {
        await this.db.run(
          'UPDATE file_transfers SET file_size = ? WHERE id = ?',
          [transferData.fileSize, transfer.id]
        );
      }

      return transfer;
    } catch (error) {
      logger.error('创建传输任务失败:', error);
      throw error;
    }
  }

  // 获取传输统计信息
  async getTransferStats(clientId?: string, userId?: string): Promise<{
    total: number;
    completed: number;
    failed: number;
    inProgress: number;
    totalBytes: number;
  }> {
    try {
      let whereClause = '';
      const params: any[] = [];

      if (clientId) {
        whereClause += ' WHERE client_id = ?';
        params.push(clientId);
      }

      if (userId) {
        whereClause += whereClause ? ' AND user_id = ?' : ' WHERE user_id = ?';
        params.push(userId);
      }

      const stats = await this.db.get(`
        SELECT 
          COUNT(*) as total,
          SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
          SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed,
          SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as inProgress,
          SUM(CASE WHEN status = 'completed' THEN file_size ELSE 0 END) as totalBytes
        FROM file_transfers${whereClause}
      `, params);

      return {
        total: stats?.total || 0,
        completed: stats?.completed || 0,
        failed: stats?.failed || 0,
        inProgress: stats?.inProgress || 0,
        totalBytes: stats?.totalBytes || 0
      };
    } catch (error) {
      logger.error('获取传输统计信息失败:', error);
      throw error;
    }
  }

  // 清理旧的传输记录
  async cleanupOldTransfers(daysOld: number = 30): Promise<number> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysOld);

      const result = await this.db.run(
        'DELETE FROM file_transfers WHERE created_at < ? AND status IN (?, ?)',
        [cutoffDate.toISOString(), 'completed', 'failed']
      );

      return result.changes || 0;
    } catch (error) {
      logger.error('清理旧传输记录失败:', error);
      throw error;
    }
  }

  // 列出传输记录
  async listTransfers(filters?: {
    clientId?: string;
    userId?: string;
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<FileTransfer[]> {
    try {
      let query = 'SELECT * FROM file_transfers WHERE 1=1';
      const params: any[] = [];

      if (filters?.clientId) {
        query += ' AND client_id = ?';
        params.push(filters.clientId);
      }

      if (filters?.userId) {
        query += ' AND user_id = ?';
        params.push(filters.userId);
      }

      if (filters?.status) {
        query += ' AND status = ?';
        params.push(filters.status);
      }

      query += ' ORDER BY created_at DESC';

      if (filters?.limit) {
        query += ' LIMIT ?';
        params.push(filters.limit);
        
        if (filters?.offset) {
          query += ' OFFSET ?';
          params.push(filters.offset);
        }
      }

      const rows = await this.db.all(query, params);
      return rows.map(row => this.mapRowToEntity(row));
    } catch (error) {
      logger.error('列出传输记录失败:', error);
      throw error;
    }
  }}
