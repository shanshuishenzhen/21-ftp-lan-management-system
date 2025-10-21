@echo off
chcp 65001 >nul
title FTP教室客户机启动器

echo.
echo ████████████████████████████████████████████████████████████
echo                FTP教室客户机启动器
echo ████████████████████████████████████████████████████████████
echo.

echo 📊 客户机信息:
echo    客户机IP: 192.168.1.18
echo    服务器IP: 192.168.1.208
echo    端口: 8080
echo.

echo 🔍 快速连接测试...
curl -s --connect-timeout 3 http://192.168.1.208:8080/health >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ 服务器连接正常
    echo.
    echo 🚀 启动基础客户机...
    start http://192.168.1.208:8080/basic-client.html
    echo.
    echo ✅ 客户机已启动！
    echo 📍 地址: http://192.168.1.208:8080/basic-client.html
) else (
    echo ❌ 服务器连接失败
    echo.
    echo 🔧 启动网络诊断工具...
    call diagnose-network.bat
)

echo.
pause