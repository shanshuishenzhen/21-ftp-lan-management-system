@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
title FTP教室管理系统 - 一键启动

echo.
echo ████████████████████████████████████████████████████████████
echo                  FTP教室管理系统
echo                   一键启动程序
echo ████████████████████████████████████████████████████████████
echo.

:: 获取本机IP地址
for /f "tokens=2 delims=:" %%i in ('ipconfig ^| findstr /C:"IPv4"') do (
    set LOCAL_IP=%%i
    set LOCAL_IP=!LOCAL_IP: =!
    goto :got_ip
)
:got_ip

echo 📊 系统信息:
echo    服务器IP: !LOCAL_IP!
echo    计算机名: %COMPUTERNAME%
echo    当前时间: %DATE% %TIME%
echo.

:: 检查端口占用并清理
echo [1/4] 检查并清理端口...
netstat -ano | findstr :8080 >nul 2>&1
if !errorlevel! equ 0 (
    echo ⚠️  端口8080已被占用，正在清理...
    for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8080') do (
        taskkill /PID %%a /F >nul 2>&1
    )
    timeout /t 2 >nul
)
echo ✅ 端口8080已清理

:: 检查Node.js环境
echo [2/4] 检查Node.js环境...
node --version >nul 2>&1
if !errorlevel! neq 0 (
    echo ❌ Node.js未安装
    echo 💡 请从 https://nodejs.org 下载安装Node.js 16+
    pause
    exit /b 1
)

for /f %%v in ('node --version 2^>^&1') do (
    echo ✅ Node.js版本: %%v
)

:: 检查项目文件
echo [3/4] 检查项目文件...
if not exist "final-start.js" (
    echo ❌ 未找到启动脚本 final-start.js
    echo 💡 请确保在项目根目录运行此脚本
    pause
    exit /b 1
)
echo ✅ 项目文件检查通过

:: 启动服务器
echo [4/4] 启动FTP教室系统...
echo.
echo ████████████████████████████████████████████████████████████
echo 🚀 系统启动中...
echo ████████████████████████████████████████████████████████████
echo.
echo 📍 启动后访问地址:
echo    🎯 教师管理端: http://!LOCAL_IP!:8080/professional-grid-clean.html
echo    👨‍🎓 学生客户端: http://!LOCAL_IP!:8080/client-app.html
echo    ⚕️ 系统状态: http://!LOCAL_IP!:8080/health
echo.
echo 💡 使用说明:
echo    - 默认管理员账户: admin / admin123
echo    - 系统启动后会自动打开浏览器
echo    - 学生机访问学生客户端地址即可连接
echo.
echo ⚠️  停止服务器: 在此窗口按 Ctrl+C
echo.
echo ████████████████████████████████████████████████████████████

:: 启动Node.js服务器（后台运行）
echo 🚀 正在启动服务器...
start /b node final-start.js

:: 等待服务器启动
echo ⏳ 等待服务器启动...
timeout /t 3 >nul

:: 自动打开浏览器（不等待服务器完全就绪）
echo 🌐 正在打开管理界面...
start http://!LOCAL_IP!:8080/professional-grid-clean.html

echo.
echo ████████████████████████████████████████████████████████████
echo ✅ 系统启动完成！浏览器已自动打开
echo ████████████████████████████████████████████████████████████
echo.
echo 📍 访问地址:
echo    🎯 教师管理端: http://!LOCAL_IP!:8080/professional-grid-clean.html
echo    👨‍🎓 学生客户端: http://!LOCAL_IP!:8080/client-app.html
echo    ⚕️ 系统状态: http://!LOCAL_IP!:8080/health
echo.
echo 👨‍🏫 默认账户: admin / admin123
echo.
echo ⚠️  要停止服务器，请运行 stop.bat
echo.
echo 💡 如果页面无法访问，请等待几秒后刷新浏览器
echo.

echo 按任意键退出启动器（服务器将继续运行）...
pause >nul