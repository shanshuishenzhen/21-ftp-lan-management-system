@echo off
chcp 65001 >nul
title 立即测试连接

echo.
echo 测试连接状态...
echo.

echo 🔍 测试本地连接...
curl http://localhost:8080/health
echo.

echo 🔍 测试网络连接...
curl http://192.168.1.208:8080/health
echo.

echo 🚀 打开测试页面...
start http://192.168.1.208:8080/simple-test.html

echo.
echo ✅ 测试完成！
echo 📍 测试页面已打开: http://192.168.1.208:8080/simple-test.html
echo.
pause