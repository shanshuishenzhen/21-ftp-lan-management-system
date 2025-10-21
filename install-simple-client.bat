@echo off
chcp 65001 >nul
title 安装简单FTP客户端

echo.
echo ==========================================
echo      🔥 简单FTP客户端安装程序
echo ==========================================
echo.

echo 📋 检查环境...

REM 检查Node.js
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ 未找到Node.js
    echo.
    echo 💡 请先安装Node.js:
    echo    1. 访问: https://nodejs.org/
    echo    2. 下载LTS版本
    echo    3. 安装后重新运行此脚本
    echo.
    pause
    exit /b 1
)

echo ✅ Node.js 环境正常

echo.
echo 🚀 开始安装依赖包...
echo.

REM 复制package.json
copy simple-package.json package.json >nul

echo 📦 安装核心依赖...
call npm install ftp@^0.3.10 express@^4.18.0 ws@^8.13.0

if %errorlevel% neq 0 (
    echo.
    echo ❌ 依赖安装失败
    echo 💡 尝试使用淘宝镜像:
    echo    npm config set registry https://registry.npm.taobao.org/
    echo    然后重新运行此脚本
    echo.
    pause
    exit /b 1
)

echo.
echo ✅ 依赖安装完成!
echo.
echo 🎉 简单FTP客户端安装成功!
echo.
echo 📋 使用方法:
echo    1. 运行: start-simple-client.bat
echo    2. 或者: npm start
echo.
echo 🔑 默认FTP服务器信息:
echo    服务器: 192.168.1.208:21
echo    用户名: test
echo    密码: 123
echo.
echo 💡 功能特色:
echo    ✅ 真实的FTP文件传输
echo    ✅ WebSocket实时通信
echo    ✅ 拖拽上传文件
echo    ✅ 文件下载和删除
echo    ✅ 目录浏览管理
echo.
pause