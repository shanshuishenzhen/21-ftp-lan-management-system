@echo off
chcp 65001 >nul
title 最终客户机测试

echo.
echo ████████████████████████████████████████████████████████████
echo                  最终客户机测试
echo ████████████████████████████████████████████████████████████
echo.

echo 🔍 验证服务器状态...
curl -s http://192.168.1.208:8080/health >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ 服务器连接成功！
    echo.
    echo 🚀 打开客户机测试页面...
    start http://192.168.1.208:8080/simple-test.html
    
    echo 🚀 打开最小客户机...
    start http://192.168.1.208:8080/minimal-client.html
    
    echo.
    echo ✅ 客户机已启动！
    echo.
    echo 📍 测试页面: http://192.168.1.208:8080/simple-test.html
    echo 📍 最小客户机: http://192.168.1.208:8080/minimal-client.html
    echo.
    echo 💡 验证步骤:
    echo    1. 测试页面应显示"连接成功！状态: ok"
    echo    2. 最小客户机应能正常连接和注册
    echo    3. 如果都成功，连接问题已彻底解决！
) else (
    echo ❌ 服务器连接失败
    echo 💡 请先确保服务器正在运行
)

echo.
pause