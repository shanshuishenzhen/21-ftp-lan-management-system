@echo off
chcp 65001 >nul
title 检查服务器状态

echo.
echo 服务器状态检查
echo.

echo [1] 检查Node.js进程...
tasklist | findstr node.exe
echo.

echo [2] 检查端口监听...
netstat -an | findstr :8080
echo.

echo [3] 检查防火墙状态...
netsh advfirewall show allprofiles state | findstr "State"
echo.

echo [4] 测试本地连接...
curl http://localhost:8080/health
echo.

echo [5] 测试网络连接...
curl http://192.168.1.208:8080/health
echo.

echo [6] 检查服务器日志...
echo 服务器应该显示连接请求日志
echo.

pause