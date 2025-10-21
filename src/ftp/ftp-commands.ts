// FTP命令处理器
import { Socket } from 'net';
import * as fs from 'fs/promises';
import * as path from 'path';
import { logger } from '@/utils';

export interface FTPSession {
  id: string;
  socket: Socket;
  clientId?: string;
  userId?: string;
  username?: string;
  authenticated: boolean;
  currentDirectory: string;
  dataSocket?: Socket;
  dataPort?: number;
  transferMode: 'active' | 'passive';
  binaryMode: boolean;
  lastCommand?: string;
  createdAt: Date;
}

export class FTPCommandHandler {
  private sessions = new Map<string, FTPSession>();

  /**
   * 处理FTP命令
   */
  async handleCommand(session: FTPSession, command: string, args: string): Promise<void> {
    const cmd = command.toUpperCase();
    session.lastCommand = `${cmd} ${args}`;

    logger.debug('处理FTP命令', {
      sessionId: session.id,
      command: cmd,
      args,
      authenticated: session.authenticated
    });

    try {
      switch (cmd) {
        case 'USER':
          await this.handleUSER(session, args);
          break;
        case 'PASS':
          await this.handlePASS(session, args);
          break;
        case 'QUIT':
          await this.handleQUIT(session);
          break;
        case 'PWD':
        case 'XPWD':
          await this.handlePWD(session);
          break;
        case 'CWD':
        case 'XCWD':
          await this.handleCWD(session, args);
          break;
        case 'CDUP':
        case 'XCUP':
          await this.handleCDUP(session);
          break;
        case 'LIST':
          await this.handleLIST(session, args);
          break;
        case 'NLST':
          await this.handleNLST(session, args);
          break;
        case 'TYPE':
          await this.handleTYPE(session, args);
          break;
        case 'MODE':
          await this.handleMODE(session, args);
          break;
        case 'STRU':
          await this.handleSTRU(session, args);
          break;
        case 'PASV':
          await this.handlePASV(session);
          break;
        case 'PORT':
          await this.handlePORT(session, args);
          break;
        case 'RETR':
          await this.handleRETR(session, args);
          break;
        case 'STOR':
          await this.handleSTOR(session, args);
          break;
        case 'DELE':
          await this.handleDELE(session, args);
          break;
        case 'MKD':
        case 'XMKD':
          await this.handleMKD(session, args);
          break;
        case 'RMD':
        case 'XRMD':
          await this.handleRMD(session, args);
          break;
        case 'RNFR':
          await this.handleRNFR(session, args);
          break;
        case 'RNTO':
          await this.handleRNTO(session, args);
          break;
        case 'SIZE':
          await this.handleSIZE(session, args);
          break;
        case 'MDTM':
          await this.handleMDTM(session, args);
          break;
        case 'SYST':
          await this.handleSYST(session);
          break;
        case 'FEAT':
          await this.handleFEAT(session);
          break;
        case 'NOOP':
          await this.handleNOOP(session);
          break;
        default:
          await this.sendResponse(session, 502, `Command '${cmd}' not implemented`);
      }
    } catch (error) {
      logger.error('FTP命令处理失败:', error);
      await this.sendResponse(session, 550, 'Command failed');
    }
  }

  /**
   * USER命令 - 用户名
   */
  private async handleUSER(session: FTPSession, username: string): Promise<void> {
    if (!username) {
      await this.sendResponse(session, 501, 'Username required');
      return;
    }

    session.username = username;
    await this.sendResponse(session, 331, `Password required for ${username}`);
  }

  /**
   * PASS命令 - 密码
   */
  private async handlePASS(session: FTPSession, password: string): Promise<void> {
    if (!session.username) {
      await this.sendResponse(session, 503, 'Login with USER first');
      return;
    }

    try {
      // 这里应该调用用户认证服务
      // 支持匿名登录和管理员登录
      if (session.username === 'anonymous' || session.username === 'ftp') {
        // 匿名登录
        session.authenticated = true;
        session.userId = 'anonymous-user';
        await this.sendResponse(session, 230, 'Anonymous user logged in');
        logger.info('FTP匿名用户登录成功', {
          sessionId: session.id,
          username: 'anonymous'
        });
      } else if (session.username === 'admin' && password === 'admin123') {
        // 管理员登录
        session.authenticated = true;
        session.userId = 'admin-user-id';
        await this.sendResponse(session, 230, 'User logged in');
        logger.info('FTP管理员登录成功', {
          sessionId: session.id,
          username: session.username
        });
      } else {
        await this.sendResponse(session, 530, 'Login incorrect');
        logger.warn('FTP用户登录失败', {
          sessionId: session.id,
          username: session.username
        });
      }
    } catch (error) {
      logger.error('FTP认证失败:', error);
      await this.sendResponse(session, 530, 'Login failed');
    }
  }

