// Excel用户导入服务
import * as XLSX from 'xlsx';
import * as fs from 'fs/promises';
import * as path from 'path';
import { FTPServiceManager } from '@/ftp';
import { DatabaseManager } from '@/database/connection';
import { logger } from '@/utils';

export interface ImportUserData {
  username: string;
  password: string;
  userType: '教师' | '学生';
  diskQuota: number;
  realName?: string;
  studentId?: string;
  className?: string;
  remark?: string;
}

export interface ImportResult {
  success: boolean;
  totalRows: number;
  successCount: number;
  failedCount: number;
  errors: Array<{
    row: number;
    username: string;
    error: string;
  }>;
  createdUsers: Array<{
    username: string;
    userType: string;
    diskQuota: number;
  }>;
}

export class ExcelImportService {
  private static instance: ExcelImportService;
  
  private constructor() {}
  
  static getInstance(): ExcelImportService {
    if (!ExcelImportService.instance) {
      ExcelImportService.instance = new ExcelImportService();
    }
    return ExcelImportService.instance;
  }
  
  /**
   * 从Excel文件导入用户
   */
  async importUsersFromExcel(filePath: string): Promise<ImportResult> {
    const result: ImportResult = {
      success: false,
      totalRows: 0,
      successCount: 0,
      failedCount: 0,
      errors: [],
      createdUsers: []
    };
    
    try {
      // 读取Excel文件
      const workbook = XLSX.readFile(filePath);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      
      // 转换为JSON数据
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
      
      if (jsonData.length < 2) {
        throw new Error('Excel文件格式错误：至少需要标题行和一行数据');
      }
      
      // 获取标题行
      const headers = jsonData[0] as string[];
      const dataRows = jsonData.slice(1) as any[][];
      
      result.totalRows = dataRows.length;
      
      // 验证标题行格式
      const expectedHeaders = ['用户名', '密码', '用户类型', '磁盘配额(MB)', '真实姓名', '学号/工号', '班级', '备注'];
      if (!this.validateHeaders(headers, expectedHeaders)) {
        throw new Error('Excel文件格式错误：标题行不匹配模板格式');
      }
      
      // 获取FTP服务管理器
      const ftpManager = FTPServiceManager.getInstance();
      const ftpServer = ftpManager.getFTPServer();
      
      if (!ftpServer) {
        throw new Error('FTP服务器未初始化');
      }
      
      // 逐行处理用户数据
      for (let i = 0; i < dataRows.length; i++) {
        const row = dataRows[i];
        const rowNumber = i + 2; // Excel行号（从1开始，加上标题行）
        
        try {
          // 解析用户数据
          const userData = this.parseUserData(row, headers);
          
          // 验证用户数据
          this.validateUserData(userData);
          
          // 创建FTP用户
          await ftpServer.createUser(
            userData.username,
            userData.password,
            userData.diskQuota
          );
          
          // 保存扩展用户信息到数据库
          await this.saveExtendedUserInfo(userData);
          
          result.successCount++;
          result.createdUsers.push({
            username: userData.username,
            userType: userData.userType,
            diskQuota: userData.diskQuota
          });
          
          logger.info(`用户导入成功: ${userData.username} (${userData.userType})`);
          
        } catch (error) {
          result.failedCount++;
          result.errors.push({
            row: rowNumber,
            username: row[0] || '未知',
            error: error.message
          });
          
          logger.warn(`用户导入失败 (第${rowNumber}行): ${error.message}`);
        }
      }
      
      result.success = result.successCount > 0;
      
      logger.info(`Excel导入完成: 成功${result.successCount}个，失败${result.failedCount}个`);
      
    } catch (error) {
      logger.error('Excel导入失败:', error);
      result.errors.push({
        row: 0,
        username: '系统',
        error: error.message
      });
    }
    
    return result;
  }
  
