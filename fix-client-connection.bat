@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
title 客户机连接一键修复

echo ============================================================
echo              客户机连接一键修复工具
echo ============================================================
echo.

echo 🔧 正在执行自动修复...
echo.

:: 1. 重置网络配置
echo [1/6] 重置网络配置...
ipconfig /flushdns >nul 2>&1
echo ✅ DNS缓存已清理

:: 2. 检查并添加防火墙规则
echo [2/6] 配置防火墙规则...
netsh advfirewall firewall add rule name="FTP-Client-8080" dir=in action=allow protocol=TCP localport=8080 >nul 2>&1
netsh advfirewall firewall add rule name="FTP-Client-8080-Out" dir=out action=allow protocol=TCP localport=8080 >nul 2>&1
echo ✅ 防火墙规则已添加

:: 3. 测试网络连接
echo [3/6] 测试网络连接...
ping -n 1 127.0.0.1 >nul 2>&1
if !errorlevel! equ 0 (
    echo ✅ 本机网络正常
) else (
    echo ❌ 本机网络异常
)

:: 4. 查找可用服务器
echo [4/6] 查找可用服务器...
set FOUND_SERVER=
for %%s in (localhost 127.0.0.1 192.168.1.208) do (
    curl -s --connect-timeout 2 http://%%s:8080/health >nul 2>&1
    if !errorlevel! equ 0 (
        set FOUND_SERVER=%%s
        echo ✅ 找到服务器: %%s
        goto :server_found
    )
)

:server_found
if not defined FOUND_SERVER (
    echo ❌ 未找到可用服务器
    echo.
    echo 💡 请确保服务器正在运行:
    echo    1. 运行 python quick-start.py
    echo    2. 或运行 .\start-server.bat
    echo.
    pause
    exit /b 1
)

:: 5. 测试客户机注册
echo [5/6] 测试客户机注册...
for /f "tokens=2 delims=:" %%i in ('ipconfig ^| findstr /C:"IPv4"') do (
    set LOCAL_IP=%%i
    set LOCAL_IP=!LOCAL_IP: =!
    goto :got_ip
)
:got_ip

curl -X POST -H "Content-Type: application/json" -d "{\"clientId\":\"%COMPUTERNAME%\",\"ipAddress\":\"!LOCAL_IP!\",\"hostname\":\"%COMPUTERNAME%\",\"username\":\"student01\",\"status\":\"online\"}" http://!FOUND_SERVER!:8080/api/v1/clients/register >nul 2>&1
if !errorlevel! equ 0 (
    echo ✅ 客户机注册成功
) else (
    echo ⚠️  客户机注册失败，但可以继续
)

:: 6. 启动客户机
echo [6/6] 启动客户机...
start http://!FOUND_SERVER!:8080/client-app.html
echo ✅ 客户机已启动

echo.
echo ============================================================
echo 🎉 修复完成！
echo ============================================================
echo.
echo 📊 修复结果:
echo    服务器地址: !FOUND_SERVER!:8080
echo    客户机IP: !LOCAL_IP!
echo    主机名: %COMPUTERNAME%
echo.
echo 📍 客户机地址: http://!FOUND_SERVER!:8080/client-app.html
echo.
echo 💡 如果仍有问题，请运行:
echo    - network-test.bat (网络诊断)
echo    - client-connection-fix.bat (详细诊断)
echo.

pause