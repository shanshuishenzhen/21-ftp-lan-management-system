// 网格管理数据验证工具
import { GridConfig, GridPosition, ClientData, ClientStatus } from '../types';

/**
 * 验证结果接口
 */
export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings?: string[];
}

/**
 * 数据验证工具类
 */
export class GridValidator {
  /**
   * 验证网格配置
   */
  static validateGridConfig(config: Partial<GridConfig>): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // 验证行数
    if (config.rows !== undefined) {
      if (!Number.isInteger(config.rows)) {
        errors.push('行数必须是整数');
      } else if (config.rows < 2) {
        errors.push('行数不能少于2');
      } else if (config.rows > 10) {
        errors.push('行数不能超过10');
      } else if (config.rows > 8) {
        warnings.push('行数较大可能影响性能');
      }
    }

    // 验证列数
    if (config.cols !== undefined) {
      if (!Number.isInteger(config.cols)) {
        errors.push('列数必须是整数');
      } else if (config.cols < 2) {
        errors.push('列数不能少于2');
      } else if (config.cols > 10) {
        errors.push('列数不能超过10');
      } else if (config.cols > 8) {
        warnings.push('列数较大可能影响性能');
      }
    }

    // 验证单元格大小
    if (config.cellSize !== undefined) {
      const validSizes = ['small', 'medium', 'large'];
      if (!validSizes.includes(config.cellSize)) {
        errors.push('单元格大小必须是 small、medium 或 large');
      }
    }

    // 验证刷新间隔
    if (config.refreshInterval !== undefined) {
      if (!Number.isInteger(config.refreshInterval)) {
        errors.push('刷新间隔必须是整数');
      } else if (config.refreshInterval < 1) {
        errors.push('刷新间隔不能少于1秒');
      } else if (config.refreshInterval > 60) {
        errors.push('刷新间隔不能超过60秒');
      } else if (config.refreshInterval < 3) {
        warnings.push('刷新间隔过短可能影响性能');
      }
    }

    // 验证布尔值
    if (config.autoAssign !== undefined && typeof config.autoAssign !== 'boolean') {
      errors.push('自动分配设置必须是布尔值');
    }

    if (config.showEmptyCells !== undefined && typeof config.showEmptyCells !== 'boolean') {
      errors.push('显示空单元格设置必须是布尔值');
    }

    // 验证网格容量
    if (config.rows !== undefined && config.cols !== undefined) {
      const capacity = config.rows * config.cols;
      if (capacity > 100) {
        errors.push('网格容量不能超过100个单元格');
      } else if (capacity > 64) {
        warnings.push('网格容量较大，建议考虑分页显示');
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings: warnings.length > 0 ? warnings : undefined
    };
  }