  /**
   * 从CSV文件导入用户
   */
  async importUsersFromCSV(filePath: string): Promise<ImportResult> {
    try {
      // 读取CSV文件内容
      const csvContent = await fs.readFile(filePath, 'utf-8');
      
      // 解析CSV数据
      const lines = csvContent.split('\n').filter(line => line.trim());
      if (lines.length < 2) {
        throw new Error('CSV文件格式错误：至少需要标题行和一行数据');
      }
      
      // 创建临时Excel文件
      const tempExcelPath = path.join(path.dirname(filePath), 'temp_import.xlsx');
      
      // 转换CSV为Excel格式
      const workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.aoa_to_sheet(
        lines.map(line => line.split(','))
      );
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Users');
      XLSX.writeFile(workbook, tempExcelPath);
      
      // 使用Excel导入功能
      const result = await this.importUsersFromExcel(tempExcelPath);
      
      // 清理临时文件
      try {
        await fs.unlink(tempExcelPath);
      } catch (error) {
        logger.warn('清理临时文件失败:', error);
      }
      
      return result;
      
    } catch (error) {
      logger.error('CSV导入失败:', error);
      return {
        success: false,
        totalRows: 0,
        successCount: 0,
        failedCount: 1,
        errors: [{
          row: 0,
          username: '系统',
          error: error.message
        }],
        createdUsers: []
      };
    }
  }
  
  /**
   * 验证标题行
   */
  private validateHeaders(headers: string[], expected: string[]): boolean {
    if (headers.length < expected.length) {
      return false;
    }
    
    for (let i = 0; i < expected.length; i++) {
      if (headers[i] !== expected[i]) {
        return false;
      }
    }
    
    return true;
  }
  
  /**
   * 解析用户数据
   */
  private parseUserData(row: any[], headers: string[]): ImportUserData {
    const data: any = {};
    
    // 将行数据映射到对象
    headers.forEach((header, index) => {
      data[header] = row[index];
    });
    
    return {
      username: String(data['用户名'] || '').trim(),
      password: String(data['密码'] || '').trim(),
      userType: String(data['用户类型'] || '').trim() as '教师' | '学生',
      diskQuota: parseInt(data['磁盘配额(MB)']) || 100,
      realName: String(data['真实姓名'] || '').trim(),
      studentId: String(data['学号/工号'] || '').trim(),
      className: String(data['班级'] || '').trim(),
      remark: String(data['备注'] || '').trim()
    };
  }
  
  /**
   * 验证用户数据
   */
  private validateUserData(userData: ImportUserData): void {
    if (!userData.username) {
      throw new Error('用户名不能为空');
    }
    
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(userData.username)) {
      throw new Error('用户名格式错误：只能包含字母、数字、下划线，长度3-20位');
    }
    
    if (!userData.password) {
      throw new Error('密码不能为空');
    }
    
    if (userData.password.length < 6) {
      throw new Error('密码长度不能少于6位');
    }
    
    if (!['教师', '学生'].includes(userData.userType)) {
      throw new Error('用户类型必须是"教师"或"学生"');
    }
    
