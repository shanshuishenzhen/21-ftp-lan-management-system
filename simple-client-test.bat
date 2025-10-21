@echo off
title 简单客户机测试

echo 客户机连接测试
echo 服务器: 192.168.1.208:8080
echo.

echo 测试1: 网络连通
ping -n 2 192.168.1.208
echo.

echo 测试2: HTTP连接
curl http://192.168.1.208:8080/health
echo.

echo 测试3: 打开浏览器
start http://192.168.1.208:8080/simple-test.html

echo.
echo 测试完成
pause