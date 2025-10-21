// 独立FTP服务器
console.log('🚀 启动独立FTP服务器...');

const FtpSrv = require('ftp-srv');
const path = require('path');
const fs = require('fs');

async function startFTPServer() {
    try {
        const dataDir = path.join(__dirname, 'ftp-data');
        
        // 创建必要目录
        const dirs = [dataDir, path.join(dataDir, 'student'), path.join(dataDir, 'shared')];
        dirs.forEach(dir => {
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
                console.log(`📁 创建目录: ${dir}`);
            }
        });
        
        // 创建欢迎文件
        const welcomeFile = path.join(dataDir, 'welcome.txt');
        if (!fs.existsSync(welcomeFile)) {
            fs.writeFileSync(welcomeFile, 'Welcome to FTP Classroom System!\n欢迎使用FTP教室系统！\n');
        }
        
        const ftpServer = new FtpSrv({
            url: 'ftp://0.0.0.0:21',
            anonymous: false,
            pasv_url: '192.168.1.208',
            pasv_min: 1024,
            pasv_max: 1048,
            greeting: 'FTP教室管理系统',
            tls: false
        });
        
        // 用户认证
        ftpServer.on('login', ({ connection, username, password }) => {
            console.log(`🔐 FTP登录尝试: ${username} from ${connection.ip}`);
            
            // 预定义用户
            const users = {
                'admin': { password: 'admin123', root: dataDir },
                'student': { password: 'student123', root: path.join(dataDir, 'student') },
                'teacher': { password: 'teacher123', root: dataDir }
            };
            
            const user = users[username];
            if (user && user.password === password) {
                console.log(`✅ FTP登录成功: ${username}`);
                return {
                    root: user.root,
                    cwd: '/'
                };
            } else {
                console.log(`❌ FTP登录失败: ${username}`);
                throw new Error('Invalid credentials');
            }
        });
        
        // 连接事件
        ftpServer.on('client-error', ({ connection, context, error }) => {
            console.log(`❌ FTP客户端错误: ${error.message}`);
        });
        
        await ftpServer.listen();
        
        console.log('');
        console.log('🎉 FTP服务器启动成功！');
        console.log('='.repeat(50));
        console.log('📍 FTP地址: ftp://192.168.1.208:21');
        console.log('📁 数据目录:', dataDir);
        console.log('');
        console.log('👨‍🏫 FTP账户:');
        console.log('   管理员: admin / admin123');
        console.log('   教师: teacher / teacher123');
        console.log('   学生: student / student123');
        console.log('');
        console.log('🔧 连接测试:');
        console.log('   在客户机上运行: ftp 192.168.1.208');
        console.log('   或使用FTP客户端软件连接');
        console.log('='.repeat(50));
        console.log('');
        
    } catch (error) {
        console.error('❌ FTP服务器启动失败:', error.message);
        if (error.code === 'EADDRINUSE') {
            console.log('💡 端口21被占用，可能已有FTP服务运行');
        }
        process.exit(1);
    }
}

// 优雅关闭
process.on('SIGTERM', () => {
    console.log('\n🛑 正在关闭FTP服务器...');
    process.exit(0);
});

process.on('SIGINT', () => {
    console.log('\n🛑 正在关闭FTP服务器...');
    process.exit(0);
});

startFTPServer();