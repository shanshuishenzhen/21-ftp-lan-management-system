// FTP服务器核心实现
import { EventEmitter } from 'events';
import * as net from 'net';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as crypto from 'crypto';
import { logger } from '@/utils';
import { DatabaseManager } from '@/database/connection';

export interface FTPUser {
  id: string;
  username: string;
  password: string;
  homeDirectory: string;
  permissions: string[];
  diskQuota: number; // MB
  usedSpace: number; // MB
  isActive: boolean;
  createdAt: Date;
  lastLoginAt?: Date;
}

export interface FTPSession {
  id: string;
  clientSocket: net.Socket;
  dataSocket?: net.Socket;
  user?: FTPUser;
  currentDirectory: string;
  isAuthenticated: boolean;
  isPassiveMode: boolean;
  dataPort?: number;
  transferMode: 'binary' | 'ascii';
  clientIP: string;
  connectedAt: Date;
  lastActivity: Date;
}

export interface FTPServerOptions {
  port?: number;
  maxConnections?: number;
  timeout?: number;
  baseDirectory?: string;
}

export class FTPServer extends EventEmitter {
  private server: net.Server;
  private sessions: Map<string, FTPSession> = new Map();
  private users: Map<string, FTPUser> = new Map();
  private port: number;
  private baseDirectory: string;
  private maxConnections: number;
  private timeout: number;
  private isRunning = false;

  constructor(options: FTPServerOptions = {}) {
    super();
    this.port = options.port || 21;
    this.maxConnections = options.maxConnections || 50;
    this.timeout = options.timeout || 300000; // 5分钟
    this.baseDirectory = path.resolve(options.baseDirectory || './ftp-data');
    this.server = net.createServer();
    this.setupServerEvents();
  }

  /**
   * 启动FTP服务器
   */
  async start(): Promise<void> {
    try {
      // 确保基础目录存在
      await fs.mkdir(this.baseDirectory, { recursive: true });
      
      // 加载用户数据
      await this.loadUsers();
      
      // 启动服务器 - 监听所有网络接口
      return new Promise((resolve, reject) => {
        this.server.listen(this.port, '0.0.0.0', () => {
          this.isRunning = true;
          logger.info(`FTP服务器启动成功，监听: 0.0.0.0:${this.port}`);
          this.emit('server-started', { port: this.port });
          resolve();
        });
        
        this.server.on('error', (error) => {
          logger.error('FTP服务器启动失败:', error);
          reject(error);
        });
      });
    } catch (error) {
      logger.error('FTP服务器初始化失败:', error);
      throw error;
    }
  }

  /**
   * 停止FTP服务器
   */
  async stop(): Promise<void> {
    return new Promise((resolve) => {
      // 关闭所有会话
      this.sessions.forEach(session => {
        session.clientSocket.destroy();
      });
      this.sessions.clear();

      this.server.close(() => {
        this.isRunning = false;
        logger.info('FTP服务器已停止');
        this.emit('server-stopped');
        resolve();
      });
    });
  }

  /**
   * 设置服务器事件
   */
  private setupServerEvents(): void {
    this.server.on('connection', (socket) => {
      this.handleNewConnection(socket);
    });

    this.server.on('error', (error) => {
      logger.error('FTP服务器错误:', error);
      this.emit('server-error', error);
    });
  }

  /**
   * 处理新连接
   */
  private handleNewConnection(socket: net.Socket): void {
    const sessionId = crypto.randomUUID();
    const clientIP = socket.remoteAddress || 'unknown';
    
    const session: FTPSession = {
      id: sessionId,
      clientSocket: socket,
      currentDirectory: '/',
      isAuthenticated: false,
      isPassiveMode: false,
      transferMode: 'binary',
      clientIP,
      connectedAt: new Date(),
      lastActivity: new Date()
    };

    this.sessions.set(sessionId, session);
    
    logger.info(`新FTP连接: ${clientIP} (${sessionId})`);
    this.emit('client-connected', {
      sessionId,
      clientIP,
      timestamp: session.connectedAt
    });

    // 发送欢迎消息
    this.sendResponse(session, 220, 'FTP服务器就绪');

    // 设置socket事件
    socket.on('data', (data) => {
      this.handleCommand(session, data.toString().trim());
    });

    socket.on('close', () => {
      this.handleDisconnection(session);
    });

    socket.on('error', (error) => {
      logger.error(`FTP会话错误 (${sessionId}):`, error);
      this.handleDisconnection(session);
    });

    // 设置超时
    socket.setTimeout(300000); // 5分钟超时
    socket.on('timeout', () => {
      this.sendResponse(session, 421, '连接超时');
      socket.destroy();
    });
  }