  /**
   * 验证网格位置
   */
  static validateGridPosition(
    position: GridPosition, 
    config: GridConfig
  ): ValidationResult {
    const errors: string[] = [];

    if (!Number.isInteger(position.row)) {
      errors.push('行位置必须是整数');
    } else if (position.row < 0) {
      errors.push('行位置不能为负数');
    } else if (position.row >= config.rows) {
      errors.push(`行位置不能超过 ${config.rows - 1}`);
    }

    if (!Number.isInteger(position.col)) {
      errors.push('列位置必须是整数');
    } else if (position.col < 0) {
      errors.push('列位置不能为负数');
    } else if (position.col >= config.cols) {
      errors.push(`列位置不能超过 ${config.cols - 1}`);
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * 验证客户机数据
   */
  static validateClientData(clientData: Partial<ClientData>): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // 验证ID
    if (!clientData.id) {
      errors.push('客户机ID不能为空');
    } else if (typeof clientData.id !== 'string') {
      errors.push('客户机ID必须是字符串');
    } else if (clientData.id.length < 1) {
      errors.push('客户机ID不能为空字符串');
    }

    // 验证IP地址
    if (!clientData.ipAddress) {
      errors.push('IP地址不能为空');
    } else if (!this.isValidIPAddress(clientData.ipAddress)) {
      errors.push('IP地址格式无效');
    }

    // 验证MAC地址（可选）
    if (clientData.macAddress && !this.isValidMACAddress(clientData.macAddress)) {
      errors.push('MAC地址格式无效');
    }

    // 验证主机名（可选）
    if (clientData.hostname && typeof clientData.hostname !== 'string') {
      errors.push('主机名必须是字符串');
    }

    // 验证状态
    if (clientData.status !== undefined) {
      if (!Object.values(ClientStatus).includes(clientData.status)) {
        errors.push('客户机状态无效');
      }
    }

    // 验证时间戳
    if (clientData.lastSeen && !(clientData.lastSeen instanceof Date)) {
      errors.push('最后活动时间必须是Date对象');
    }

    if (clientData.connectedAt && !(clientData.connectedAt instanceof Date)) {
      errors.push('连接时间必须是Date对象');
    }

    // 验证传输统计
    if (clientData.transferStats) {
      const stats = clientData.transferStats;
      if (typeof stats.uploadBytes !== 'number' || stats.uploadBytes < 0) {
        errors.push('上传字节数必须是非负数');
      }
      if (typeof stats.downloadBytes !== 'number' || stats.downloadBytes < 0) {
        errors.push('下载字节数必须是非负数');
      }
      if (typeof stats.fileCount !== 'number' || stats.fileCount < 0) {
        errors.push('文件数量必须是非负数');
      }
    }

    // 验证网格位置（可选）
    if (clientData.gridPosition) {
      if (typeof clientData.gridPosition.row !== 'number' || 
          typeof clientData.gridPosition.col !== 'number') {
        errors.push('网格位置必须包含有效的行列数字');
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings: warnings.length > 0 ? warnings : undefined
    };
  }

  /**
   * 验证IP地址格式
   */
  private static isValidIPAddress(ip: string): boolean {
    const ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    const ipv6Regex = /^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/;
    
    return ipv4Regex.test(ip) || ipv6Regex.test(ip);
  }

  /**
   * 验证MAC地址格式
   */
  private static isValidMACAddress(mac: string): boolean {
    const macRegex = /^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/;
    return macRegex.test(mac);
  }

  /**
   * 验证客户机ID格式
   */
  static validateClientId(clientId: string): ValidationResult {
    const errors: string[] = [];

    if (!clientId) {
      errors.push('客户机ID不能为空');
    } else if (typeof clientId !== 'string') {
      errors.push('客户机ID必须是字符串');
    } else if (clientId.length < 1) {
      errors.push('客户机ID不能为空字符串');
    } else if (clientId.length > 100) {
      errors.push('客户机ID长度不能超过100个字符');
    } else if (!/^[a-zA-Z0-9_-]+$/.test(clientId)) {
      errors.push('客户机ID只能包含字母、数字、下划线和连字符');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * 验证搜索过滤器
   */
  static validateSearchFilter(filter: any): ValidationResult {
    const errors: string[] = [];

    if (filter.status && !Object.values(ClientStatus).includes(filter.status)) {
      errors.push('状态过滤器值无效');
    }

    if (filter.ipAddress && !this.isValidIPAddress(filter.ipAddress)) {
      errors.push('IP地址过滤器格式无效');
    }

    if (filter.dateRange) {
      if (!(filter.dateRange.start instanceof Date) || 
          !(filter.dateRange.end instanceof Date)) {
        errors.push('日期范围必须包含有效的Date对象');
      } else if (filter.dateRange.start > filter.dateRange.end) {
        errors.push('开始日期不能晚于结束日期');
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * 验证分页参数
   */
  static validatePaginationParams(params: any): ValidationResult {
    const errors: string[] = [];

    if (params.page !== undefined) {
      if (!Number.isInteger(params.page) || params.page < 1) {
        errors.push('页码必须是大于0的整数');
      }
    }

    if (params.limit !== undefined) {
      if (!Number.isInteger(params.limit) || params.limit < 1) {
        errors.push('每页数量必须是大于0的整数');
      } else if (params.limit > 100) {
        errors.push('每页数量不能超过100');
      }
    }

    if (params.sortOrder && !['asc', 'desc'].includes(params.sortOrder)) {
      errors.push('排序方向必须是 asc 或 desc');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * 批量验证客户机数据
   */
  static validateClientDataBatch(
    clientDataList: Partial<ClientData>[]
  ): {
    isValid: boolean;
    results: Array<{
      index: number;
      clientId?: string;
      validation: ValidationResult;
    }>;
  } {
    const results = clientDataList.map((clientData, index) => ({
      index,
      clientId: clientData.id,
      validation: this.validateClientData(clientData)
    }));

    const isValid = results.every(result => result.validation.isValid);

    return {
      isValid,
      results
    };
  }
}