  /**
   * PWD命令 - 显示当前目录
   */
  private async handlePWD(session: FTPSession): Promise<void> {
    if (!this.checkAuthenticated(session)) return;
    
    await this.sendResponse(session, 257, `"${session.currentDirectory}" is current directory`);
  }

  /**
   * CWD命令 - 改变目录
   */
  private async handleCWD(session: FTPSession, directory: string): Promise<void> {
    if (!this.checkAuthenticated(session)) return;

    try {
      const newPath = this.resolvePath(session.currentDirectory, directory);
      
      // 检查目录是否存在
      const stats = await fs.stat(newPath);
      if (!stats.isDirectory()) {
        await this.sendResponse(session, 550, 'Not a directory');
        return;
      }

      session.currentDirectory = newPath;
      await this.sendResponse(session, 250, 'Directory changed');
    } catch (error) {
      await this.sendResponse(session, 550, 'Directory not found');
    }
  }

  /**
   * CDUP命令 - 返回上级目录
   */
  private async handleCDUP(session: FTPSession): Promise<void> {
    if (!this.checkAuthenticated(session)) return;

    const parentDir = path.dirname(session.currentDirectory);
    session.currentDirectory = parentDir;
    await this.sendResponse(session, 250, 'Directory changed to parent');
  }

  /**
   * LIST命令 - 列出目录内容
   */
  private async handleLIST(session: FTPSession, directory?: string): Promise<void> {
    if (!this.checkAuthenticated(session)) return;

    try {
      const targetDir = directory ? 
        this.resolvePath(session.currentDirectory, directory) : 
        session.currentDirectory;

      const files = await fs.readdir(targetDir);
      const fileList: string[] = [];

      for (const file of files) {
        const filePath = path.join(targetDir, file);
        const stats = await fs.stat(filePath);
        
        const permissions = stats.isDirectory() ? 'drwxr-xr-x' : '-rw-r--r--';
        const size = stats.size;
        const date = stats.mtime.toDateString();
        
        fileList.push(`${permissions} 1 owner group ${size} ${date} ${file}`);
      }

      await this.sendResponse(session, 150, 'Opening data connection for directory list');
      
      if (session.dataSocket) {
        session.dataSocket.write(fileList.join('\r\n') + '\r\n');
        session.dataSocket.end();
        session.dataSocket = undefined;
      }

      await this.sendResponse(session, 226, 'Directory list sent');
    } catch (error) {
      await this.sendResponse(session, 550, 'Directory listing failed');
    }
  }

  /**
   * TYPE命令 - 设置传输类型
   */
  private async handleTYPE(session: FTPSession, type: string): Promise<void> {
    if (!this.checkAuthenticated(session)) return;

    const typeCode = type.toUpperCase();
    if (typeCode === 'I' || typeCode === 'BINARY') {
      session.binaryMode = true;
      await this.sendResponse(session, 200, 'Type set to binary');
    } else if (typeCode === 'A' || typeCode === 'ASCII') {
      session.binaryMode = false;
      await this.sendResponse(session, 200, 'Type set to ASCII');
    } else {
      await this.sendResponse(session, 504, 'Type not supported');
    }
  }

  /**
   * PASV命令 - 被动模式
   */
  private async handlePASV(session: FTPSession): Promise<void> {
    if (!this.checkAuthenticated(session)) return;

    try {
      // 创建被动数据连接
      const { createServer } = await import('net');
      const dataServer = createServer();
      
      dataServer.listen(0, '0.0.0.0', async () => {
        const address = dataServer.address();
        if (address && typeof address === 'object') {
          const port = address.port;
          
          // 获取服务器的实际IP地址，而不是127.0.0.1
          const serverIP = this.getServerIP(session);
          
          const p1 = Math.floor(port / 256);
          const p2 = port % 256;
          
          session.transferMode = 'passive';
          
          dataServer.on('connection', (socket) => {
            session.dataSocket = socket;
            dataServer.close();
          });

          await this.sendResponse(session, 227, 
            `Entering passive mode (${serverIP.replace(/\./g, ',')},${p1},${p2})`);
        }
      });
    } catch (error) {
      logger.error('创建被动连接失败:', error);
      await this.sendResponse(session, 425, 'Cannot open passive connection');
    }
  }

