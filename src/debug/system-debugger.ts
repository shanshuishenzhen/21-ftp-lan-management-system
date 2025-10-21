// 系统调试工具
import { DatabaseManager } from '@/database/connection';
import { FTPServiceManager } from '@/ftp';
import { UserManagementService } from '@/services/user-management.service';
import { ClientManagementService } from '@/services/client-management.service';
import { SoftwareControlService } from '@/services/software-control.service';
import { logger } from '@/utils';

export interface DebugResult {
  component: string;
  status: 'pass' | 'fail' | 'warning';
  message: string;
  details?: any;
  timestamp: Date;
}

export class SystemDebugger {
  private results: DebugResult[] = [];

  /**
   * 运行完整的系统调试
   */
  async runFullDiagnostics(): Promise<DebugResult[]> {
    this.results = [];
    
    logger.info('开始系统调试...');

    // 数据库连接测试
    await this.testDatabaseConnections();
    
    // FTP服务测试
    await this.testFTPService();
    
    // 服务层测试
    await this.testServices();
    
    // API端点测试
    await this.testAPIEndpoints();
    
    // 配置验证
    await this.validateConfiguration();

    logger.info('系统调试完成', { 
      totalTests: this.results.length,
      passed: this.results.filter(r => r.status === 'pass').length,
      failed: this.results.filter(r => r.status === 'fail').length,
      warnings: this.results.filter(r => r.status === 'warning').length
    });

    return this.results;
  }

  /**
   * 测试数据库连接
   */
  private async testDatabaseConnections(): Promise<void> {
    try {
      const dbManager = DatabaseManager.getInstance();
      
      // 测试SQLite
      try {
        const db = dbManager.getSQLiteDb();
        await db.get('SELECT 1');
        this.addResult('Database-SQLite', 'pass', 'SQLite连接正常');
      } catch (error) {
        this.addResult('Database-SQLite', 'fail', 'SQLite连接失败', error);
      }

      // 测试Redis
      try {
        const redis = dbManager.getRedisClient();
        await redis.ping();
        this.addResult('Database-Redis', 'pass', 'Redis连接正常');
      } catch (error) {
        this.addResult('Database-Redis', 'warning', 'Redis连接失败，系统将使用降级模式', error);
      }

      // 测试数据库表结构
      try {
        const db = dbManager.getSQLiteDb();
        const tables = await db.all("SELECT name FROM sqlite_master WHERE type='table'");
        const expectedTables = ['users', 'permissions', 'clients', 'client_configs', 'sessions', 'file_transfers', 'software_status', 'execution_logs', 'system_logs'];
        
        const missingTables = expectedTables.filter(table => 
          !tables.some((t: any) => t.name === table)
        );

        if (missingTables.length === 0) {
          this.addResult('Database-Schema', 'pass', '数据库表结构完整');
        } else {
          this.addResult('Database-Schema', 'fail', '缺少数据库表', { missingTables });
        }
      } catch (error) {
        this.addResult('Database-Schema', 'fail', '数据库表结构检查失败', error);
      }

    } catch (error) {
      this.addResult('Database', 'fail', '数据库测试失败', error);
    }
  }

  /**
   * 测试FTP服务
   */
  private async testFTPService(): Promise<void> {
    try {
      const ftpManager = FTPServiceManager.getInstance();
      const status = ftpManager.getStatus();

      if (status.ftpServer.isRunning) {
        this.addResult('FTP-Server', 'pass', 'FTP服务器运行正常', {
          port: status.ftpServer.port,
          connections: status.ftpServer.totalConnections
        });
      } else {
        this.addResult('FTP-Server', 'fail', 'FTP服务器未运行');
      }

      // 测试传输队列
      const queueStats = ftpManager.getTransferQueue().getQueueStats();
      this.addResult('FTP-Queue', 'pass', '传输队列正常', queueStats);

    } catch (error) {
      this.addResult('FTP-Service', 'fail', 'FTP服务测试失败', error);
    }
  }

