@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
title 自动测试程序

echo.
echo ████████████████████████████████████████████████████████████
echo                    自动测试程序
echo ████████████████████████████████████████████████████████████
echo.

set SERVER_IP=192.168.1.208
set CLIENT_IP=192.168.1.18
set PORT=8080
set TEST_PASSED=0
set TEST_FAILED=0

echo 📊 测试配置:
echo    服务器IP: %SERVER_IP%
echo    客户机IP: %CLIENT_IP%
echo    端口: %PORT%
echo.

echo ████████████████████████████████████████████████████████████
echo 开始自动测试...
echo ████████████████████████████████████████████████████████████
echo.

:: 测试1: 检查服务器进程
echo [测试1/8] 检查服务器进程...
tasklist | findstr "node.exe" >nul 2>&1
if !errorlevel! equ 0 (
    echo ✅ Node.js进程正在运行
    set /a TEST_PASSED+=1
) else (
    echo ❌ Node.js进程未运行
    set /a TEST_FAILED+=1
)

:: 测试2: 检查端口监听
echo [测试2/8] 检查端口监听...
netstat -an | findstr "0.0.0.0:%PORT%" >nul 2>&1
if !errorlevel! equ 0 (
    echo ✅ 端口%PORT%正在监听所有接口
    set /a TEST_PASSED+=1
) else (
    netstat -an | findstr "127.0.0.1:%PORT%" >nul 2>&1
    if !errorlevel! equ 0 (
        echo ⚠️  端口%PORT%只监听本地接口
        set /a TEST_FAILED+=1
    ) else (
        echo ❌ 端口%PORT%未监听
        set /a TEST_FAILED+=1
    )
)

:: 测试3: 本地连接测试
echo [测试3/8] 本地连接测试...
curl -s --connect-timeout 3 http://localhost:%PORT%/health >nul 2>&1
if !errorlevel! equ 0 (
    echo ✅ 本地连接成功
    set /a TEST_PASSED+=1
) else (
    echo ❌ 本地连接失败
    set /a TEST_FAILED+=1
)

:: 测试4: 网络连接测试
echo [测试4/8] 网络连接测试...
curl -s --connect-timeout 3 http://%SERVER_IP%:%PORT%/health >nul 2>&1
if !errorlevel! equ 0 (
    echo ✅ 网络连接成功
    set /a TEST_PASSED+=1
) else (
    echo ❌ 网络连接失败
    set /a TEST_FAILED+=1
)

:: 测试5: 网络连通性
echo [测试5/8] 网络连通性测试...
ping -n 1 -w 1000 %SERVER_IP% >nul 2>&1
if !errorlevel! equ 0 (
    echo ✅ 网络连通正常
    set /a TEST_PASSED+=1
) else (
    echo ❌ 网络连通失败
    set /a TEST_FAILED+=1
)

:: 测试6: 防火墙检查
echo [测试6/8] 防火墙检查...
netsh advfirewall show allprofiles state | findstr "ON" >nul 2>&1
if !errorlevel! equ 0 (
    echo ⚠️  Windows防火墙已启用
    set /a TEST_FAILED+=1
) else (
    echo ✅ Windows防火墙已关闭
    set /a TEST_PASSED+=1
)

:: 测试7: API测试
echo [测试7/8] API功能测试...
curl -s --connect-timeout 3 http://%SERVER_IP%:%PORT%/api/v1/client-info >nul 2>&1
if !errorlevel! equ 0 (
    echo ✅ API接口正常
    set /a TEST_PASSED+=1
) else (
    echo ❌ API接口异常
    set /a TEST_FAILED+=1
)

:: 测试8: 静态文件测试
echo [测试8/8] 静态文件测试...
curl -s --connect-timeout 3 http://%SERVER_IP%:%PORT%/simple-test.html >nul 2>&1
if !errorlevel! equ 0 (
    echo ✅ 静态文件服务正常
    set /a TEST_PASSED+=1
) else (
    echo ❌ 静态文件服务异常
    set /a TEST_FAILED+=1
)

echo.
echo ████████████████████████████████████████████████████████████
echo 测试结果汇总
echo ████████████████████████████████████████████████████████████
echo.
echo 📊 测试统计:
echo    ✅ 通过: %TEST_PASSED%/8
echo    ❌ 失败: %TEST_FAILED%/8
echo.

if %TEST_FAILED% equ 0 (
    echo 🎉 所有测试通过！系统运行正常
    echo.
    echo 🚀 自动启动客户机...
    start http://%SERVER_IP%:%PORT%/simple-test.html
    start http://%SERVER_IP%:%PORT%/minimal-client.html
    echo.
    echo ✅ 客户机已启动，连接问题已解决！
) else (
    echo ⚠️  发现 %TEST_FAILED% 个问题，正在自动修复...
    echo.
    
    :: 自动修复
    if %TEST_FAILED% gtr 4 (
        echo 🔧 问题较多，执行完整修复...
        call :full_repair
    ) else (
        echo 🔧 执行快速修复...
        call :quick_repair
    )
)

goto :end

:full_repair
echo.
echo [修复1/3] 停止现有服务器...
taskkill /IM node.exe /F >nul 2>&1

echo [修复2/3] 启动干净服务器...
cd /d "%~dp0"
start /b node clean-server.js

echo [修复3/3] 等待服务器启动...
timeout /t 5 >nul

echo ✅ 完整修复完成，重新测试...
timeout /t 2 >nul
goto :retest

:quick_repair
echo.
echo [快速修复] 重启服务器...
taskkill /IM node.exe /F >nul 2>&1
timeout /t 1 >nul
cd /d "%~dp0"
start /b node clean-server.js
timeout /t 3 >nul

echo ✅ 快速修复完成，重新测试...
goto :retest

:retest
echo.
echo 🔄 重新测试连接...
curl -s --connect-timeout 3 http://%SERVER_IP%:%PORT%/health >nul 2>&1
if !errorlevel! equ 0 (
    echo ✅ 修复成功！连接正常
    echo.
    echo 🚀 启动客户机...
    start http://%SERVER_IP%:%PORT%/simple-test.html
    start http://%SERVER_IP%:%PORT%/minimal-client.html
    echo.
    echo ✅ 问题已解决，客户机已启动！
) else (
    echo ❌ 修复失败，需要手动检查
    echo.
    echo 💡 建议检查:
    echo    1. Node.js是否正确安装
    echo    2. 项目文件是否完整
    echo    3. 网络配置是否正确
    echo    4. 防火墙设置
)

:end
echo.
echo ████████████████████████████████████████████████████████████
echo 自动测试程序完成
echo ████████████████████████████████████████████████████████████
echo.
pause