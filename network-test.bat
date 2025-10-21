@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
title 网络连接测试工具

echo ============================================================
echo              网络连接测试工具
echo ============================================================
echo.

:: 获取本机网络信息
echo [1/5] 本机网络信息
echo ----------------------------------------
ipconfig | findstr /C:"IPv4" /C:"子网掩码" /C:"默认网关"
echo.

:: 测试基本网络连通性
echo [2/5] 基本网络测试
echo ----------------------------------------
echo 测试本机回环...
ping -n 2 127.0.0.1 | findstr "TTL"
if !errorlevel! equ 0 (
    echo ✅ 本机回环正常
) else (
    echo ❌ 本机回环异常
)

echo 测试网关连通性...
for /f "tokens=2 delims=:" %%i in ('ipconfig ^| findstr /C:"默认网关"') do (
    set GATEWAY=%%i
    set GATEWAY=!GATEWAY: =!
    if defined GATEWAY (
        ping -n 2 !GATEWAY! | findstr "TTL" >nul
        if !errorlevel! equ 0 (
            echo ✅ 网关连通: !GATEWAY!
        ) else (
            echo ❌ 网关不通: !GATEWAY!
        )
    )
)

echo.

:: 测试DNS解析
echo [3/5] DNS解析测试
echo ----------------------------------------
nslookup www.baidu.com >nul 2>&1
if !errorlevel! equ 0 (
    echo ✅ DNS解析正常
) else (
    echo ❌ DNS解析异常
)

echo.

:: 测试HTTP服务
echo [4/5] HTTP服务测试
echo ----------------------------------------
set TEST_SERVERS=localhost 127.0.0.1 192.168.1.208

for %%s in (!TEST_SERVERS!) do (
    echo 测试HTTP服务: %%s:8080
    
    :: 测试端口连通性
    telnet %%s 8080 2>nul | findstr "Connected" >nul
    if !errorlevel! equ 0 (
        echo   ✅ 端口8080开放
    ) else (
        echo   ❌ 端口8080不通
    )
    
    :: 测试HTTP响应
    curl -s --connect-timeout 3 http://%%s:8080/health >nul 2>&1
    if !errorlevel! equ 0 (
        echo   ✅ HTTP服务响应正常
        curl -s http://%%s:8080/health
    ) else (
        echo   ❌ HTTP服务无响应
    )
    echo.
)

:: 防火墙检查
echo [5/5] 防火墙检查
echo ----------------------------------------
echo 检查Windows防火墙状态...
netsh advfirewall show allprofiles state | findstr "状态"

echo.
echo 检查端口8080防火墙规则...
netsh advfirewall firewall show rule name=all | findstr "8080" >nul
if !errorlevel! equ 0 (
    echo ✅ 找到端口8080的防火墙规则
) else (
    echo ❌ 未找到端口8080的防火墙规则
    echo.
    echo 💡 建议添加防火墙规则:
    echo netsh advfirewall firewall add rule name="FTP-Web-Server" dir=in action=allow protocol=TCP localport=8080
)

echo.
echo ============================================================
echo 📊 网络测试完成
echo ============================================================
echo.
echo 💡 如果发现问题:
echo    1. 网络连通性问题 - 检查网线、WiFi连接
echo    2. DNS问题 - 更换DNS服务器 (8.8.8.8)
echo    3. 防火墙问题 - 临时关闭防火墙测试
echo    4. 服务器问题 - 确认服务器正在运行
echo.

pause