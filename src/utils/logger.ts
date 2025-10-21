// 简单的日志工具
import * as fs from 'fs';
import * as path from 'path';

export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3
}

class Logger {
  private logLevel: LogLevel = LogLevel.INFO;
  private logDir: string = './logs';

  constructor() {
    // 确保日志目录存在
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  private formatMessage(level: string, message: string, data?: any): string {
    const timestamp = new Date().toISOString();
    const dataStr = data ? ` ${JSON.stringify(data)}` : '';
    return `[${timestamp}] [${level}] ${message}${dataStr}`;
  }

  private writeToFile(level: string, message: string): void {
    const logFile = path.join(this.logDir, `${new Date().toISOString().split('T')[0]}.log`);
    const logEntry = this.formatMessage(level, message) + '\n';
    
    try {
      fs.appendFileSync(logFile, logEntry);
    } catch (error) {
      console.error('写入日志文件失败:', error);
    }
  }

  debug(message: string, data?: any): void {
    if (this.logLevel <= LogLevel.DEBUG) {
      const formatted = this.formatMessage('DEBUG', message, data);
      console.log('\x1b[36m%s\x1b[0m', formatted); // 青色
      this.writeToFile('DEBUG', message);
    }
  }

  info(message: string, data?: any): void {
    if (this.logLevel <= LogLevel.INFO) {
      const formatted = this.formatMessage('INFO', message, data);
      console.log('\x1b[32m%s\x1b[0m', formatted); // 绿色
      this.writeToFile('INFO', message);
    }
  }

  warn(message: string, data?: any): void {
    if (this.logLevel <= LogLevel.WARN) {
      const formatted = this.formatMessage('WARN', message, data);
      console.log('\x1b[33m%s\x1b[0m', formatted); // 黄色
      this.writeToFile('WARN', message);
    }
  }

  error(message: string, data?: any): void {
    if (this.logLevel <= LogLevel.ERROR) {
      const formatted = this.formatMessage('ERROR', message, data);
      console.log('\x1b[31m%s\x1b[0m', formatted); // 红色
      this.writeToFile('ERROR', message);
    }
  }

  setLevel(level: LogLevel): void {
    this.logLevel = level;
  }
}

export const logger = new Logger();