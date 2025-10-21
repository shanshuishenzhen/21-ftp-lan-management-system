// 批量用户导入服务
import * as XLSX from 'xlsx';
import { UserRepository } from '@/database/repositories/user-repository';
import { DatabaseManager } from '@/database/connection';
import { User, UserCreateRequest } from '@/types/database';
import { logger } from '@/utils';
import * as bcrypt from 'bcryptjs';
import config from '@/config';

export interface ExcelUserData {
  账号: string;
  密码: string;
  姓名: string;
  身份证号码: string;
  角色: string;
  邮箱?: string;
}

export interface ImportResult {
  success: boolean;
  total: number;
  imported: number;
  failed: number;
  errors: Array<{
    row: number;
    data: any;
    error: string;
  }>;
  duplicates: Array<{
    row: number;
    username: string;
    reason: string;
  }>;
}

export interface ValidationError {
  field: string;
  message: string;
}

export class BatchUserService {
  private userRepository: UserRepository | null = null;

  constructor() {
    // 延迟初始化数据库连接
  }

  private getUserRepository(): UserRepository {
    if (!this.userRepository) {
      const dbManager = DatabaseManager.getInstance();
      this.userRepository = new UserRepository(dbManager.getSQLiteDb());
    }
    return this.userRepository;
  }

