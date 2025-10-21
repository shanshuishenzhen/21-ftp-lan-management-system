// 基础仓储类
import { Database } from 'sqlite';
import { DatabaseResult, PaginatedResult } from '@/types/database';
import { logger } from '@/utils';

export abstract class BaseRepository {
  protected db: Database;

  constructor(database: Database) {
    this.db = database;
  }

  /**
   * 生成唯一ID
   */
  protected generateId(): string {
    return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
  }

  /**
   * 执行查询并返回单个结果
   */
  protected async queryOne<T>(sql: string, params: any[] = []): Promise<T | null> {
    try {
      const result = await this.db.get(sql, params);
      return result || null;
    } catch (error) {
      logger.error('数据库查询失败:', { sql, params, error });
      throw error;
    }
  }

  /**
   * 执行查询并返回多个结果
   */
  protected async queryMany<T>(sql: string, params: any[] = []): Promise<T[]> {
    try {
      const results = await this.db.all(sql, params);
      return results || [];
    } catch (error) {
      logger.error('数据库查询失败:', { sql, params, error });
      throw error;
    }
  }

  /**
   * 执行插入、更新或删除操作
   */
  protected async execute(sql: string, params: any[] = []): Promise<DatabaseResult> {
    try {
      const result = await this.db.run(sql, params);
      return {
        success: true,
        affectedRows: result.changes,
        data: { lastID: result.lastID }
      };
    } catch (error) {
      logger.error('数据库执行失败:', { sql, params, error });
      return {
        success: false,
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 分页查询
   */
  protected async queryPaginated<T>(
    sql: string,
    countSql: string,
    params: any[] = [],
    page: number = 1,
    limit: number = 10
  ): Promise<PaginatedResult<T>> {
    try {
      // 获取总数
      const countResult = await this.db.get(countSql, params);
      const total = countResult?.count || 0;

      // 计算偏移量
      const offset = (page - 1) * limit;
      
      // 执行分页查询
      const paginatedSql = `${sql} LIMIT ? OFFSET ?`;
      const data = await this.db.all(paginatedSql, [...params, limit, offset]);

      return {
        data: data || [],
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      };
    } catch (error) {
      logger.error('分页查询失败:', { sql, countSql, params, page, limit, error });
      throw error;
    }
  }

  /**
   * 事务执行
   */
  protected async transaction<T>(callback: () => Promise<T>): Promise<T> {
    await this.db.exec('BEGIN TRANSACTION');
    try {
      const result = await callback();
      await this.db.exec('COMMIT');
      return result;
    } catch (error) {
      await this.db.exec('ROLLBACK');
      logger.error('事务执行失败:', error);
      throw error;
    }
  }

  /**
   * 构建WHERE子句
   */
  protected buildWhereClause(filters: Record<string, any>): { where: string; params: any[] } {
    const conditions: string[] = [];
    const params: any[] = [];

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        if (key.endsWith('_like')) {
          const column = key.replace('_like', '');
          conditions.push(`${column} LIKE ?`);
          params.push(`%${value}%`);
        } else if (key.endsWith('_in')) {
          const column = key.replace('_in', '');
          const placeholders = Array(value.length).fill('?').join(',');
          conditions.push(`${column} IN (${placeholders})`);
          params.push(...value);
        } else if (key.endsWith('_gte')) {
          const column = key.replace('_gte', '');
          conditions.push(`${column} >= ?`);
          params.push(value);
        } else if (key.endsWith('_lte')) {
          const column = key.replace('_lte', '');
          conditions.push(`${column} <= ?`);
          params.push(value);
        } else {
          conditions.push(`${key} = ?`);
          params.push(value);
        }
      }
    });

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return { where, params };
  }

  /**
   * 验证必填字段
   */
  protected validateRequired(data: Record<string, any>, requiredFields: string[]): void {
    const missingFields = requiredFields.filter(field => 
      data[field] === undefined || data[field] === null || data[field] === ''
    );

    if (missingFields.length > 0) {
      throw new Error(`缺少必填字段: ${missingFields.join(', ')}`);
    }
  }

  /**
   * 转换数据库行为对象
   */
  protected transformRow<T>(row: any, transformers: Record<string, (value: any) => any> = {}): T {
    if (!row) return row;

    const transformed = { ...row };

    // 应用自定义转换器
    Object.entries(transformers).forEach(([key, transformer]) => {
      if (transformed[key] !== undefined) {
        transformed[key] = transformer(transformed[key]);
      }
    });

    // 通用转换
    Object.keys(transformed).forEach(key => {
      const value = transformed[key];
      
      // 转换日期字段
      if (key.endsWith('_at') || key.endsWith('_time') || key === 'lastSeen' || key === 'lastLogin') {
        if (value && typeof value === 'string') {
          transformed[key] = new Date(value);
        }
      }
      
      // 转换布尔字段
      if (key.startsWith('is_') || key === 'isActive' || key === 'isAllowed') {
        transformed[key] = Boolean(value);
      }
      
      // 转换JSON字段
      if ((key.endsWith('_json') || key === 'actions' || key === 'constraints' || 
           key === 'allowedPaths' || key === 'allowedSoftware' || key === 'permissions' || 
           key === 'details') && typeof value === 'string') {
        try {
          transformed[key] = JSON.parse(value);
        } catch (error) {
          logger.warn('JSON解析失败:', { key, value, error });
        }
      }
    });

    return transformed as T;
  }

  /**
   * 准备插入数据
   */
  protected prepareInsertData(data: Record<string, any>): Record<string, any> {
    const prepared = { ...data };

    Object.keys(prepared).forEach(key => {
      const value = prepared[key];
      
      // 转换日期为ISO字符串
      if (value instanceof Date) {
        prepared[key] = value.toISOString();
      }
      
      // 转换数组和对象为JSON字符串
      if (Array.isArray(value) || (typeof value === 'object' && value !== null)) {
        prepared[key] = JSON.stringify(value);
      }
      
      // 转换布尔值为数字
      if (typeof value === 'boolean') {
        prepared[key] = value ? 1 : 0;
      }
    });

    return prepared;
  }
}