  /**
   * 处理客户端断开连接
   */
  private handleDisconnection(session: FTPSession): void {
    logger.info(`FTP连接断开: ${session.clientIP} (${session.id})`);
    
    if (session.dataSocket) {
      session.dataSocket.destroy();
    }
    
    this.sessions.delete(session.id);
    
    this.emit('client-disconnected', {
      sessionId: session.id,
      clientIP: session.clientIP,
      timestamp: new Date()
    });
  }

  /**
   * 处理FTP命令
   */
  private async handleCommand(session: FTPSession, command: string): Promise<void> {
    session.lastActivity = new Date();
    
    const [cmd, ...args] = command.split(' ');
    const cmdUpper = cmd.toUpperCase();
    const argument = args.join(' ');

    logger.debug(`FTP命令: ${cmdUpper} ${argument} (${session.id})`);

    try {
      switch (cmdUpper) {
        case 'USER':
          await this.handleUSER(session, argument);
          break;
        case 'PASS':
          await this.handlePASS(session, argument);
          break;
        case 'PWD':
          await this.handlePWD(session);
          break;
        case 'CWD':
          await this.handleCWD(session, argument);
          break;
        case 'LIST':
          await this.handleLIST(session, argument);
          break;
        case 'RETR':
          await this.handleRETR(session, argument);
          break;
        case 'STOR':
          await this.handleSTOR(session, argument);
          break;
        case 'DELE':
          await this.handleDELE(session, argument);
          break;
        case 'MKD':
          await this.handleMKD(session, argument);
          break;
        case 'RMD':
          await this.handleRMD(session, argument);
          break;
        case 'PASV':
          await this.handlePASV(session);
          break;
        case 'PORT':
          await this.handlePORT(session, argument);
          break;
        case 'TYPE':
          await this.handleTYPE(session, argument);
          break;
        case 'QUIT':
          await this.handleQUIT(session);
          break;
        case 'SYST':
          this.sendResponse(session, 215, 'UNIX Type: L8');
          break;
        case 'NOOP':
          this.sendResponse(session, 200, 'NOOP命令成功');
          break;
        default:
          this.sendResponse(session, 502, `命令 '${cmdUpper}' 未实现`);
      }
    } catch (error) {
      logger.error(`处理FTP命令失败 (${session.id}):`, error);
      this.sendResponse(session, 550, '命令执行失败');
    }
  }

  /**
   * 处理USER命令
   */
  private async handleUSER(session: FTPSession, username: string): Promise<void> {
    if (!username) {
      this.sendResponse(session, 501, '用户名不能为空');
      return;
    }

    session.user = this.users.get(username);
    if (session.user) {
      this.sendResponse(session, 331, `用户 ${username} 需要密码`);
    } else {
      this.sendResponse(session, 530, '用户不存在');
    }
  }

  /**
   * 处理PASS命令
   */
  private async handlePASS(session: FTPSession, password: string): Promise<void> {
    if (!session.user) {
      this.sendResponse(session, 503, '请先输入用户名');
      return;
    }

    if (!session.user.isActive) {
      this.sendResponse(session, 530, '用户账户已被禁用');
      return;
    }

    const hashedPassword = this.hashPassword(password);
    if (session.user.password === hashedPassword) {
      session.isAuthenticated = true;
      session.currentDirectory = '/';
      session.user.lastLoginAt = new Date();
      
      // 更新数据库中的最后登录时间
      await this.updateUserLastLogin(session.user.id);
      
      this.sendResponse(session, 230, `用户 ${session.user.username} 登录成功`);
      
      this.emit('client-authenticated', {
        sessionId: session.id,
        username: session.user.username,
        timestamp: new Date()
      });
      
      logger.info(`用户认证成功: ${session.user.username} (${session.id})`);
    } else {
      this.sendResponse(session, 530, '用户名或密码错误');
      
      this.emit('authentication-failed', {
        sessionId: session.id,
        username: session.user.username,
        reason: '密码错误',
        timestamp: new Date()
      });
    }
  }

