// 控制器工厂 - 延迟初始化控制器以避免数据库初始化顺序问题
import { AuthController } from '@/controllers/auth.controller';
import { UserController } from '@/controllers/user.controller';
import { FileController } from '@/controllers/file.controller';
import { ClientController } from '@/controllers/client.controller';
import { SoftwareController } from '@/controllers/software.controller';
import { MonitorController } from '@/controllers/monitor.controller';
import { LogController } from '@/controllers/log.controller';

export class ControllerFactory {
  private static controllers = new Map<string, any>();

  static getAuthController(): AuthController {
    if (!this.controllers.has('auth')) {
      this.controllers.set('auth', new AuthController());
    }
    return this.controllers.get('auth');
  }

  static getUserController(): UserController {
    if (!this.controllers.has('user')) {
      this.controllers.set('user', new UserController());
    }
    return this.controllers.get('user');
  }

  static getFileController(): FileController {
    if (!this.controllers.has('file')) {
      this.controllers.set('file', new FileController());
    }
    return this.controllers.get('file');
  }

  static getClientController(): ClientController {
    if (!this.controllers.has('client')) {
      this.controllers.set('client', new ClientController());
    }
    return this.controllers.get('client');
  }

  static getSoftwareController(): SoftwareController {
    if (!this.controllers.has('software')) {
      this.controllers.set('software', new SoftwareController());
    }
    return this.controllers.get('software');
  }

  static getMonitorController(): MonitorController {
    if (!this.controllers.has('monitor')) {
      this.controllers.set('monitor', new MonitorController());
    }
    return this.controllers.get('monitor');
  }

  static getLogController(): LogController {
    if (!this.controllers.has('log')) {
      this.controllers.set('log', new LogController());
    }
    return this.controllers.get('log');
  }
}