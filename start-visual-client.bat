@echo off
chcp 65001 >nul
title 启动可视化FTP客户端

echo.
echo ==========================================
echo        🌐 可视化FTP客户端启动器
echo ==========================================
echo.

echo 📋 检查环境...
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ 未找到Node.js，请先安装Node.js
    echo 💡 下载地址: https://nodejs.org/
    pause
    exit /b 1
)

echo ✅ Node.js 环境正常

echo.
echo 🚀 启动Web服务器...
echo 📍 本地地址: http://localhost:3000/visual-ftp-client.html
echo 🌐 网络地址: http://192.168.1.208:3000/visual-ftp-client.html
echo.
echo 💡 提示: 
echo    - 服务器地址: 192.168.1.208
echo    - 用户名: test
echo    - 密码: 123
echo.
echo 🔧 启动中...

start http://localhost:3000/visual-ftp-client.html

node -e "
const http = require('http');
const fs = require('fs');
const path = require('path');

const server = http.createServer((req, res) => {
    let filePath = path.join(__dirname, 'public', req.url === '/' ? 'visual-ftp-client.html' : req.url);
    
    // 处理路径
    if (req.url.startsWith('/js/')) {
        filePath = path.join(__dirname, 'public', req.url);
    }
    
    const extname = path.extname(filePath);
    let contentType = 'text/html';
    
    switch (extname) {
        case '.js': contentType = 'text/javascript'; break;
        case '.css': contentType = 'text/css'; break;
        case '.json': contentType = 'application/json'; break;
        case '.png': contentType = 'image/png'; break;
        case '.jpg': contentType = 'image/jpg'; break;
    }
    
    fs.readFile(filePath, (error, content) => {
        if (error) {
            if (error.code === 'ENOENT') {
                res.writeHead(404);
                res.end('File not found');
            } else {
                res.writeHead(500);
                res.end('Server error: ' + error.code);
            }
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content, 'utf-8');
        }
    });
});

const PORT = 3000;
server.listen(PORT, () => {
    console.log('');
    console.log('🎉 可视化FTP客户端已启动!');
    console.log('='.repeat(50));
    console.log('📍 本地访问: http://localhost:3000/visual-ftp-client.html');
    console.log('🌐 网络访问: http://192.168.1.208:3000/visual-ftp-client.html');
    console.log('');
    console.log('🔑 FTP服务器信息:');
    console.log('   服务器: 192.168.1.208:21');
    console.log('   用户名: test');
    console.log('   密码: 123');
    console.log('');
    console.log('💡 使用说明:');
    console.log('   1. 在浏览器中打开上述地址');
    console.log('   2. 点击"连接"按钮连接FTP服务器');
    console.log('   3. 使用图形界面进行文件操作');
    console.log('');
    console.log('🛑 按 Ctrl+C 停止服务器');
    console.log('='.repeat(50));
});
"