  /**
   * 处理PWD命令
   */
  private async handlePWD(session: FTPSession): Promise<void> {
    if (!this.checkAuthentication(session)) return;
    
    this.sendResponse(session, 257, `"${session.currentDirectory}" 是当前目录`);
  }

  /**
   * 处理CWD命令
   */
  private async handleCWD(session: FTPSession, directory: string): Promise<void> {
    if (!this.checkAuthentication(session)) return;
    
    const newPath = this.resolvePath(session.currentDirectory, directory);
    const realPath = this.getRealPath(session.user!, newPath);
    
    try {
      const stats = await fs.stat(realPath);
      if (stats.isDirectory()) {
        session.currentDirectory = newPath;
        this.sendResponse(session, 250, `目录已更改为 ${newPath}`);
      } else {
        this.sendResponse(session, 550, '不是目录');
      }
    } catch (error) {
      this.sendResponse(session, 550, '目录不存在');
    }
  }

  /**
   * 处理LIST命令
   */
  private async handleLIST(session: FTPSession, path?: string): Promise<void> {
    if (!this.checkAuthentication(session)) return;
    
    const listPath = path ? this.resolvePath(session.currentDirectory, path) : session.currentDirectory;
    const realPath = this.getRealPath(session.user!, listPath);
    
    try {
      const files = await fs.readdir(realPath);
      const fileList: string[] = [];
      
      for (const file of files) {
        const filePath = path.join(realPath, file);
        const stats = await fs.stat(filePath);
        const permissions = stats.isDirectory() ? 'drwxr-xr-x' : '-rw-r--r--';
        const size = stats.size;
        const date = stats.mtime.toDateString();
        
        fileList.push(`${permissions} 1 owner group ${size} ${date} ${file}`);
      }
      
      this.sendResponse(session, 150, '开始传输目录列表');
      
      if (session.dataSocket) {
        session.dataSocket.write(fileList.join('\r\n') + '\r\n');
        session.dataSocket.end();
        session.dataSocket = undefined;
      }
      
      this.sendResponse(session, 226, '目录列表传输完成');
    } catch (error) {
      this.sendResponse(session, 550, '无法读取目录');
    }
  }

  /**
   * 处理RETR命令（下载文件）
   */
  private async handleRETR(session: FTPSession, filename: string): Promise<void> {
    if (!this.checkAuthentication(session)) return;
    
    const filePath = this.resolvePath(session.currentDirectory, filename);
    const realPath = this.getRealPath(session.user!, filePath);
    
    try {
      const stats = await fs.stat(realPath);
      if (!stats.isFile()) {
        this.sendResponse(session, 550, '不是文件');
        return;
      }
      
      this.sendResponse(session, 150, `开始传输文件 ${filename} (${stats.size} 字节)`);
      
      this.emit('transfer-started', {
        sessionId: session.id,
        fileName: filename,
        fileSize: stats.size,
        direction: 'download',
        timestamp: new Date()
      });
      
      const startTime = Date.now();
      const fileData = await fs.readFile(realPath);
      
      if (session.dataSocket) {
        session.dataSocket.write(fileData);
        session.dataSocket.end();
        session.dataSocket = undefined;
      }
      
      const duration = Date.now() - startTime;
      
      this.sendResponse(session, 226, '文件传输完成');
      
      this.emit('transfer-completed', {
        sessionId: session.id,
        fileName: filename,
        fileSize: stats.size,
        direction: 'download',
        duration,
        timestamp: new Date()
      });
      
    } catch (error) {
      this.sendResponse(session, 550, '文件传输失败');
      
      this.emit('transfer-failed', {
        sessionId: session.id,
        fileName: filename,
        direction: 'download',
        error: error.message,
        timestamp: new Date()
      });
    }
  }

