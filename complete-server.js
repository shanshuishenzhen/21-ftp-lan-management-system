// 完整的FTP教室管理系统服务器
console.log('🚀 启动完整FTP教室管理系统...');

const express = require('express');
const path = require('path');
const FTPServer = require('./ftp-server');

async function startCompleteSystem() {
    try {
        // 创建Express应用
        const app = express();
        const PORT = 8080;
        
        // 完全开放的CORS设置
        app.use((req, res, next) => {
            res.header('Access-Control-Allow-Origin', '*');
            res.header('Access-Control-Allow-Methods', '*');
            res.header('Access-Control-Allow-Headers', '*');
            res.header('Access-Control-Allow-Credentials', 'true');
            
            if (req.method === 'OPTIONS') {
                return res.status(200).end();
            }
            next();
        });
        
        // 基础中间件
        app.use(express.json());
        app.use(express.urlencoded({ extended: true }));
        app.use(express.static('public'));
        
        // 健康检查
        app.get('/health', (req, res) => {
            console.log('健康检查请求来自:', req.ip);
            res.json({
                status: 'ok',
                timestamp: new Date().toISOString(),
                server: 'complete-server',
                services: {
                    http: 'running',
                    ftp: ftpServer.getStatus().running ? 'running' : 'stopped'
                }
            });
        });
        
        // 启动FTP服务器
        console.log('📡 启动FTP服务器...');
        const ftpServer = new FTPServer();
        const ftpStarted = await ftpServer.start();
        
        if (!ftpStarted) {
            console.log('⚠️ FTP服务器启动失败，但HTTP服务器将继续运行');
        }
        
        // FTP状态API
        app.get('/api/v1/ftp/status', (req, res) => {
            res.json({
                success: true,
                data: ftpServer.getStatus()
            });
        });
        
        // FTP用户管理API
        app.get('/api/v1/ftp/users', (req, res) => {
            res.json({
                success: true,
                data: ftpServer.listUsers().map(username => ({
                    username,
                    status: 'active'
                }))
            });
        });
        
        app.post('/api/v1/ftp/users', (req, res) => {
            const { username, password, permissions } = req.body;
            
            if (!username || !password) {
                return res.status(400).json({
                    success: false,
                    message: '用户名和密码不能为空'
                });
            }
            
            const success = ftpServer.addUser(username, password, null, permissions);
            res.json({
                success,
                message: success ? '用户创建成功' : '用户创建失败'
            });
        });
        
        // 客户机信息API
        app.get('/api/v1/client-info', (req, res) => {
            const clientIP = req.headers['x-forwarded-for'] || req.connection.remoteAddress || 'unknown';
            console.log('客户机信息请求来自:', clientIP);
            
            res.json({
                success: true,
                clientIP: clientIP.replace('::ffff:', ''),
                timestamp: new Date().toISOString()
            });
        });
        
        // 客户机注册
        app.post('/api/v1/clients/register', (req, res) => {
            console.log('客户机注册:', req.body);
            res.json({
                success: true,
                message: '注册成功',
                data: req.body
            });
        });
        
        // 心跳
        app.post('/api/v1/clients/heartbeat', (req, res) => {
            console.log('心跳:', req.body.clientId);
            res.json({
                success: true,
                data: {
                    clientId: req.body.clientId,
                    serverTime: new Date().toISOString(),
                    status: 'acknowledged'
                }
            });
        });
        
        // 举手
        app.post('/api/v1/clients/raise-hand', (req, res) => {
            console.log('举手:', req.body);
            res.json({
                success: true,
                message: '举手信号已收到',
                data: {
                    clientId: req.body.clientId,
                    timestamp: new Date().toISOString(),
                    message: req.body.message
                }
            });
        });
        
        // 启动HTTP服务器
        app.listen(PORT, '0.0.0.0', () => {
            console.log('');
            console.log('🎉 完整FTP教室管理系统启动成功！');
            console.log('='.repeat(60));
            console.log(`📍 HTTP服务: http://0.0.0.0:${PORT}`);
            console.log(`📍 FTP服务: ftp://192.168.1.208:21`);
            console.log(`📍 管理界面: http://192.168.1.208:${PORT}/professional-grid-clean.html`);
            console.log(`📍 客户机界面: http://192.168.1.208:${PORT}/client-connection-test.html`);
            console.log('='.repeat(60));
            console.log('');
            console.log('👨‍🏫 FTP账户:');
            console.log('   管理员: admin / admin123');
            console.log('   学生: student / student123');
            console.log('');
            console.log('🔧 FTP连接测试:');
            console.log('   ftp://192.168.1.208:21');
            console.log('   用户名: admin 密码: admin123');
            console.log('');
        });
        
        // 优雅关闭
        const gracefulShutdown = () => {
            console.log('\n🛑 正在关闭系统...');
            ftpServer.stop();
            process.exit(0);
        };
        
        process.on('SIGTERM', gracefulShutdown);
        process.on('SIGINT', gracefulShutdown);
        
    } catch (error) {
        console.error('❌ 系统启动失败:', error.message);
        process.exit(1);
    }
}

// 启动完整系统
startCompleteSystem();