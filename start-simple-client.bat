@echo off
chcp 65001 >nul
title 启动简单FTP客户端

echo.
echo ==========================================
echo      🔥 简单FTP客户端启动器
echo ==========================================
echo.

REM 检查是否已安装依赖
if not exist "node_modules" (
    echo ❌ 未找到依赖包
    echo 💡 请先运行安装程序: install-simple-client.bat
    echo.
    pause
    exit /b 1
)

if not exist "node_modules\ftp" (
    echo ❌ 未找到FTP库
    echo 💡 请先运行安装程序: install-simple-client.bat
    echo.
    pause
    exit /b 1
)

echo ✅ 环境检查通过

echo.
echo 🚀 启动简单FTP客户端服务器...
echo.
echo 💡 功能说明:
echo    ✅ 真实FTP文件传输
echo    ✅ WebSocket实时通信
echo    ✅ 拖拽上传功能
echo    ✅ 文件下载删除
echo    ✅ 目录管理操作
echo.
echo 🔑 默认连接信息:
echo    服务器: 192.168.1.208:21
echo    用户名: test
echo    密码: 123
echo.

REM 自动打开浏览器
start http://localhost:3000/real-ftp-client.html

REM 启动Node.js服务器
call node simple-ftp-server.js

if %errorlevel% neq 0 (
    echo.
    echo ❌ 启动失败
    echo 💡 请检查错误信息或重新安装依赖
    echo.
    pause
)

echo.
echo 简单FTP客户端已关闭
pause