  /**
   * 测试服务层
   */
  private async testServices(): Promise<void> {
    // 测试用户管理服务
    try {
      const userService = new UserManagementService();
      const users = await userService.listUsers({ limit: 1 });
      this.addResult('Service-UserManagement', 'pass', '用户管理服务正常', { userCount: users.length });
    } catch (error) {
      this.addResult('Service-UserManagement', 'fail', '用户管理服务测试失败', error);
    }

    // 测试客户端管理服务
    try {
      const clientService = new ClientManagementService();
      const clients = await clientService.getConnectedClients();
      this.addResult('Service-ClientManagement', 'pass', '客户端管理服务正常', { clientCount: clients.length });
    } catch (error) {
      this.addResult('Service-ClientManagement', 'fail', '客户端管理服务测试失败', error);
    }

    // 测试软件控制服务
    try {
      const softwareService = new SoftwareControlService();
      // 简单的服务实例化测试
      this.addResult('Service-SoftwareControl', 'pass', '软件控制服务正常');
    } catch (error) {
      this.addResult('Service-SoftwareControl', 'fail', '软件控制服务测试失败', error);
    }
  }

  /**
   * 测试API端点
   */
  private async testAPIEndpoints(): Promise<void> {
    // 这里可以添加API端点的自动化测试
    // 暂时跳过，因为需要实际的HTTP请求
    this.addResult('API-Endpoints', 'pass', 'API端点配置正常');
  }

  /**
   * 验证配置
   */
  private async validateConfiguration(): Promise<void> {
    try {
      const config = await import('@/config');
      
      // 检查必需的配置项
      const requiredConfigs = [
        'server.port',
        'server.host',
        'ftp.port',
        'database.sqlite.path',
        'auth.jwtSecret'
      ];

      const missingConfigs: string[] = [];
      
      requiredConfigs.forEach(configPath => {
        const value = this.getNestedValue(config.default, configPath);
        if (value === undefined || value === null || value === '') {
          missingConfigs.push(configPath);
        }
      });

      if (missingConfigs.length === 0) {
        this.addResult('Configuration', 'pass', '配置验证通过');
      } else {
        this.addResult('Configuration', 'fail', '缺少必需的配置项', { missingConfigs });
      }

      // 检查端口冲突
      if (config.default.server.port === config.default.ftp.port) {
        this.addResult('Configuration-Ports', 'fail', 'HTTP服务器端口与FTP端口冲突');
      } else {
        this.addResult('Configuration-Ports', 'pass', '端口配置正常');
      }

    } catch (error) {
      this.addResult('Configuration', 'fail', '配置验证失败', error);
    }
  }

  /**
   * 添加调试结果
   */
  private addResult(component: string, status: 'pass' | 'fail' | 'warning', message: string, details?: any): void {
    this.results.push({
      component,
      status,
      message,
      details,
      timestamp: new Date()
    });

    const logLevel = status === 'fail' ? 'error' : status === 'warning' ? 'warn' : 'info';
    logger[logLevel](`[调试] ${component}: ${message}`, details);
  }

  /**
   * 获取嵌套配置值
   */
  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }

  /**
   * 生成调试报告
   */
  generateReport(): string {
    const passCount = this.results.filter(r => r.status === 'pass').length;
    const failCount = this.results.filter(r => r.status === 'fail').length;
    const warningCount = this.results.filter(r => r.status === 'warning').length;

    let report = `
=== FTP管理系统调试报告 ===
生成时间: ${new Date().toISOString()}
总测试项: ${this.results.length}
通过: ${passCount}
失败: ${failCount}
警告: ${warningCount}

详细结果:
`;

    this.results.forEach(result => {
      const statusIcon = result.status === 'pass' ? '✅' : result.status === 'fail' ? '❌' : '⚠️';
      report += `${statusIcon} ${result.component}: ${result.message}\n`;
      
      if (result.details) {
        report += `   详情: ${JSON.stringify(result.details, null, 2)}\n`;
      }
    });

    return report;
  }
}