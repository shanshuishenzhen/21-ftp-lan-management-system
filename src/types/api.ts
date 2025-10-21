// API请求和响应类型定义
import { Permission } from './index';

export interface UserCreateRequest {
  username: string;
  password: string;
  permissions?: Permission[];
}

export interface UserUpdateRequest {
  username?: string;
  password?: string;
  permissions?: Permission[];
  isActive?: boolean;
}

export interface UserFilters {
  page?: number;
  limit?: number;
  status?: 'active' | 'inactive';
  search?: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  expiresIn: number;
  user: {
    id: string;
    username: string;
    permissions: Permission[];
  };
}

export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: any;
  };
  timestamp: string;
  path: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  timestamp: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// 重新导出核心类型
export * from './index';