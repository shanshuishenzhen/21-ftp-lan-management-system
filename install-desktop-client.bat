@echo off
chcp 65001 >nul
title 安装桌面FTP客户端

echo.
echo ==========================================
echo      🖥️ 桌面FTP客户端安装程序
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

REM 检查npm
where npm >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ 未找到npm
    pause
    exit /b 1
)

echo ✅ npm 环境正常

echo.
echo 🚀 开始安装依赖包...
echo.

REM 安装依赖
echo 📦 安装Electron...
call npm install electron@^22.0.0

echo 📦 安装FTP库...
call npm install ftp@^0.3.10

echo 📦 安装文件系统库...
call npm install fs-extra@^11.1.0

echo 📦 安装路径处理库...
call npm install path@^0.12.7

if %errorlevel% neq 0 (
    echo.
    echo ❌ 依赖安装失败
    echo 💡 请检查网络连接或尝试使用淘宝镜像:
    echo    npm config set registry https://registry.npm.taobao.org/
    echo.
    pause
    exit /b 1
)

echo.
echo ✅ 依赖安装完成!
echo.
echo 🎉 桌面FTP客户端安装成功!
echo.
echo 📋 使用方法:
echo    1. 运行: start-desktop-client.bat
echo    2. 或者: npm start
echo.
echo 🔑 默认FTP服务器信息:
echo    服务器: 192.168.1.208:21
echo    用户名: test
echo    密码: 123
echo.
echo 💡 功能特色:
echo    ✅ 真实的文件上传下载
echo    ✅ 目录浏览和管理
echo    ✅ 文件删除和重命名
echo    ✅ 批量文件操作
echo    ✅ 可视化进度显示
echo.
pause