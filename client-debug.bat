@echo off
setlocal
chcp 65001 >nul
title 客户机连接调试工具

echo.
echo 客户机连接调试工具
echo 服务器: 192.168.1.208:8080
echo 客户机: 192.168.1.18
echo.

echo [1/5] 基本网络测试...
ping -n 1 192.168.1.208
if %errorlevel% neq 0 (
    echo 网络不通，请检查网络连接
    pause
    exit /b 1
)

echo [2/5] 端口测试...
telnet 192.168.1.208 8080
echo 端口测试完成

echo [3/5] HTTP连接测试...
curl -v http://192.168.1.208:8080/health
echo.

echo [4/5] 浏览器测试...
start http://192.168.1.208:8080/simple-test.html

echo [5/5] 完成
echo 如果浏览器页面显示连接成功，说明问题已解决
echo.
pause