  /**
   * 处理STOR命令（上传文件）
   */
  private async handleSTOR(session: FTPSession, filename: string): Promise<void> {
    if (!this.checkAuthentication(session)) return;
    
    const filePath = this.resolvePath(session.currentDirectory, filename);
    const realPath = this.getRealPath(session.user!, filePath);
    
    // 检查磁盘配额
    if (!await this.checkDiskQuota(session.user!, 0)) {
      this.sendResponse(session, 552, '磁盘配额不足');
      return;
    }
    
    this.sendResponse(session, 150, `准备接收文件 ${filename}`);
    
    this.emit('transfer-started', {
      sessionId: session.id,
      fileName: filename,
      fileSize: 0, // 上传时不知道文件大小
      direction: 'upload',
      timestamp: new Date()
    });
    
    const startTime = Date.now();
    let fileSize = 0;
    
    if (session.dataSocket) {
      const chunks: Buffer[] = [];
      
      session.dataSocket.on('data', (chunk) => {
        chunks.push(chunk);
        fileSize += chunk.length;
      });
      
      session.dataSocket.on('end', async () => {
        try {
          const fileData = Buffer.concat(chunks);
          await fs.writeFile(realPath, fileData);
          
          // 更新用户使用空间
          await this.updateUserDiskUsage(session.user!.id, fileSize);
          
          const duration = Date.now() - startTime;
          
          this.sendResponse(session, 226, '文件上传完成');
          
          this.emit('transfer-completed', {
            sessionId: session.id,
            fileName: filename,
            fileSize,
            direction: 'upload',
            duration,
            timestamp: new Date()
          });
          
        } catch (error) {
          this.sendResponse(session, 550, '文件保存失败');
          
          this.emit('transfer-failed', {
            sessionId: session.id,
            fileName: filename,
            direction: 'upload',
            error: error.message,
            timestamp: new Date()
          });
        }
        
        session.dataSocket = undefined;
      });
      
      session.dataSocket.on('error', (error) => {
        this.sendResponse(session, 550, '文件传输失败');
        
        this.emit('transfer-failed', {
          sessionId: session.id,
          fileName: filename,
          direction: 'upload',
          error: error.message,
          timestamp: new Date()
        });
      });
    }
  }

  /**
   * 处理DELE命令（删除文件）
   */
  private async handleDELE(session: FTPSession, filename: string): Promise<void> {
    if (!this.checkAuthentication(session)) return;
    
    const filePath = this.resolvePath(session.currentDirectory, filename);
    const realPath = this.getRealPath(session.user!, filePath);
    
    try {
      const stats = await fs.stat(realPath);
      await fs.unlink(realPath);
      
      // 更新用户使用空间
      await this.updateUserDiskUsage(session.user!.id, -stats.size);
      
      this.sendResponse(session, 250, `文件 ${filename} 已删除`);
    } catch (error) {
      this.sendResponse(session, 550, '删除文件失败');
    }
  }

  /**
   * 处理MKD命令（创建目录）
   */
  private async handleMKD(session: FTPSession, dirname: string): Promise<void> {
    if (!this.checkAuthentication(session)) return;
    
    const dirPath = this.resolvePath(session.currentDirectory, dirname);
    const realPath = this.getRealPath(session.user!, dirPath);
    
    try {
      await fs.mkdir(realPath, { recursive: true });
      this.sendResponse(session, 257, `目录 "${dirPath}" 已创建`);
    } catch (error) {
      this.sendResponse(session, 550, '创建目录失败');
    }
  }

  /**
   * 处理RMD命令（删除目录）
   */
  private async handleRMD(session: FTPSession, dirname: string): Promise<void> {
    if (!this.checkAuthentication(session)) return;
    
    const dirPath = this.resolvePath(session.currentDirectory, dirname);
    const realPath = this.getRealPath(session.user!, dirPath);
    
    try {
      await fs.rmdir(realPath);
      this.sendResponse(session, 250, `目录 ${dirname} 已删除`);
    } catch (error) {
      this.sendResponse(session, 550, '删除目录失败');
    }
  }

