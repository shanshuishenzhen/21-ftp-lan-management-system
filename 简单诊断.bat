@echo off
chcp 65001 >nul
title 简单系统诊断
color 0B

echo ========================================
echo        FTP教室系统简单诊断
echo ========================================
echo.

:: 检查项目目录
echo [1/6] 检查项目目录...
if exist "package.json" (
    echo ✅ 在正确的项目目录中
) else (
    echo ❌ 不在项目目录中，请切换到项目根目录
    pause
    exit /b 1
)

:: 检查Node.js
echo.
echo [2/6] 检查Node.js环境...
node --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Node.js未安装
    echo 💡 请从 https://nodejs.org 下载安装Node.js
) else (
    echo ✅ Node.js已安装
    node --version
)

:: 检查npm
echo.
echo [3/6] 检查npm...
npm --version >nul 2>&1
if errorlevel 1 (
    echo ❌ npm不可用
) else (
    echo ✅ npm可用
    npm --version
)

:: 检查依赖
echo.
echo [4/6] 检查项目依赖...
if exist "node_modules" (
    echo ✅ 依赖已安装
) else (
    echo ⚠️ 依赖未安装，正在安装...
    npm install
    if errorlevel 1 (
        echo ❌ 依赖安装失败
    ) else (
        echo ✅ 依赖安装成功
    )
)

:: 检查编译
echo.
echo [5/6] 检查代码编译...
if exist "dist" (
    echo ✅ 代码已编译
) else (
    echo ⚠️ 代码未编译，正在编译...
    npm run build
    if errorlevel 1 (
        echo ❌ 代码编译失败
    ) else (
        echo ✅ 代码编译成功
    )
)

:: 检查端口
echo.
echo [6/6] 检查端口占用...
netstat -an | findstr :21 >nul
if errorlevel 1 (
    echo ✅ 端口21空闲
) else (
    echo ⚠️ 端口21被占用
)

netstat -an | findstr :3000 >nul
if errorlevel 1 (
    echo ✅ 端口3000空闲
) else (
    echo ⚠️ 端口3000被占用
)

echo.
echo ========================================
echo           诊断完成
echo ========================================
echo.

echo 💡 下一步操作:
echo.
echo 如果所有检查都通过:
echo   运行: test-ftp-system.bat
echo.
echo 如果有问题需要详细调试:
echo   运行: 开始调试.bat
echo.
echo 如果需要修复网络连接:
echo   运行: fix-connection-issue.bat
echo.

pause