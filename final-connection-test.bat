@echo off
title 最终连接测试验证
color 0A

echo ========================================
echo      FTP系统最终连接测试
echo ========================================
echo.

:: 获取服务器IP
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do (
    set "server_ip=%%a"
    goto :found_ip
)
:found_ip
set server_ip=%server_ip: =%

echo 🖥️ 服务器IP地址: %server_ip%
echo 📅 测试时间: %date% %time%
echo.

:: 1. 检查服务器状态
echo [1/5] 检查FTP服务器状态...
netstat -an | findstr :21 >nul
if errorlevel 1 (
    echo ❌ FTP服务器未启动
    echo 💡 请先运行: test-ftp-system.bat
    pause
    exit /b 1
) else (
    echo ✅ FTP服务器正在运行
    netstat -an | findstr :21
)

:: 2. 检查Web服务器状态
echo.
echo [2/5] 检查Web服务器状态...
netstat -an | findstr :3000 >nul
if errorlevel 1 (
    echo ❌ Web服务器未启动
) else (
    echo ✅ Web服务器正在运行
    netstat -an | findstr :3000
)

:: 3. 测试本地FTP连接
echo.
echo [3/5] 测试本地FTP连接...
(
echo open localhost 21
echo teacher
echo teacher123
echo pwd
echo quit
) > test_local_ftp.txt

echo 使用教师账户测试本地连接:
ftp -s:test_local_ftp.txt
del test_local_ftp.txt

:: 4. 测试外部IP连接
echo.
echo [4/5] 测试外部IP连接...
(
echo open %server_ip% 21
echo teacher
echo teacher123
echo pwd
echo quit
) > test_external_ftp.txt

echo 使用教师账户测试外部IP连接:
ftp -s:test_external_ftp.txt
del test_external_ftp.txt

:: 5. 生成客户机连接信息
echo.
echo [5/5] 生成客户机连接信息...

echo.
echo ========================================
echo         连接测试结果
echo ========================================
echo.
echo ✅ 服务器配置验证完成
echo.
echo 📋 客户机连接信息:
echo    服务器地址: %server_ip%
echo