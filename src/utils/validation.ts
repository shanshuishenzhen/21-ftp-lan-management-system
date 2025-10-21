// 数据验证工具类
import { ValidationError } from './errors';

export class Validator {
  static isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  static isValidUsername(username: string): boolean {
    // 用户名：3-20个字符，只能包含字母、数字、下划线
    const usernameRegex = /^[a-zA-Z0-9_]{3,20}$/;
    return usernameRegex.test(username);
  }

  static isValidPassword(password: string): boolean {
    // 密码：至少8个字符，包含字母和数字
    return password.length >= 8 && /[a-zA-Z]/.test(password) && /[0-9]/.test(password);
  }

  static isValidPath(path: string): boolean {
    // 检查路径是否安全（不包含..等危险字符）
    const dangerousPatterns = [
      /\.\./,  // 父目录引用
      /[<>:"|?*]/,  // Windows非法字符
      /^\/$/,  // 根目录
      /^[a-zA-Z]:\\$/,  // Windows根目录
    ];
    
    return !dangerousPatterns.some(pattern => pattern.test(path));
  }

  static isValidIPAddress(ip: string): boolean {
    const ipRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    return ipRegex.test(ip);
  }

  static isValidMACAddress(mac: string): boolean {
    const macRegex = /^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/;
    return macRegex.test(mac);
  }

  static validateRequired(value: any, fieldName: string): void {
    if (value === undefined || value === null || value === '') {
      throw new ValidationError(`${fieldName} 是必填字段`);
    }
  }

  static validateStringLength(value: string, min: number, max: number, fieldName: string): void {
    if (value.length < min || value.length > max) {
      throw new ValidationError(`${fieldName} 长度必须在 ${min} 到 ${max} 个字符之间`);
    }
  }

  static validateNumber(value: any, fieldName: string): void {
    if (typeof value !== 'number' || isNaN(value)) {
      throw new ValidationError(`${fieldName} 必须是有效的数字`);
    }
  }

  static validatePositiveNumber(value: number, fieldName: string): void {
    this.validateNumber(value, fieldName);
    if (value <= 0) {
      throw new ValidationError(`${fieldName} 必须是正数`);
    }
  }

  static validateArray(value: any, fieldName: string): void {
    if (!Array.isArray(value)) {
      throw new ValidationError(`${fieldName} 必须是数组`);
    }
  }

  static validateEnum(value: any, allowedValues: any[], fieldName: string): void {
    if (!allowedValues.includes(value)) {
      throw new ValidationError(`${fieldName} 必须是以下值之一: ${allowedValues.join(', ')}`);
    }
  }
}