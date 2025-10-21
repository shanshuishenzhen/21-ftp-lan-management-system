// FTP服务器 - 集成到教室管理系统
const FtpSrv = require('ftp-srv');
const path = require('path');
const fs = require('fs');

class FTPServer {
    constructor() {
        this.ftpServer = null;
        this.port = 21;
        this.host = '0.0.0.0';
        this.dataDir = path.join(__dirname, 'ftp-data');
        this.users = new Map();
        
        // 初始化默认用户
        this.initializeUsers();
        this.ensureDirectories();
    }
    
    initializeUsers() {
        // 默认管理员用户
        this.users.set('admin', {
            password: 'admin123',
            root: this.dataDir,
            permissions: ['read', 'write', 'delete']
        });
        
        // 默认学生用户
        this.users.set('student', {
            password: 'student123',
            root: path.join(this.dataDir, 'student'),
            permissions: ['read', 'write']
        });
        
        console.log('✅ FTP用户初始化完成');
        console.log('   管理员: admin / admin123');
        console.log('   学生: student / student123');
    }
    
    ensureDirectories() {
        // 创建必要的目录
        const dirs = [
            this.dataDir,
            path.join(this.dataDir, 'student'),
            path.join(this.dataDir, 'shared'),
            path.join(this.dataDir, 'uploads'),
            path.join(this.dataDir, 'downloads')
        ];
        
        dirs.forEach(dir => {
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
                console.log(`📁 创建目录: ${dir}`);
            }
        });
        
        // 创建示例文件
        const welcomeFile = path.join(this.dataDir, 'welcome.txt');
        if (!fs.existsSync(welcomeFile)) {
            fs.writeFileSync(welcomeFile, 'Welcome to FTP Classroom System!\n欢迎使用FTP教室系统！\n');
        }
    }
    
    async start() {
        try {
            this.ftpServer = new FtpSrv({
                url: `ftp://${this.host}:${this.port}`,
                anonymous: false,
                pasv_url: '192.168.1.208',
                pasv_min: 1024,
                pasv_max: 1048,
                greeting: 'FTP教室管理系统',
                tls: false
            });
            
            // 用户认证
            this.ftpServer.on('login', ({ connection, username, password }) => {
                console.log(`🔐 FTP登录尝试: ${username} from ${connection.ip}`);
                
                const user = this.users.get(username);
                if (user && user.password === password) {
                    console.log(`✅ FTP登录成功: ${username}`);
                    return {
                        root: user.root,
                        cwd: '/',
                        permissions: user.permissions
                    };
                } else {
                    console.log(`❌ FTP登录失败: ${username}`);
                    throw new Error('Invalid credentials');
                }
            });
            
            // 连接事件
            this.ftpServer.on('client-error', ({ connection, context, error }) => {
                console.log(`❌ FTP客户端错误: ${error.message}`);
            });
            
            await this.ftpServer.listen();
            console.log('🎉 FTP服务器启动成功！');
            console.log(`📍 FTP地址: ftp://${this.host}:${this.port}`);
            console.log(`📁 数据目录: ${this.dataDir}`);
            
            return true;
        } catch (error) {
            console.error('❌ FTP服务器启动失败:', error.message);
            return false;
        }
    }
    
    stop() {
        if (this.ftpServer) {
            this.ftpServer.close();
            console.log('🛑 FTP服务器已停止');
        }
    }
    
    addUser(username, password, rootDir = null, permissions = ['read', 'write']) {
        const userRoot = rootDir || path.join(this.dataDir, username);
        
        // 确保用户目录存在
        if (!fs.existsSync(userRoot)) {
            fs.mkdirSync(userRoot, { recursive: true });
        }
        
        this.users.set(username, {
            password,
            root: userRoot,
            permissions
        });
        
        console.log(`✅ 添加FTP用户: ${username}`);
        return true;
    }
    
    removeUser(username) {
        if (this.users.delete(username)) {
            console.log(`✅ 删除FTP用户: ${username}`);
            return true;
        }
        return false;
    }
    
    listUsers() {
        return Array.from(this.users.keys());
    }
    
    getStatus() {
        return {
            running: this.ftpServer !== null,
            port: this.port,
            host: this.host,
            dataDir: this.dataDir,
            userCount: this.users.size,
            users: this.listUsers()
        };
    }
}

module.exports = FTPServer;