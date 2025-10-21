// 应用配置文件
import * as path from 'path';

interface Config {
  server: {
    host: string;
    port: number;
    apiPrefix: string;
  };
  ftp: {
    port: number;
    maxConnections: number;
    timeout: number;
    dataDirectory: string;
  };
  cors: {
    origin: string[] | boolean;
    credentials: boolean;
  };
  rateLimit: {
    windowMs: number;
    max: number;
  };
  database: {
    sqlite: {
      filename: string;
      path: string;
    };
    redis?: {
      host: string;
      port: number;
      password?: string;
      db: number;
    };
  };
  auth: {
    jwtSecret: string;
    jwtExpiresIn: string;
    bcryptRounds: number;
  };
}

const config: Config = {
  server: {
    host: process.env.HOST || '0.0.0.0',
    port: parseInt(process.env.PORT || '8080'),
    apiPrefix: '/api/v1'
  },
  
  ftp: {
    port: parseInt(process.env.FTP_PORT || '21'),
    maxConnections: parseInt(process.env.FTP_MAX_CONNECTIONS || '50'),
    timeout: parseInt(process.env.FTP_TIMEOUT || '300000'), // 5分钟
    dataDirectory: process.env.FTP_DATA_DIR || path.resolve('./ftp-data')
  },
  
  cors: {
    origin: process.env.NODE_ENV === 'production' 
      ? ['http://localhost:3000'] 
      : true,
    credentials: true
  },
  
  rateLimit: {
    windowMs: 15 * 60 * 1000, // 15分钟
    max: 100 // 每个IP最多100个请求
  },
  
  database: {
    sqlite: {
      filename: process.env.DB_FILENAME || './data/classroom.db',
      path: process.env.DB_FILENAME || './data/classroom.db'
    },
    redis: process.env.REDIS_URL ? {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD,
      db: parseInt(process.env.REDIS_DB || '0')
    } : undefined
  },
  
  auth: {
    jwtSecret: process.env.JWT_SECRET || 'ftp-classroom-secret-key-2024',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
    bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS || '10')
  }
};

export default config;