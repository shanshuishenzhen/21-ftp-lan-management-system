@echo off
chcp 65001 >nul
title 测试客户机连接

echo.
echo ████████████████████████████████████████████████████████████
echo                  测试客户机连接
echo ████████████████████████████████████████████████████████████
echo.

echo 🔍 测试服务器连接...
curl -s http://192.168.1.208:8080/health >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ 服务器连接成功
    echo.
    echo 🚀 打开测试页面...
    start http://192.168.1.208:8080/simple-test.html
    echo.
    echo 📍 测试地址: http://192.168.1.208:8080/simple-test.html
    echo 💡 如果页面显示"连接成功"，问题已解决
) else (
    echo ❌ 服务器连接失败
    echo.
    echo 💡 请先启动服务器:
    echo    双击运行: start-clean.bat
)

echo.
pause