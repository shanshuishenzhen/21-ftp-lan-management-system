// 创建默认用户脚本
import { DatabaseManager } from '../database/connection';
import { FTPServiceManager } from '../ftp';
import { logger } from '../utils';
import * as crypto from 'crypto';

/**
 * 创建默认用户账户
 */
export async function createDefaultUsers(): Promise<void> {
  try {
    // 初始化数据库
    await DatabaseManager.getInstance().initializeSQLite();
    
    // 初始化FTP服务
    const ftpManager = FTPServiceManager.getInstance();
    await ftpManager.initialize();
    
    const ftpServer = ftpManager.getFTPServer();
    if (!ftpServer) {
      throw new Error('FTP服务器未初始化');
    }
    
    logger.info('开始创建默认用户账户...');
    
    // 创建教师账户
    try {
      await ftpServer.createUser('teacher', 'teacher123', 1000); // 1GB配额
      logger.info('教师账户创建成功: teacher');
    } catch (error) {
      logger.warn('教师账户可能已存在:', error.message);
    }
    
    // 创建学生账户
    const studentCount = 25;
    let successCount = 0;
    
    for (let i = 1; i <= studentCount; i++) {
      const studentId = `student${i.toString().padStart(2, '0')}`;
      try {
        await ftpServer.createUser(studentId, 'student123', 100); // 100MB配额
        successCount++;
        logger.info(`学生账户创建成功: ${studentId}`);
      } catch (error) {
        logger.warn(`学生账户 ${studentId} 可能已存在:`, error.message);
      }
    }
    
    logger.info(`用户创建完成! 成功创建 ${successCount} 个学生账户`);
    
    // 显示账户信息
    console.log('\n========================================');
    console.log('           默认账户信息');
    console.log('========================================');
    console.log('教师账户:');
    console.log('  用户名: teacher');
    console.log('  密码: teacher123');
    console.log('  配额: 1000MB (1GB)');
    console.log('');
    console.log('学生账户:');
    console.log('  用户名: student01 - student25');
    console.log('  密码: student123');
    console.log('  配额: 100MB');
    console.log('========================================\n');
    
  } catch (error) {
    logger.error('创建默认用户失败:', error);
    throw error;
  }
}

/**
 * 创建自定义用户
 */
export async function createCustomUser(
  username: string,
  password: string,
  quota: number = 100
): Promise<void> {
  try {
    const ftpManager = FTPServiceManager.getInstance();
    const ftpServer = ftpManager.getFTPServer();
    
    if (!ftpServer) {
      throw new Error('FTP服务器未初始化');
    }
    
    await ftpServer.createUser(username, password, quota);
    logger.info(`自定义用户创建成功: ${username} (配额: ${quota}MB)`);
    
  } catch (error) {
    logger.error(`创建用户 ${username} 失败:`, error);
    throw error;
  }
}

/**
 * 批量创建学生账户
 */
export async function createStudentBatch(
  prefix: string = 'student',
  count: number = 25,
  password: string = 'student123',
  quota: number = 100
): Promise<void> {
  try {
    const ftpManager = FTPServiceManager.getInstance();
    const ftpServer = ftpManager.getFTPServer();
    
    if (!ftpServer) {
      throw new Error('FTP服务器未初始化');
    }
    
    logger.info(`开始批量创建 ${count} 个学生账户...`);
    
    let successCount = 0;
    for (let i = 1; i <= count; i++) {
      const username = `${prefix}${i.toString().padStart(2, '0')}`;
      try {
        await ftpServer.createUser(username, password, quota);
        successCount++;
        logger.info(`学生账户创建成功: ${username}`);
      } catch (error) {
        logger.warn(`学生账户 ${username} 创建失败:`, error.message);
      }
    }
    
    logger.info(`批量创建完成! 成功创建 ${successCount}/${count} 个学生账户`);
    
  } catch (error) {
    logger.error('批量创建学生账户失败:', error);
    throw error;
  }
}

// 如果直接运行此脚本
if (require.main === module) {
  createDefaultUsers()
    .then(() => {
      console.log('用户创建脚本执行完成');
      process.exit(0);
    })
    .catch((error) => {
      console.error('用户创建脚本执行失败:', error);
      process.exit(1);
    });
}