  /**
   * 解析Excel文件
   */
  parseExcelFile(buffer: Buffer): ExcelUserData[] {
    try {
      const workbook = XLSX.read(buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      
      // 转换为JSON，保持原始列名
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { 
        header: 1,
        defval: ''
      });

      if (jsonData.length < 2) {
        throw new Error('Excel文件必须包含表头和至少一行数据');
      }

      // 获取表头
      const headers = jsonData[0] as string[];
      const dataRows = jsonData.slice(1) as any[][];

      // 验证必需的列
      const requiredColumns = ['账号', '密码', '姓名', '身份证号码', '角色'];
      const missingColumns = requiredColumns.filter(col => !headers.includes(col));
      
      if (missingColumns.length > 0) {
        throw new Error(`缺少必需的列: ${missingColumns.join(', ')}`);
      }

      // 转换数据
      const users: ExcelUserData[] = [];
      for (let i = 0; i < dataRows.length; i++) {
        const row = dataRows[i];
        const user: any = {};
        
        headers.forEach((header, index) => {
          user[header] = row[index] || '';
        });

        // 跳过空行
        if (!user['账号'] && !user['密码'] && !user['姓名']) {
          continue;
        }

        users.push(user as ExcelUserData);
      }

      return users;
    } catch (error) {
      logger.error('解析Excel文件失败:', error);
      throw new Error(`解析Excel文件失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 验证用户数据
   */
  validateUserData(userData: ExcelUserData, rowIndex: number): ValidationError[] {
    const errors: ValidationError[] = [];

    // 验证必填字段
    if (!userData.账号 || userData.账号.trim() === '') {
      errors.push({ field: '账号', message: '账号不能为空' });
    }

    if (!userData.密码 || userData.密码.trim() === '') {
      errors.push({ field: '密码', message: '密码不能为空' });
    }

    if (!userData.姓名 || userData.姓名.trim() === '') {
      errors.push({ field: '姓名', message: '姓名不能为空' });
    }

    if (!userData.身份证号码 || userData.身份证号码.trim() === '') {
      errors.push({ field: '身份证号码', message: '身份证号码不能为空' });
    }

    if (!userData.角色 || userData.角色.trim() === '') {
      errors.push({ field: '角色', message: '角色不能为空' });
    }

    // 验证账号格式
    if (userData.账号) {
      const username = userData.账号.trim();
      if (username.length < 3 || username.length > 50) {
        errors.push({ field: '账号', message: '账号长度必须在3-50个字符之间' });
      }
      
      if (!/^[a-zA-Z0-9_]+$/.test(username)) {
        errors.push({ field: '账号', message: '账号只能包含字母、数字和下划线' });
      }
    }

    // 验证密码强度
    if (userData.密码) {
      const password = userData.密码.trim();
      if (password.length < 6) {
        errors.push({ field: '密码', message: '密码长度不能少于6个字符' });
      }
    }

    // 验证身份证号码格式
    if (userData.身份证号码) {
      const idCard = userData.身份证号码.trim();
      if (!/^[1-9]\d{5}(18|19|20)\d{2}((0[1-9])|(1[0-2]))(([0-2][1-9])|10|20|30|31)\d{3}[0-9Xx]$/.test(idCard)) {
        errors.push({ field: '身份证号码', message: '身份证号码格式不正确' });
      }
    }

    // 验证角色
    if (userData.角色) {
      const role = userData.角色.trim().toLowerCase();
      const validRoles = ['admin', 'manager', 'user', 'guest', '管理员', '经理', '用户', '访客'];
      if (!validRoles.includes(role)) {
        errors.push({ field: '角色', message: '角色必须是: admin/管理员, manager/经理, user/用户, guest/访客 之一' });
      }
    }

    // 验证邮箱格式（如果提供）
    if (userData.邮箱 && userData.邮箱.trim() !== '') {
      const email = userData.邮箱.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.push({ field: '邮箱', message: '邮箱格式不正确' });
      }
    }

    return errors;
  }

  /**
   * 转换角色名称
   */
  private normalizeRole(role: string): 'admin' | 'manager' | 'user' | 'guest' {
    const roleMap: { [key: string]: 'admin' | 'manager' | 'user' | 'guest' } = {
      'admin': 'admin',
      '管理员': 'admin',
      'manager': 'manager',
      '经理': 'manager',
      'user': 'user',
      '用户': 'user',
      'guest': 'guest',
      '访客': 'guest'
    };

    return roleMap[role.toLowerCase()] || 'user';
  }

  /**
   * 批量导入用户
   */
  async importUsers(excelData: ExcelUserData[]): Promise<ImportResult> {
    const result: ImportResult = {
      success: false,
      total: excelData.length,
      imported: 0,
      failed: 0,
      errors: [],
      duplicates: []
    };

    logger.info('开始批量导入用户', { total: excelData.length });

    for (let i = 0; i < excelData.length; i++) {
      const userData = excelData[i];
      const rowIndex = i + 2; // Excel行号（从2开始，因为第1行是表头）

      try {
        // 验证数据
        const validationErrors = this.validateUserData(userData, rowIndex);
        if (validationErrors.length > 0) {
          result.errors.push({
            row: rowIndex,
            data: userData,
            error: validationErrors.map(e => `${e.field}: ${e.message}`).join('; ')
          });
          result.failed++;
          continue;
        }

        // 检查用户名是否已存在
        const existingUser = await this.getUserRepository().findByUsername(userData.账号.trim());
        if (existingUser) {
          result.duplicates.push({
            row: rowIndex,
            username: userData.账号.trim(),
            reason: '用户名已存在'
          });
          result.failed++;
          continue;
        }

        // 检查身份证号码是否已存在
        const existingIdCard = await this.checkIdCardExists(userData.身份证号码.trim());
        if (existingIdCard) {
          result.duplicates.push({
            row: rowIndex,
            username: userData.账号.trim(),
            reason: '身份证号码已存在'
          });
          result.failed++;
          continue;
        }

        // 创建用户
        const userCreateRequest: UserCreateRequest = {
          username: userData.账号.trim(),
          password: userData.密码.trim(),
          fullName: userData.姓名.trim(),
          idCard: userData.身份证号码.trim(),
          role: this.normalizeRole(userData.角色.trim()),
          email: userData.邮箱?.trim() || undefined
        };

        await this.getUserRepository().create(userCreateRequest);
        result.imported++;

        logger.debug('用户导入成功', { 
          row: rowIndex, 
          username: userData.账号.trim(),
          fullName: userData.姓名.trim()
        });

      } catch (error) {
        logger.error('导入用户失败:', { row: rowIndex, error });
        result.errors.push({
          row: rowIndex,
          data: userData,
          error: error instanceof Error ? error.message : '未知错误'
        });
        result.failed++;
      }
    }

    result.success = result.imported > 0;

    logger.info('批量导入用户完成', {
      total: result.total,
      imported: result.imported,
      failed: result.failed,
      success: result.success
    });

    return result;
  }

  /**
   * 检查身份证号码是否已存在
   */
  private async checkIdCardExists(idCard: string): Promise<boolean> {
    try {
      const sql = 'SELECT id FROM users WHERE id_card = ?';
      const result = await this.getUserRepository()['queryOne'](sql, [idCard]);
      return !!result;
    } catch (error) {
      logger.error('检查身份证号码失败:', error);
      return false;
    }
  }

  /**
   * 生成Excel模板
   */
  generateTemplate(): Buffer {
    const templateData = [
      ['账号', '密码', '姓名', '身份证号码', '角色', '邮箱'],
      ['admin001', 'password123', '张三', '110101199001011234', 'admin', 'zhangsan@example.com'],
      ['user001', 'password123', '李四', '110101199002021234', 'user', 'lisi@example.com'],
      ['manager001', 'password123', '王五', '110101199003031234', 'manager', 'wangwu@example.com']
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(templateData);
    
    // 设置列宽
    worksheet['!cols'] = [
      { width: 15 }, // 账号
      { width: 15 }, // 密码
      { width: 10 }, // 姓名
      { width: 20 }, // 身份证号码
      { width: 10 }, // 角色
      { width: 25 }  // 邮箱
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, '用户数据');

    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  }

  /**
   * 获取导入统计信息
   */
  async getImportStats(): Promise<{
    totalUsers: number;
    activeUsers: number;
    roleDistribution: { [role: string]: number };
  }> {
    try {
      const stats = await this.getUserRepository().getUserStats();
      
      // 获取角色分布
      const sql = `
        SELECT role, COUNT(*) as count 
        FROM users 
        WHERE is_active = 1 
        GROUP BY role
      `;
      const roleStats = await this.getUserRepository()['queryMany']<{role: string; count: number}>(sql);
      
      const roleDistribution: { [role: string]: number } = {};
      roleStats.forEach(stat => {
        roleDistribution[stat.role] = stat.count;
      });

      return {
        totalUsers: stats.total,
        activeUsers: stats.active,
        roleDistribution
      };
    } catch (error) {
      logger.error('获取导入统计失败:', error);
      throw error;
    }
  }
}