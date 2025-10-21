@echo off
title 网络连接诊断

echo 网络连接诊断工具
echo 目标: 192.168.1.208:8080
echo.

echo === 基本信息 ===
echo 本机IP配置:
ipconfig | findstr "IPv4"
echo.

echo 本机计算机名: %COMPUTERNAME%
echo 当前用户: %USERNAME%
echo.

echo === 网络测试 ===
echo 1. Ping测试:
ping -n 3 192.168.1.208
echo.

echo 2. 路由跟踪:
tracert -h 5 192.168.1.208
echo.

echo 3. 端口连接测试:
telnet 192.168.1.208 8080
echo.

echo === HTTP测试 ===
curl -I http://192.168.1.208:8080/health
echo.

echo 诊断完成
pause