  /**
   * 处理PASV命令（被动模式）
   */
  private async handlePASV(session: FTPSession): Promise<void> {
    if (!this.checkAuthentication(session)) return;
    
    const dataServer = net.createServer();
    
    dataServer.listen(0, () => {
      const address = dataServer.address() as net.AddressInfo;
      const port = address.port;
      
      session.dataPort = port;
      session.isPassiveMode = true;
      
      const ip = '127.0.0.1'; // 本地IP
      const ipParts = ip.split('.');
      const portHigh = Math.floor(port / 256);
      const portLow = port % 256;
      
      this.sendResponse(session, 227, 
        `进入被动模式 (${ipParts.join(',')},${portHigh},${portLow})`);
      
      dataServer.once('connection', (dataSocket) => {
        session.dataSocket = dataSocket;
        dataServer.close();
      });
    });
  }

  /**
   * 处理PORT命令（主动模式）
   */
  private async handlePORT(session: FTPSession, portInfo: string): Promise<void> {
    if (!this.checkAuthentication(session)) return;
    
    const parts = portInfo.split(',');
    if (parts.length !== 6) {
      this.sendResponse(session, 501, 'PORT命令格式错误');
      return;
    }
    
    const ip = parts.slice(0, 4).join('.');
    const port = parseInt(parts[4]) * 256 + parseInt(parts[5]);
    
    session.isPassiveMode = false;
    session.dataPort = port;
    
    this.sendResponse(session, 200, 'PORT命令成功');
  }

  /**
   * 处理TYPE命令
   */
  private async handleTYPE(session: FTPSession, type: string): Promise<void> {
    if (!this.checkAuthentication(session)) return;
    
    const typeUpper = type.toUpperCase();
    if (typeUpper === 'I' || typeUpper === 'BINARY') {
      session.transferMode = 'binary';
      this.sendResponse(session, 200, '传输模式设置为二进制');
    } else if (typeUpper === 'A' || typeUpper === 'ASCII') {
      session.transferMode = 'ascii';
      this.sendResponse(session, 200, '传输模式设置为ASCII');
    } else {
      this.sendResponse(session, 504, '不支持的传输模式');
    }
  }

  /**
   * 处理QUIT命令
   */
  private async handleQUIT(session: FTPSession): Promise<void> {
    this.sendResponse(session, 221, '再见');
    session.clientSocket.end();
  }

  /**
   * 发送响应
   */
  private sendResponse(session: FTPSession, code: number, message: string): void {
    const response = `${code} ${message}\r\n`;
    session.clientSocket.write(response);
    logger.debug(`FTP响应: ${code} ${message} (${session.id})`);
  }

  /**
   * 检查用户认证
   */
  private checkAuthentication(session: FTPSession): boolean {
    if (!session.isAuthenticated) {
      this.sendResponse(session, 530, '请先登录');
      return false;
    }
    return true;
  }

  /**
   * 解析路径
   */
  private resolvePath(currentPath: string, relativePath: string): string {
    if (relativePath.startsWith('/')) {
      return path.posix.normalize(relativePath);
    }
    return path.posix.normalize(path.posix.join(currentPath, relativePath));
  }

  /**
   * 获取真实文件系统路径
   */
  private getRealPath(user: FTPUser, virtualPath: string): string {
    const userDir = path.join(this.baseDirectory, user.homeDirectory);
    const safePath = path.normalize(path.join(userDir, virtualPath));
    
    // 确保路径在用户目录内
    if (!safePath.startsWith(userDir)) {
      throw new Error('路径访问被拒绝');
    }
    
    return safePath;
  }

  /**
   * 密码哈希
   */
  private hashPassword(password: string): string {
    return crypto.createHash('sha256').update(password).digest('hex');
  }

  /**
   * 检查磁盘配额
   */
  private async checkDiskQuota(user: FTPUser, additionalSize: number): Promise<boolean> {
    const totalSize = user.usedSpace + (additionalSize / 1024 / 1024); // 转换为MB
    return totalSize <= user.diskQuota;
  }