    if (userData.diskQuota < 10 || userData.diskQuota > 10000) {
      throw new Error('磁盘配额必须在10MB-10000MB之间');
    }
  }
  
  /**
   * 保存扩展用户信息到数据库
   */
  private async saveExtendedUserInfo(userData: ImportUserData): Promise<void> {
    try {
      const db = DatabaseManager.getInstance().getSQLiteDatabase();
      
      // 保存到扩展用户信息表
      await db.run(`
        INSERT OR REPLACE INTO user_profiles (
          username, real_name, student_id, class_name, user_type, remark, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [
        userData.username,
        userData.realName || '',
        userData.studentId || '',
        userData.className || '',
        userData.userType,
        userData.remark || '',
        new Date().toISOString()
      ]);
      
    } catch (error) {
      logger.warn(`保存用户扩展信息失败 (${userData.username}):`, error);
      // 不抛出错误，因为FTP用户已创建成功
    }
  }
  
  /**
   * 生成导入模板
   */
  async generateTemplate(filePath: string, format: 'excel' | 'csv' = 'excel'): Promise<void> {
    const templateData = [
      ['用户名', '密码', '用户类型', '磁盘配额(MB)', '真实姓名', '学号/工号', '班级', '备注'],
      ['teacher01', 'teacher123', '教师', 1000, '张老师', 'T001', '计算机系', '主任教师'],
      ['teacher02', 'teacher123', '教师', 1000, '李老师', 'T002', '计算机系', '任课教师'],
      ['student01', 'student123', '学生', 100, '张三', 'S2024001', '计算机1班', '班长'],
      ['student02', 'student123', '学生', 100, '李四', 'S2024002', '计算机1班', '学习委员'],
      ['student03', 'student123', '学生', 100, '王五', 'S2024003', '计算机1班', '普通学生']
    ];
    
    if (format === 'excel') {
      const workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.aoa_to_sheet(templateData);
      
      // 设置列宽
      worksheet['!cols'] = [
        { width: 15 }, // 用户名
        { width: 15 }, // 密码
        { width: 10 }, // 用户类型
        { width: 15 }, // 磁盘配额
        { width: 15 }, // 真实姓名
        { width: 15 }, // 学号/工号
        { width: 15 }, // 班级
        { width: 20 }  // 备注
      ];
      
      XLSX.utils.book_append_sheet(workbook, worksheet, '用户导入模板');
      XLSX.writeFile(workbook, filePath);
      
    } else {
      // CSV格式
      const csvContent = templateData
        .map(row => row.join(','))
        .join('\n');
      
      await fs.writeFile(filePath, csvContent, 'utf-8');
    }
    
    logger.info(`导入模板已生成: ${filePath}`);
  }
  
  /**
   * 导出现有用户到Excel
   */
  async exportUsersToExcel(filePath: string): Promise<void> {
    try {
      const ftpManager = FTPServiceManager.getInstance();
      const ftpServer = ftpManager.getFTPServer();
      
      if (!ftpServer) {
        throw new Error('FTP服务器未初始化');
      }
      
      const users = ftpServer.getUsers();
      const db = DatabaseManager.getInstance().getSQLiteDatabase();
      
      // 获取扩展用户信息
      const profiles = await db.all('SELECT * FROM user_profiles');
      const profileMap = new Map(profiles.map(p => [p.username, p]));
      
      // 构建导出数据
      const exportData = [
        ['用户名', '用户类型', '磁盘配额(MB)', '已使用(MB)', '真实姓名', '学号/工号', '班级', '创建时间', '最后登录']
      ];
      
      users.forEach(user => {
        const profile = profileMap.get(user.username);
        exportData.push([
          user.username,
          profile?.user_type || (user.username.startsWith('teacher') ? '教师' : '学生'),
          user.diskQuota,
          Math.round(user.usedSpace),
          profile?.real_name || '',
          profile?.student_id || '',
          profile?.class_name || '',
          user.createdAt.toISOString().split('T')[0],
          user.lastLoginAt ? user.lastLoginAt.toISOString().split('T')[0] : '从未登录'
        ]);
      });
      
      // 创建Excel文件
      const workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.aoa_to_sheet(exportData);
      
      // 设置列宽
      worksheet['!cols'] = [
        { width: 15 }, { width: 10 }, { width: 15 }, { width: 15 },
        { width: 15 }, { width: 15 }, { width: 15 }, { width: 12 }, { width: 12 }
      ];
      
      XLSX.utils.book_append_sheet(workbook, worksheet, '用户列表');
      XLSX.writeFile(workbook, filePath);
      
      logger.info(`用户数据已导出: ${filePath}`);
      
    } catch (error) {
      logger.error('导出用户数据失败:', error);
      throw error;
    }
  }
}