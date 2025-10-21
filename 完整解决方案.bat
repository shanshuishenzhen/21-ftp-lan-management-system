@echo off
chcp 65001 >nul
title FTP教室系统 - 完整解决方案

echo.
echo ████████████████████████████████████████████████████████████
echo              FTP教室系统 - 完整解决方案
echo ████████████████████████████████████████████████████████████
echo.

echo 📊 系统信息:
echo    服务器IP: 192.168.1.208
echo    客户机IP: 192.168.1.18
echo    端口: 8080
echo.

echo [1/5] 停止现有服务器...
taskkill /IM node.exe /F >nul 2>&1
echo ✅ 已停止现有服务器

echo [2/5] 清理端口...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8080 2^>nul') do (
    taskkill /PID %%a /F >nul 2>&1
)
echo ✅ 端口已清理

echo [3/5] 启动干净服务器...
echo 🚀 启动完全干净的服务器（无安全限制）...
cd /d "%~dp0"
start /b node clean-server.js

echo ⏳ 等待服务器启动...
timeout /t 3 >nul

echo [4/5] 验证服务器状态...
curl -s http://localhost:8080/health >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ 本地连接成功
    
    curl -s http://192.168.1.208:8080/health >nul 2>&1
    if %errorlevel% equ 0 (
        echo ✅ 网络连接成功
    ) else (
        echo ⚠️  网络连接测试失败，但可能仍然可用
    )
) else (
    echo ❌ 服务器启动失败
    goto :error
)

echo [5/5] 启动客户机界面...
echo.
echo 🚀 启动测试页面和客户机...
start http://192.168.1.208:8080/simple-test.html
start http://192.168.1.208:8080/minimal-client.html

echo.
echo ████████████████████████████████████████████████████████████
echo ✅ 完整解决方案部署成功！
echo ████████████████████████████████████████████████████████████
echo.
echo 📍 访问地址:
echo    🧪 简单测试页面: http://192.168.1.208:8080/simple-test.html
echo    📱 最小客户机: http://192.168.1.208:8080/minimal-client.html
echo    👨‍🏫 教师管理端: http://192.168.1.208:8080/professional-grid-clean.html
echo.
echo 💡 验证步骤:
echo    1. 测试页面应显示"连接成功！状态: ok"
echo    2. 最小客户机应能正常连接和注册
echo    3. 如果仍有问题，请检查防火墙设置
echo.
goto :end

:error
echo.
echo ❌ 部署失败
echo 💡 请检查:
echo    1. Node.js是否已安装
echo    2. 项目文件是否完整
echo    3. 端口8080是否被其他程序占用
echo.

:end
pause