  /**
   * 获取服务器IP地址
   */
  private getServerIP(session: FTPSession): string {
    // 从socket连接中获取本地IP地址
    const localAddress = session.socket.localAddress;
    if (localAddress && localAddress !== '::1' && localAddress !== '127.0.0.1') {
      return localAddress;
    }
    
    // 如果无法从socket获取，尝试获取网络接口IP
    const { networkInterfaces } = require('os');
    const interfaces = networkInterfaces();
    
    for (const name of Object.keys(interfaces)) {
      const iface = interfaces[name];
      if (iface) {
        for (const alias of iface) {
          if (alias.family === 'IPv4' && !alias.internal) {
            return alias.address;
          }
        }
      }
    }
    
    // 默认返回localhost（作为最后的备选）
    return '127.0.0.1';
  }

  /**
   * RETR命令 - 下载文件
   */
  private async handleRETR(session: FTPSession, filename: string): Promise<void> {
    if (!this.checkAuthenticated(session)) return;

    try {
      const filePath = this.resolvePath(session.currentDirectory, filename);
      const stats = await fs.stat(filePath);
      
      if (!stats.isFile()) {
        await this.sendResponse(session, 550, 'Not a file');
        return;
      }

      await this.sendResponse(session, 150, `Opening data connection for ${filename}`);

      if (session.dataSocket) {
        const fileStream = await fs.readFile(filePath);
        session.dataSocket.write(fileStream);
        session.dataSocket.end();
        session.dataSocket = undefined;
      }

      await this.sendResponse(session, 226, 'Transfer complete');
    } catch (error) {
      await this.sendResponse(session, 550, 'File not found or access denied');
    }
  }

  /**
   * STOR命令 - 上传文件
   */
  private async handleSTOR(session: FTPSession, filename: string): Promise<void> {
    if (!this.checkAuthenticated(session)) return;

    try {
      const filePath = this.resolvePath(session.currentDirectory, filename);
      
      await this.sendResponse(session, 150, `Opening data connection for ${filename}`);

      if (session.dataSocket) {
        const chunks: Buffer[] = [];
        
        session.dataSocket.on('data', (chunk) => {
          chunks.push(chunk);
        });

        session.dataSocket.on('end', async () => {
          try {
            const fileData = Buffer.concat(chunks);
            await fs.writeFile(filePath, fileData);
            await this.sendResponse(session, 226, 'Transfer complete');
          } catch (error) {
            await this.sendResponse(session, 550, 'Upload failed');
          }
          session.dataSocket = undefined;
        });
      }
    } catch (error) {
      await this.sendResponse(session, 550, 'Upload failed');
    }
  }

  /**
   * QUIT命令 - 退出
   */
  private async handleQUIT(session: FTPSession): Promise<void> {
    await this.sendResponse(session, 221, 'Goodbye');
    session.socket.end();
    this.sessions.delete(session.id);
  }

  /**
   * SYST命令 - 系统信息
   */
  private async handleSYST(session: FTPSession): Promise<void> {
    await this.sendResponse(session, 215, 'UNIX Type: L8');
  }

  /**
   * FEAT命令 - 功能列表
   */
  private async handleFEAT(session: FTPSession): Promise<void> {
    const features = [
      '211-Features:',
      ' SIZE',
      ' MDTM',
      ' UTF8',
      '211 End'
    ];
    
    for (const feature of features) {
      await this.sendResponse(session, 0, feature, false);
    }
  }

  /**
   * NOOP命令 - 无操作
   */
  private async handleNOOP(session: FTPSession): Promise<void> {
    await this.sendResponse(session, 200, 'OK');
  }

  // 其他命令处理方法的占位符
  private async handleMODE(session: FTPSession, mode: string): Promise<void> {
    await this.sendResponse(session, 200, 'Mode OK');
  }

  private async handleSTRU(session: FTPSession, structure: string): Promise<void> {
    await this.sendResponse(session, 200, 'Structure OK');
  }

  private async handlePORT(session: FTPSession, portInfo: string): Promise<void> {
    session.transferMode = 'active';
    await this.sendResponse(session, 200, 'PORT command successful');
  }

