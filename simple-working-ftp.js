// 简单但功能完整的FTP服务器
console.log('🚀 启动简单FTP服务器...');

const FtpSrv = require('ftp-srv');
const path = require('path');
const fs = require('fs');

async function startSimpleFTP() {
    try {
        const dataDir = path.join(__dirname, 'ftp-data');
        
        // 确保目录存在
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
        }
        
        // 创建测试文件
        const welcomeFile = path.join(dataDir, 'welcome.txt');
        if (!fs.existsSync(welcomeFile)) {
            fs.writeFileSync(welcomeFile, 
                '欢迎使用FTP服务器！\n' +
                'Welcome to FTP Server!\n\n' +
                '您可以:\n' +
                '1. 下载这个文件 (get welcome.txt)\n' +
                '2. 上传文件 (put yourfile.txt)\n' +
                '3. 查看文件列表 (ls 或 dir)\n' +
                '4. 创建目录 (mkdir newfolder)\n\n' +
                '测试完成后请断开连接 (quit)\n'
            );
        }
        
        const testFile = path.join(dataDir, 'test-download.txt');
        if (!fs.existsSync(testFile)) {
            fs.writeFileSync(testFile, '这是一个测试下载文件\nThis is a test download file\n');
        }
        
        console.log('📁 FTP数据目录:', dataDir);
        console.log('📄 测试文件已创建');
        
        const ftpServer = new FtpSrv({
            url: 'ftp://0.0.0.0:21',
            anonymous: false,
            pasv_url: '192.168.1.208',
            pasv_min: 1024,
            pasv_max: 1048,
            greeting: 'FTP教室系统 Ready'
        });
        
        // 简单用户认证
        ftpServer.on('login', ({ connection, username, password }) => {
            console.log(`🔐 登录尝试: ${username} / ${password} from ${connection.ip}`);
            
            // 简单的用户验证
            const validUsers = {
                'admin': 'admin123',
                'test': '123',
                'student': 'student123'
            };
            
            if (validUsers[username] && validUsers[username] === password) {
                console.log(`✅ 登录成功: ${username}`);
                return {
                    root: dataDir,
                    cwd: '/'
                };
            }
            
            console.log(`❌ 登录失败: ${username}`);
            throw new Error('Invalid credentials');
        });
        
        // 连接事件
        ftpServer.on('client-error', ({ connection, context, error }) => {
            console.log(`❌ 客户端错误: ${error.message}`);
        });
        
        ftpServer.on('disconnect', ({ connection }) => {
            console.log(`🔌 客户端断开: ${connection.ip}`);
        });
        
        await ftpServer.listen();
        
        console.log('');
        console.log('🎉 FTP服务器启动成功！');
        console.log('='.repeat(50));
        console.log('📍 服务器地址: ftp://192.168.1.208:21');
        console.log('📁 数据目录:', dataDir);
        console.log('');
        console.log('🔑 测试账户:');
        console.log('   admin / admin123');
        console.log('   test / 123');
        console.log('   student / student123');
        console.log('');
        console.log('🔧 客户端测试步骤:');
        console.log('   1. ftp 192.168.1.208');
        console.log('   2. 用户名: test');
        console.log('   3. 密码: 123');
        console.log('   4. 测试命令:');
        console.log('      ls          - 查看文件列表');
        console.log('      get welcome.txt - 下载文件');
        console.log('      put myfile.txt  - 上传文件');
        console.log('      mkdir testdir   - 创建目录');
        console.log('      quit        - 退出');
        console.log('='.repeat(50));
        
    } catch (error) {
        console.error('❌ 启动失败:', error.message);
        process.exit(1);
    }
}

startSimpleFTP();