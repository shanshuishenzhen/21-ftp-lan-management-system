@echo off
echo 基础连接测试
echo.

echo 步骤1: 测试网络
ping 192.168.1.208
echo.

echo 步骤2: 测试HTTP
curl http://192.168.1.208:8080/health
echo.

echo 步骤3: 打开浏览器
start http://192.168.1.208:8080/simple-test.html

echo.
echo 完成
pause