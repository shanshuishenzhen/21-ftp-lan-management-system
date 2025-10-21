// 数据库连接管理
import * as sqlite3 from 'sqlite3';
import { Database, open } from 'sqlite';
import { createClient, RedisClientType } from 'redis';
import { promises as fs } from 'fs';
import * as path from 'path';
import config from '@/config';
import { logger } from '@/utils';

export class DatabaseManager {
  private static instance: DatabaseManager;
  private sqliteDb: Database | null = null;
  private redisClient: RedisClientType | null = null;

  private constructor() {}

  public static getInstance(): DatabaseManager {
    if (!DatabaseManager.instance) {
      DatabaseManager.instance = new DatabaseManager();
    }
    return DatabaseManager.instance;
  }

  // 初始化SQLite数据库
  public async initializeSQLite(): Promise<Database> {
    try {
      // 确保数据目录存在
      const dbDir = path.dirname(config.database.sqlite.path);
      await fs.mkdir(dbDir, { recursive: true });

      // 打开数据库连接
      this.sqliteDb = await open({
        filename: config.database.sqlite.path,
        driver: sqlite3.Database
      });

      // 启用外键约束
      await this.sqliteDb.exec('PRAGMA foreign_keys = ON');
      
      // 设置WAL模式以提高并发性能
      await this.sqliteDb.exec('PRAGMA journal_mode = WAL');
      
      // 设置同步模式
      await this.sqliteDb.exec('PRAGMA synchronous = NORMAL');

      logger.info('SQLite数据库连接成功', { path: config.database.sqlite.path });

      // 执行数据库初始化脚本
      await this.runMigrations();

      return this.sqliteDb;
    } catch (error) {
      logger.error('SQLite数据库连接失败:', error);
      throw error;
    }
  }

  // 初始化Redis连接
  public async initializeRedis(): Promise<RedisClientType> {
    try {
      this.redisClient = createClient({
        socket: {
          host: config.database.redis.host,
          port: config.database.redis.port,
          reconnectStrategy: false, // 禁用自动重连
        },
        password: config.database.redis.password,
        database: config.database.redis.db,
      });

      this.redisClient.on('error', (error: any) => {
        logger.error('Redis连接错误:', error);
      });

      this.redisClient.on('connect', () => {
        logger.info('Redis连接成功', {
          host: config.database.redis.host,
          port: config.database.redis.port,
          db: config.database.redis.db
        });
      });

      await this.redisClient.connect();
      return this.redisClient;
    } catch (error) {
      logger.error('Redis连接失败:', error);
      throw error;
    }
  }

  // 运行数据库迁移
  private async runMigrations(): Promise<void> {
    try {
      const schemaPath = path.join(process.cwd(), 'src/database/schema.sql');
      const schema = await fs.readFile(schemaPath, 'utf-8');
      
      await this.sqliteDb!.exec(schema);
      logger.info('数据库表结构初始化完成');

      // 创建默认管理员用户
      await this.createDefaultAdmin();
    } catch (error) {
      logger.error('数据库迁移失败:', error);
      throw error;
    }
  }

  // 创建默认管理员用户
  private async createDefaultAdmin(): Promise<void> {
    try {
      const existingAdmin = await this.sqliteDb!.get(
        'SELECT id FROM users WHERE username = ?',
        ['admin']
      );

      if (!existingAdmin) {
        const bcrypt = await import('bcryptjs');
        const adminId = this.generateId();
        const passwordHash = await bcrypt.hash('admin123', config.auth.bcryptRounds);

        await this.sqliteDb!.run(
          'INSERT INTO users (id, username, password_hash, is_active) VALUES (?, ?, ?, ?)',
          [adminId, 'admin', passwordHash, 1]
        );

        // 添加管理员权限
        const permissionId = this.generateId();
        await this.sqliteDb!.run(
          'INSERT INTO permissions (id, user_id, resource, actions) VALUES (?, ?, ?, ?)',
          [permissionId, adminId, '*', JSON.stringify(['*'])]
        );

        logger.info('默认管理员用户创建成功', { username: 'admin', password: 'admin123' });
      }
    } catch (error) {
      logger.error('创建默认管理员用户失败:', error);
    }
  }

  // 获取SQLite数据库实例
  public getSQLiteDb(): Database {
    if (!this.sqliteDb) {
      throw new Error('SQLite数据库未初始化');
    }
    return this.sqliteDb;
  }

  // 获取原生SQLite数据库实例（兼容性方法）
  public getSQLiteDatabase(): sqlite3.Database {
    if (!this.sqliteDb) {
      throw new Error('SQLite数据库未初始化');
    }
    // 返回底层的sqlite3.Database实例
    return (this.sqliteDb as any).driver || this.sqliteDb;
  }

  // 获取Redis客户端实例
  public getRedisClient(): RedisClientType | null {
    return this.redisClient;
  }

  // 检查Redis是否可用
  public isRedisAvailable(): boolean {
    return this.redisClient !== null;
  }

  // 关闭数据库连接
  public async close(): Promise<void> {
    try {
      if (this.sqliteDb) {
        await this.sqliteDb.close();
        this.sqliteDb = null;
        logger.info('SQLite数据库连接已关闭');
      }

      if (this.redisClient) {
        await this.redisClient.quit();
        this.redisClient = null;
        logger.info('Redis连接已关闭');
      }
    } catch (error) {
      logger.error('关闭数据库连接失败:', error);
    }
  }

  // 生成唯一ID
  private generateId(): string {
    return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
  }

  // 健康检查
  public async healthCheck(): Promise<{ sqlite: boolean; redis: boolean }> {
    const health = { sqlite: false, redis: false };

    try {
      if (this.sqliteDb) {
        await this.sqliteDb.get('SELECT 1');
        health.sqlite = true;
      }
    } catch (error) {
      logger.error('SQLite健康检查失败:', error);
    }

    try {
      if (this.redisClient) {
        await this.redisClient.ping();
        health.redis = true;
      }
    } catch (error) {
      logger.error('Redis健康检查失败:', error);
    }

    return health;
  }
}