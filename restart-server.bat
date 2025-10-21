@echo off
chcp 65001 >nul
title 重启服务器

echo.
echo ████████████████████████████████████████████████████████████
echo                    重启服务器
echo ████████████████████████████████████████████████████████████
echo.

echo [1/3] 停止现有服务器...
taskkill /IM node.exe /F >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ 已停止现有服务器
) else (
    echo ℹ️ 没有运行中的服务器
)

echo [2/3] 清理端口...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8080') do (
    taskkill /PID %%a /F >nul 2>&1
)
echo ✅ 端口已清理

echo [3/3] 启动服务器...
echo.
echo 🚀 正在启动服务器（已移除速率限制）...
start /b node final-start.js

echo ⏳ 等待服务器启动...
timeout /t 5 >nul

echo 🔍 检查服务器状态...
curl -s --connect-timeout 3 http://localhost:8080/health >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ 服务器启动成功！
    echo.
    echo 📍 访问地址:
    echo    教师端: http://192.168.1.208:8080/professional-grid-clean.html
    echo    最小客户机: http://192.168.1.208:8080/minimal-client.html
    echo    连接测试: http://192.168.1.208:8080/test-connection.html
) else (
    echo ❌ 服务器启动失败
    echo 💡 请检查错误信息
)

echo.
pause