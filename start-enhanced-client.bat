@echo off
chcp 65001 >nul
title 启动增强版FTP客户端

echo.
echo ==========================================
echo      🚀 增强版FTP客户端启动器
echo ==========================================
echo.

echo 📋 环境检查...
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ 未找到Node.js
    echo 💡 请先安装Node.js: https://nodejs.org/
    pause
    exit /b 1
)

echo ✅ Node.js 环境正常

echo.
echo 🌐 启动Web服务器...
echo.
echo 📍 访问地址:
echo    本地: http://localhost:3000/enhanced-ftp-client.html
echo    网络: http://192.168.1.208:3000/enhanced-ftp-client.html
echo.
echo 🔑 FTP服务器信息:
echo    服务器: 192.168.1.208:21
echo    用户名: test
echo    密码: 123
echo.
echo 💡 功能特色:
echo    ✅ 可视化文件管理界面
echo    ✅ 拖拽上传文件
echo    ✅ 批量文件操作
echo    ✅ 实时传输进度
echo    ✅ 右键菜单操作
echo    ✅ 键盘快捷键支持
echo.

start http://localhost:3000/enhanced-ftp-client.html

node -e "
const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const server = http.createServer((req, res) => {
    const parsedUrl = url.parse(req.url);
    let filePath = path.join(__dirname, 'public', parsedUrl.pathname === '/' ? 'enhanced-ftp-client.html' : parsedUrl.pathname);
    
    const extname = path.extname(filePath);
    let contentType = 'text/html';
    
    const mimeTypes = {
        '.html': 'text/html',
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.json': 'application/json',
        '.png': 'image/png',
        '.jpg': 'image/jpg',
        '.gif': 'image/gif',
        '.svg': 'image/svg+xml',
        '.ico': 'image/x-icon'
    };
    
    contentType = mimeTypes[extname] || 'text/plain';
    
    fs.readFile(filePath, (error, content) => {
        if (error) {
            if (error.code === 'ENOENT') {
                res.writeHead(404, { 'Content-Type': 'text/html' });
                res.end('<h1>404 - 文件未找到</h1><p>请求的文件不存在</p>');
            } else {
                res.writeHead(500);
                res.end('服务器错误: ' + error.code);
            }
        } else {
            res.writeHead(200, { 
                'Content-Type': contentType,
                'Cache-Control': 'no-cache'
            });
            res.end(content, 'utf-8');
        }
    });
});

const PORT = 3000;
server.listen(PORT, () => {
    console.log('🎉 增强版FTP客户端已启动!');
    console.log('='.repeat(60));
    console.log('📍 本地访问: http://localhost:3000/enhanced-ftp-client.html');
    console.log('🌐 网络访问: http://192.168.1.208:3000/enhanced-ftp-client.html');
    console.log('');
    console.log('⌨️  键盘快捷键:');
    console.log('   Ctrl+R  - 刷新远程文件');
    console.log('   Ctrl+U  - 上传文件');
    console.log('   Ctrl+D  - 下载文件');
    console.log('   F5      - 刷新');
    console.log('   Delete  - 删除文件');
    console.log('');
    console.log('🖱️  鼠标操作:');
    console.log('   单击    - 选择文件');
    console.log('   双击    - 打开/下载');
    console.log('   右键    - 上下文菜单');
    console.log('   拖拽    - 上传文件');
    console.log('');
    console.log('🛑 按 Ctrl+C 停止服务器');
    console.log('='.repeat(60));
});

server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.log('❌ 端口3000已被占用，请关闭其他服务后重试');
    } else {
        console.log('❌ 服务器启动失败:', err.message);
    }
});
"