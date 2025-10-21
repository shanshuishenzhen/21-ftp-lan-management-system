@echo off
chcp 65001 >nul
title 系统测试

echo.
echo ████████████████████████████████████████████████████████████
echo                  FTP教室系统测试
echo ████████████████████████████████████████████████████████████
echo.

echo [1/3] 检查Node.js环境...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Node.js未安装
    pause
    exit /b 1
) else (
    for /f %%v in ('node --version 2^>^&1') do (
        echo ✅ Node.js版本: %%v
    )
)

echo [2/3] 检查项目文件...
if not exist "final-start.js" (
    echo ❌ 未找到final-start.js
    pause
    exit /b 1
) else (
    echo ✅ 核心文件存在
)

echo [3/3] 检查端口状态...
netstat -ano | findstr :8080 >nul 2>&1
if %errorlevel% equ 0 (
    echo ⚠️  端口8080被占用
) else (
    echo ✅ 端口8080可用
)

echo.
echo ████████████████████████████████████████████████████████████
echo ✅ 系统检查完成，可以启动服务器
echo ████████████████████████████████████████████████████████████
echo.
echo 💡 运行 start.bat 启动系统
echo.

pause