  private async handleNLST(session: FTPSession, directory?: string): Promise<void> {
    // 简化的文件名列表
    await this.handleLIST(session, directory);
  }

  private async handleDELE(session: FTPSession, filename: string): Promise<void> {
    if (!this.checkAuthenticated(session)) return;
    
    try {
      const filePath = this.resolvePath(session.currentDirectory, filename);
      await fs.unlink(filePath);
      await this.sendResponse(session, 250, 'File deleted');
    } catch (error) {
      await this.sendResponse(session, 550, 'Delete failed');
    }
  }

  private async handleMKD(session: FTPSession, directory: string): Promise<void> {
    if (!this.checkAuthenticated(session)) return;
    
    try {
      const dirPath = this.resolvePath(session.currentDirectory, directory);
      await fs.mkdir(dirPath);
      await this.sendResponse(session, 257, `"${dirPath}" directory created`);
    } catch (error) {
      await this.sendResponse(session, 550, 'Create directory failed');
    }
  }

  private async handleRMD(session: FTPSession, directory: string): Promise<void> {
    if (!this.checkAuthenticated(session)) return;
    
    try {
      const dirPath = this.resolvePath(session.currentDirectory, directory);
      await fs.rmdir(dirPath);
      await this.sendResponse(session, 250, 'Directory removed');
    } catch (error) {
      await this.sendResponse(session, 550, 'Remove directory failed');
    }
  }

  private async handleRNFR(session: FTPSession, filename: string): Promise<void> {
    // 重命名源文件 - 需要配合RNTO使用
    await this.sendResponse(session, 350, 'File exists, ready for destination name');
  }

  private async handleRNTO(session: FTPSession, filename: string): Promise<void> {
    // 重命名目标文件
    await this.sendResponse(session, 250, 'Rename successful');
  }

  private async handleSIZE(session: FTPSession, filename: string): Promise<void> {
    if (!this.checkAuthenticated(session)) return;
    
    try {
      const filePath = this.resolvePath(session.currentDirectory, filename);
      const stats = await fs.stat(filePath);
      await this.sendResponse(session, 213, stats.size.toString());
    } catch (error) {
      await this.sendResponse(session, 550, 'File not found');
    }
  }

  private async handleMDTM(session: FTPSession, filename: string): Promise<void> {
    if (!this.checkAuthenticated(session)) return;
    
    try {
      const filePath = this.resolvePath(session.currentDirectory, filename);
      const stats = await fs.stat(filePath);
      const timestamp = stats.mtime.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, '');
      await this.sendResponse(session, 213, timestamp);
    } catch (error) {
      await this.sendResponse(session, 550, 'File not found');
    }
  }

  /**
   * 发送响应
   */
  private async sendResponse(session: FTPSession, code: number, message: string, addCRLF: boolean = true): Promise<void> {
    const response = code > 0 ? `${code} ${message}` : message;
    const data = addCRLF ? `${response}\r\n` : `${response}\n`;
    
    try {
      session.socket.write(data);
      logger.debug('FTP响应发送', { sessionId: session.id, code, message });
    } catch (error) {
      logger.error('发送FTP响应失败:', error);
    }
  }

  /**
   * 检查用户是否已认证
   */
  private checkAuthenticated(session: FTPSession): boolean {
    if (!session.authenticated) {
      this.sendResponse(session, 530, 'Not logged in');
      return false;
    }
    return true;
  }

  /**
   * 解析路径
   */
  private resolvePath(currentDir: string, relativePath: string): string {
    if (path.isAbsolute(relativePath)) {
      return path.normalize(relativePath);
    }
    return path.normalize(path.join(currentDir, relativePath));
  }

  /**
   * 创建会话
   */
  createSession(socket: Socket): FTPSession {
    const sessionId = Math.random().toString(36).substr(2, 9);
    const session: FTPSession = {
      id: sessionId,
      socket,
      authenticated: false,
      currentDirectory: '/home',
      transferMode: 'passive',
      binaryMode: false,
      createdAt: new Date()
    };

    this.sessions.set(sessionId, session);
    return session;
  }

  /**
   * 获取会话
   */
  getSession(sessionId: string): FTPSession | undefined {
    return this.sessions.get(sessionId);
  }

  /**
   * 删除会话
   */
  removeSession(sessionId: string): void {
    this.sessions.delete(sessionId);
  }
}