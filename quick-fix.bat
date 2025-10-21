@echo off
chcp 65001 >nul
title 快速修复连接问题

echo.
echo ████████████████████████████████████████████████████████████
echo                  快速修复连接问题
echo ████████████████████████████████████████████████████████████
echo.

echo [1/4] 停止现有服务器...
taskkill /IM node.exe /F >nul 2>&1
echo ✅ 已停止现有服务器

echo [2/4] 清理端口...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8080 2^>nul') do (
    taskkill /PID %%a /F >nul 2>&1
)
echo ✅ 端口已清理

echo [3/4] 启动修复后的服务器...
echo 🚀 启动服务器（已移除安全限制）...
start /b node final-start.js

echo ⏳ 等待服务器启动...
timeout /t 5 >nul

echo [4/4] 测试连接...
curl -s http://localhost:8080/health >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ 服务器启动成功！
    
    echo 🚀 打开简单测试页面...
    start http://192.168.1.208:8080/simple-test.html
    
    echo.
    echo ✅ 修复完成！
    echo 📍 简单测试: http://192.168.1.208:8080/simple-test.html
    echo 📍 最小客户机: http://192.168.1.208:8080/minimal-client.html
    echo.
    echo 💡 如果测试页面显示"连接成功"，说明问题已解决
) else (
    echo ❌ 服务器启动失败
    echo 💡 请检查控制台错误信息
)

echo.
pause