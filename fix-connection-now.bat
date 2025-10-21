@echo off
chcp 65001 >nul
title 立即修复连接问题

echo.
echo ████████████████████████████████████████████████████████████
echo                立即修复连接问题
echo ████████████████████████████████████████████████████████████
echo.

echo [1/4] 停止所有Node.js进程...
taskkill /IM node.exe /F >nul 2>&1
echo ✅ 已停止现有服务器

echo [2/4] 清理端口8080...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8080 2^>nul') do (
    taskkill /PID %%a /F >nul 2>&1
)
echo ✅ 端口已清理

echo [3/4] 启动修复后的服务器...
echo 🚀 启动服务器（已移除所有安全限制）...
start /b node final-start.js

echo ⏳ 等待服务器启动...
timeout /t 3 >nul

echo [4/4] 测试连接...
curl -s http://localhost:8080/health >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ 本地连接成功
    
    curl -s http://192.168.1.208:8080/health >nul 2>&1
    if %errorlevel% equ 0 (
        echo ✅ 网络连接成功
        echo.
        echo 🚀 打开测试页面...
        start http://192.168.1.208:8080/simple-test.html
        echo.
        echo ✅ 修复完成！
        echo 📍 测试地址: http://192.168.1.208:8080/simple-test.html
        echo 📍 最小客户机: http://192.168.1.208:8080/minimal-client.html
    ) else (
        echo ❌ 网络连接失败
    )
) else (
    echo ❌ 服务器启动失败
)

echo.
pause