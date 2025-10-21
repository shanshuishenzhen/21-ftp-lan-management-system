@echo off
setlocal
chcp 65001 >nul
title 一键解决连接问题

echo.
echo ████████████████████████████████████████████████████████████
echo                  一键解决连接问题
echo ████████████████████████████████████████████████████████████
echo.

:: 确保在正确目录
cd /d "%~dp0"

echo [1/3] 停止现有服务器并清理...
taskkill /IM node.exe /F >nul 2>&1
timeout /t 1 >nul

echo [2/3] 启动干净服务器...
if exist "clean-server.js" (
    echo ✅ 找到clean-server.js
    echo 🚀 启动服务器...
    start /b node clean-server.js
    
    echo ⏳ 等待服务器启动...
    timeout /t 3 >nul
    
    echo [3/3] 测试并打开客户机...
    curl -s http://localhost:8080/health >nul 2>&1
    if !errorlevel! equ 0 (
        echo ✅ 服务器启动成功！
        echo.
        echo 🚀 打开测试页面...
        start http://192.168.1.208:8080/simple-test.html
        echo.
        echo ✅ 解决方案部署完成！
        echo 📍 测试页面: http://192.168.1.208:8080/simple-test.html
        echo 💡 如果显示"连接成功"，问题已彻底解决
    ) else (
        echo ❌ 服务器启动失败
    )
) else (
    echo ❌ 未找到clean-server.js文件
    echo 💡 请确保在项目根目录运行此脚本
)

echo.
pause