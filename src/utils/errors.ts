// 错误处理工具类

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational: boolean;

  constructor(message: string, statusCode: number, code: string, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;

    Error.captureStackTrace(this, this.constructor);
  }
}

export class AuthenticationError extends AppError {
  constructor(message = '认证失败') {
    super(message, 401, 'AUTH_001');
  }
}

export class AuthorizationError extends AppError {
  constructor(message = '权限不足') {
    super(message, 403, 'AUTH_002');
  }
}

export class UserNotFoundError extends AppError {
  constructor(message = '用户不存在') {
    super(message, 404, 'USER_001');
  }
}

export class ClientNotConnectedError extends AppError {
  constructor(message = '客户端未连接') {
    super(message, 400, 'CLIENT_001');
  }
}

export class InvalidPathError extends AppError {
  constructor(message = '文件路径不允许') {
    super(message, 400, 'FILE_001');
  }
}

export class TransferRateLimitError extends AppError {
  constructor(message = '传输速率超限') {
    super(message, 429, 'TRANSFER_001');
  }
}

export class SoftwareNotAllowedError extends AppError {
  constructor(message = '软件不在白名单') {
    super(message, 403, 'SOFTWARE_001');
  }
}

export class ValidationError extends AppError {
  constructor(message = '数据验证失败') {
    super(message, 400, 'VALIDATION_001');
  }
}

export class DatabaseError extends AppError {
  constructor(message = '数据库操作失败') {
    super(message, 500, 'DATABASE_001');
  }
}

export class NetworkError extends AppError {
  constructor(message = '网络连接失败') {
    super(message, 503, 'NETWORK_001');
  }
}

// 错误处理工具函数
export const handleError = (error: Error): AppError => {
  if (error instanceof AppError) {
    return error;
  }

  // 处理常见的系统错误
  if (error.message.includes('ENOENT')) {
    return new AppError('文件不存在', 404, 'FILE_002');
  }

  if (error.message.includes('EACCES')) {
    return new AppError('文件访问权限不足', 403, 'FILE_003');
  }

  if (error.message.includes('ECONNREFUSED')) {
    return new NetworkError('连接被拒绝');
  }

  // 默认为内部服务器错误
  return new AppError('内部服务器错误', 500, 'INTERNAL_001', false);
};