  /**
   * 更新用户磁盘使用量
   */
  private async updateUserDiskUsage(userId: string, sizeChange: number): Promise<void> {
    const user = Array.from(this.users.values()).find(u => u.id === userId);
    if (user) {
      user.usedSpace += sizeChange / 1024 / 1024; // 转换为MB
      user.usedSpace = Math.max(0, user.usedSpace); // 确保不为负数
      
      // 更新数据库
      const db = DatabaseManager.getInstance().getSQLiteDatabase();
      await db.run(
        'UPDATE ftp_users SET used_space = ? WHERE id = ?',
        [user.usedSpace, userId]
      );
    }
  }

  /**
   * 更新用户最后登录时间
   */
  private async updateUserLastLogin(userId: string): Promise<void> {
    const db = DatabaseManager.getInstance().getSQLiteDatabase();
    await db.run(
      'UPDATE ftp_users SET last_login_at = ? WHERE id = ?',
      [new Date().toISOString(), userId]
    );
  }

  /**
   * 加载用户数据
   */
  private async loadUsers(): Promise<void> {
    try {
      const db = DatabaseManager.getInstance().getSQLiteDatabase();
      const rows = await db.all('SELECT * FROM ftp_users WHERE is_active = 1');
      
      this.users.clear();
      for (const row of rows) {
        const user: FTPUser = {
          id: row.id,
          username: row.username,
          password: row.password,
          homeDirectory: row.home_directory,
          permissions: JSON.parse(row.permissions || '[]'),
          diskQuota: row.disk_quota,
          usedSpace: row.used_space,
          isActive: row.is_active === 1,
          createdAt: new Date(row.created_at),
          lastLoginAt: row.last_login_at ? new Date(row.last_login_at) : undefined
        };
        
        this.users.set(user.username, user);
        
        // 确保用户目录存在
        const userDir = path.join(this.baseDirectory, user.homeDirectory);
        await fs.mkdir(userDir, { recursive: true });
      }
      
      logger.info(`已加载 ${this.users.size} 个FTP用户`);
    } catch (error) {
      logger.error('加载FTP用户失败:', error);
    }
  }

  /**
   * 创建新用户
   */
  async createUser(
    username: string, 
    password: string, 
    diskQuota: number = 100
  ): Promise<FTPUser> {
    const userId = crypto.randomUUID();
    const hashedPassword = this.hashPassword(password);
    const homeDirectory = `users/${username}`;
    
    const user: FTPUser = {
      id: userId,
      username,
      password: hashedPassword,
      homeDirectory,
      permissions: ['read', 'write', 'delete'],
      diskQuota,
      usedSpace: 0,
      isActive: true,
      createdAt: new Date()
    };
    
    // 保存到数据库
    const db = DatabaseManager.getInstance().getSQLiteDatabase();
    await db.run(`
      INSERT INTO ftp_users (
        id, username, password, home_directory, permissions, 
        disk_quota, used_space, is_active, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      userId, username, hashedPassword, homeDirectory,
      JSON.stringify(user.permissions), diskQuota, 0, 1,
      user.createdAt.toISOString()
    ]);
    
    // 创建用户目录
    const userDir = path.join(this.baseDirectory, homeDirectory);
    await fs.mkdir(userDir, { recursive: true });
    
    this.users.set(username, user);
    
    logger.info(`创建FTP用户: ${username}`);
    return user;
  }

  /**
   * 获取服务器状态
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      port: this.port,
      totalConnections: this.sessions.size,
      authenticatedConnections: Array.from(this.sessions.values())
        .filter(s => s.isAuthenticated).length,
      totalUsers: this.users.size,
      baseDirectory: this.baseDirectory
    };
  }

  /**
   * 获取所有会话
   */
  getSessions(): FTPSession[] {
    return Array.from(this.sessions.values());
  }

  /**
   * 获取所有用户
   */
  getUsers(): FTPUser[] {
    return Array.from(this.users.values());
  }

  /**
   * 获取服务器统计信息
   */
  getStats() {
    return {
      isRunning: this.isRunning,
      port: this.port,
      totalConnections: this.sessions.size,
      authenticatedConnections: Array.from(this.sessions.values())
        .filter(s => s.isAuthenticated).length,
      totalUsers: this.users.size,
      maxConnections: this.maxConnections,
      baseDirectory: this.baseDirectory
    };
  }
}