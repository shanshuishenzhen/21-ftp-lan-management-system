@echo off
chcp 65001 >nul
title 启动干净服务器

echo.
echo ████████████████████████████████████████████████████████████
echo                  启动干净服务器
echo ████████████████████████████████████████████████████████████
echo.

echo [1/3] 停止现有服务器...
taskkill /IM node.exe /F >nul 2>&1
echo ✅ 已停止现有服务器

echo [2/3] 启动干净版服务器...
echo 🚀 启动完全干净的服务器（无安全限制）...
start /b node "%~dp0clean-server.js"

echo ⏳ 等待服务器启动...
timeout /t 3 >nul

echo [3/3] 测试并启动客户机...
curl -s http://localhost:8080/health >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ 服务器启动成功！
    echo.
    echo 🚀 启动测试页面...
    start http://192.168.1.208:8080/simple-test.html
    
    echo 🚀 启动最小客户机...
    start http://192.168.1.208:8080/minimal-client.html
    
    echo.
    echo ✅ 启动完成！
    echo 📍 测试页面: http://192.168.1.208:8080/simple-test.html
    echo 📍 最小客户机: http://192.168.1.208:8080/minimal-client.html
) else (
    echo ❌ 服务器启动失败
)

echo.
pause