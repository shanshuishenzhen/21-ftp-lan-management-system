@echo off
chcp 65001 >nul
title 启动修复后的客户机

echo.
echo ████████████████████████████████████████████████████████████
echo                启动修复后的客户机
echo ████████████████████████████████████████████████████████████
echo.

echo 📊 连接信息:
echo    客户机IP: 192.168.1.18
echo    服务器IP: 192.168.1.208
echo    端口: 8080
echo.

echo 🔍 检查干净服务器状态...
curl -s http://192.168.1.208:8080/health >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ 干净服务器运行正常
    echo.
    echo 🚀 启动测试页面...
    start http://192.168.1.208:8080/simple-test.html
    
    echo 🚀 启动最小客户机...
    start http://192.168.1.208:8080/minimal-client.html
    
    echo.
    echo ✅ 客户机已启动！
    echo.
    echo 📍 测试页面: http://192.168.1.208:8080/simple-test.html
    echo 📍 最小客户机: http://192.168.1.208:8080/minimal-client.html
    echo.
    echo 💡 如果测试页面显示"连接成功"，说明问题已彻底解决！
) else (
    echo ❌ 服务器无响应
    echo.
    echo 💡 请先启动干净服务器:
    echo    1. 运行: node clean-server.js
    echo    2. 或运行: quick-fix.bat
)

echo.
pause