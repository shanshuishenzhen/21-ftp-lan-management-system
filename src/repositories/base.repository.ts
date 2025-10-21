// 基础仓储接口和实现
import { Database } from 'sqlite';
import { DatabaseManager } from '@/database/connection';
import { logger, generateId } from '@/utils';

export interface IBaseRepository<T> {
  findById(id: string): Promise<T | null>;
  findAll(filters?: any): Promise<T[]>;
  create(data: Omit<T, 'id' | 'createdAt' | 'updatedAt'>): Promise<T>;
  update(id: string, data: Partial<T>): Promise<T | null>;
  delete(id: string): Promise<boolean>;
  count(filters?: any): Promise<number>;
}

export abstract class BaseRepository<T> implements IBaseRepository<T> {
  protected db: Database;
  protected tableName: string;

  constructor(tableName: string) {
    this.tableName = tableName;
    this.db = DatabaseManager.getInstance().getSQLiteDb();
  }

  abstract mapRowToEntity(row: any): T;
  abstract mapEntityToRow(entity: Partial<T>): any;

  async findById(id: string): Promise<T | null> {
    try {
      const row = await this.db.get(
        `SELECT * FROM ${this.tableName} WHERE id = ?`,
        [id]
      );
      return row ? this.mapRowToEntity(row) : null;
    } catch (error) {
      logger.error(`查询${this.tableName}失败:`, error);
      throw error;
    }
  }

  async findAll(filters: any = {}): Promise<T[]> {
    try {
      const { whereClause, params } = this.buildWhereClause(filters);
      const query = `SELECT * FROM ${this.tableName}${whereClause}`;
      
      const rows = await this.db.all(query, params);
      return rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      logger.error(`查询${this.tableName}列表失败:`, error);
      throw error;
    }
  }

  async create(data: any): Promise<T> {
    try {
      const id = generateId();
      const entityData = { ...data, id };
      const rowData = this.mapEntityToRow(entityData);
      
      const columns = Object.keys(rowData);
      const placeholders = columns.map(() => '?').join(', ');
      const values = Object.values(rowData);

      await this.db.run(
        `INSERT INTO ${this.tableName} (${columns.join(', ')}) VALUES (${placeholders})`,
        values
      );

      const created = await this.findById(id);
      if (!created) {
        throw new Error('创建记录后无法找到该记录');
      }

      return created;
    } catch (error) {
      logger.error(`创建${this.tableName}失败:`, error);
      throw error;
    }
  }

  async update(id: string, data: Partial<T>): Promise<T | null> {
    try {
      const existing = await this.findById(id);
      if (!existing) {
        return null;
      }

      const rowData = this.mapEntityToRow(data);
      const columns = Object.keys(rowData);
      const setClause = columns.map(col => `${col} = ?`).join(', ');
      const values = [...Object.values(rowData), id];

      await this.db.run(
        `UPDATE ${this.tableName} SET ${setClause} WHERE id = ?`,
        values
      );

      return await this.findById(id);
    } catch (error) {
      logger.error(`更新${this.tableName}失败:`, error);
      throw error;
    }
  }

  async delete(id: string): Promise<boolean> {
    try {
      const result = await this.db.run(
        `DELETE FROM ${this.tableName} WHERE id = ?`,
        [id]
      );
      return (result.changes || 0) > 0;
    } catch (error) {
      logger.error(`删除${this.tableName}失败:`, error);
      throw error;
    }
  }

  async count(filters: any = {}): Promise<number> {
    try {
      const { whereClause, params } = this.buildWhereClause(filters);
      const query = `SELECT COUNT(*) as count FROM ${this.tableName}${whereClause}`;
      
      const result = await this.db.get(query, params);
      return result?.count || 0;
    } catch (error) {
      logger.error(`统计${this.tableName}失败:`, error);
      throw error;
    }
  }

  protected buildWhereClause(filters: any): { whereClause: string; params: any[] } {
    const conditions: string[] = [];
    const params: any[] = [];

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        conditions.push(`${key} = ?`);
        params.push(value);
      }
    });

    const whereClause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
    return { whereClause, params };
  }

  protected async executeTransaction<R>(callback: (db: Database) => Promise<R>): Promise<R> {
    await this.db.run('BEGIN TRANSACTION');
    try {
      const result = await callback(this.db);
      await this.db.run('COMMIT');
      return result;
    } catch (error) {
      await this.db.run('ROLLBACK');
      throw error;
    }
  }
}