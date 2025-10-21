@echo off
chcp 65001 >nul
title 简单客户机启动器

echo.
echo ████████████████████████████████████████████████████████████
echo                  简单客户机启动器
echo ████████████████████████████████████████████████████████████
echo.

echo 📊 客户机信息:
echo    IP地址: 192.168.1.18
echo    FTP教室服务器: 192.168.1.208:8080
echo.

echo 🚀 正在启动简单客户机...
echo.

:: 直接打开简化版客户机
start http://192.168.1.208:8080/simple-client.html

echo ✅ 简单客户机已启动！
echo.
echo 📍 访问地址: http://192.168.1.208:8080/simple-client.html
echo.
echo 💡 如果页面无法打开，请:
echo    1. 确认服务器已启动
echo    2. 检查网络连接
echo    3. 尝试手动访问上述地址
echo.

pause