// 完整功能的FTP服务器 - 支持真实文件传输
console.log('🚀 启动完整功能FTP服务器...');

const FtpSrv = require('ftp-srv');
const path = require('path');
const fs = require('fs');

async function startWorkingFTPServer() {
    try {
        const dataDir = path.join(__dirname, 'ftp-data');
        
        // 创建完整的目录结构
        const dirs = [
            dataDir,
            path.join(dataDir, 'admin'),
            path.join(dataDir, 'student'),
            path.join(dataDir, 'teacher'),
            path.join(dataDir, 'shared'),
            path.join(dataDir, 'upload'),
            path.join(dataDir, 'download')
        ];
        
        dirs.forEach(dir => {
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
                console.log(`📁 创建目录: ${dir}`);
            }
        });
        
        // 创建测试文件
        const testFiles = [
            { path: path.join(dataDir, 'welcome.txt'), content: '欢迎使用FTP教室系统！\nWelcome to FTP Classroom System!\n\n这是一个测试文件，您可以下载它来测试FTP功能。' },
            { path: path.join(dataDir, 'shared', 'shared-file.txt'), content: '这是共享文件夹中的文件\n所有用户都可以访问这个文件' },
            { path: path.join(dataDir, 'download', 'test-download.txt'), content: '这是下载测试文件\n您可以下载这个文件到本地' },
            { path: path.join(dataDir, 'student', 'student-readme.txt'), content: '学生专用文件夹\n您可以在这里上传和下载文件' }
        ];
        
        testFiles.forEach(file => {
            if (!fs.existsSync(file.path)) {
                fs.writeFileSync(file.path, file.content, 'utf8');
                console.log(`📄 创建测试文件: ${path.basename(file.path)}`);
            }
        });
        
        const ftpServer = new FtpSrv({
            url: 'ftp://0.0.0.0:21',
            anonymous: false,
            pasv_url: '192.168.1.208',
            pasv_min: 1024,
            pasv_max: 1048,
            greeting: 'FTP教室管理系统 - 完整功能版本',
            tls: false
        });
        
        // 用户配置 - 每个用户有自己的根目录
        const users = {
            'admin': { 
                password: 'admin123', 
                root: dataDir,
                permissions: ['read', 'write', 'delete']
            },
            'student': { 
                password: 'student123', 
                root: path.join(dataDir, 'student'),
                permissions: ['read', 'write']
            },
            'teacher': { 
                password: 'teacher123', 
                root: dataDir,
                permissions: ['read', 'write', 'delete']
            },
            'test': { 
                password: '123', 
                root: dataDir,
                permissions: ['read', 'write']
            }
        };
        
        console.log('👥 FTP用户配置:');
        Object.keys(users).forEach(username => {
            const user = users[username];
            console.log(`   ${username} / ${user.password} (${user.permissions.join(', ')})`);
            console.log(`      根目录: ${user.root}`);
        });
        console.log('');
        
        // 用户认证和权限设置
        ftpServer.on('login', ({ connection, username, password }) => {
            console.log(`🔐 FTP登录请求:`);
            console.log(`   用户名: ${username}`);
            console.log(`   密码: ${password}`);
            console.log(`   客户端IP: ${connection.ip}`);
            
            const user = users[username];
            if (user && user.password === password) {
                console.log(`✅ 认证成功: ${username}`);
                console.log(`   根目录: ${user.root}`);
                console.log(`   权限: ${user.permissions.join(', ')}`);
                
                return {
                    root: user.root,
                    cwd: '/',
                    permissions: user.permissions
                };
            }
            
            console.log(`❌ 认证失败: ${username}`);
            throw new Error('Invalid credentials');
        });
        
        // 文件操作日志
        ftpServer.on('file-uploaded', ({ connection, path: filePath }) => {
            console.log(`📤 文件上传: ${filePath} (用户: ${connection.username})`);
        });
        
        ftpServer.on('file-downloaded', ({ connection, path: filePath }) => {
            console.log(`📥 文件下载: ${filePath} (用户: ${connection.username})`);
        });
        
        ftpServer.on('file-deleted', ({ connection, path: filePath }) => {
            console.log(`🗑️ 文件删除: ${filePath} (用户: ${connection.username})`);
        });
        
        // 连接管理
        ftpServer.on('client-error', ({ connection, context, error }) => {
            console.log(`❌ 客户端错误: ${error.message} (${connection.ip})`);
        });
        
        ftpServer.on('disconnect', ({ connection }) => {
            console.log(`🔌 用户断开连接: ${connection.username || 'unknown'} (${connection.ip})`);
        });
        
        await ftpServer.listen();
        
        console.log('');
        console.log('🎉 完整功能FTP服务器启动成功！');
        console.log('='.repeat(60));
        console.log('📍 FTP服务器地址: ftp://192.168.1.208:21');
        console.log('📁 数据根目录:', dataDir);
        console.log('');
        console.log('🔑 测试账户:');
        console.log('   管理员: admin / admin123 (完全权限)');
        console.log('   学生:   student / student123 (读写权限)');
        console.log('   教师:   teacher / teacher123 (完全权限)');
        console.log('   测试:   test / 123 (读写权限)');
        console.log('');
        console.log('📂 目录结构:');
        console.log('   /welcome.txt - 欢迎文件');
        console.log('   /shared/ - 共享文件夹');
        console.log('   /download/ - 下载测试文件');
        console.log('   /upload/ - 上传目录');
        console.log('');
        console.log('🔧 客户端连接测试:');
        console.log('   1. 打开FTP客户端或命令行');
        console.log('   2. 连接: ftp 192.168.1.208');
        console.log('   3. 用户名: test');
        console.log('   4. 密码: 123');
        console.log('   5. 测试命令: ls, get welcome.txt, put yourfile.txt');
        console.log('='.repeat(60));
        console.log('');
        
    } catch (error) {
        console.error('❌ FTP服务器启动失败:', error.message);
        console.error(error.stack);
        process.exit(1);
    }
}

// 优雅关闭
process.on('SIGINT', () => {
    console.log('\n🛑 正在关闭FTP服务器...');
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\n🛑 正在关闭FTP服务器...');
    process.exit(0);
});

startWorkingFTPServer();