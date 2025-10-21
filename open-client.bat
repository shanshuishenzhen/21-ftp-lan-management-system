@echo off
chcp 65001 >nul
title 打开客户机

echo.
echo 🚀 打开FTP教室客户机...
echo.

echo 📍 测试页面: http://192.168.1.208:8080/simple-test.html
start http://192.168.1.208:8080/simple-test.html

echo 📍 最小客户机: http://192.168.1.208:8080/minimal-client.html
start http://192.168.1.208:8080/minimal-client.html

echo.
echo ✅ 客户机已打开！
echo.
echo 💡 验证步骤:
echo    1. 测试页面应显示"连接成功"
echo    2. 最小客户机应能正常连接
echo.
pause