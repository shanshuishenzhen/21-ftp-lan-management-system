@echo off
title 多媒体教室客户机
color 0B

echo ========================================
echo      多媒体教室客户机启动程序
echo ========================================
echo.

:: 检查Python
python --version >nul 2>&1
if errorlevel 1 (
    echo 错误: 未检测到Python
    echo 请安装Python 3.x: https://www.python.org/downloads/
    pause
    exit /b 1
)

:: 安装依赖
echo 正在安装Python依赖包...
pip install requests psutil >nul 2>&1

:: 获取本机信息
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do (
    set "local_ip=%%a"
    goto :found_ip
)
:found_ip
set local_ip=%local_ip: =%

echo 本机IP地址: %local_ip%
echo.

:: 获取服务器地址
set /p server_ip="请输入教师机IP地址: "
if "%server_ip%"=="" (
    echo 错误: 服务器地址不能为空
    pause
    exit /b 1
)

echo.
echo ========================================
echo 请选择运行模式:
echo ========================================
echo 1. FTP客户端模式 (文件传输)
echo 2. 状态报告模式 (向教师机报告状态)
echo 3. 完整模式 (同时运行FTP和状态报告)
echo 4. 退出
echo.
set /p mode="请选择模式 (1-4): "

if "%mode%"=="1" goto :ftp_mode
if "%mode%"=="2" goto :status_mode
if "%mode%"=="3" goto :full_mode
if "%mode%"=="4" goto :exit
goto :menu

:ftp_mode
echo.
echo 启动FTP客户端模式...
python ftp-client.py
goto :end

:status_mode
echo.
echo 启动状态报告模式...
python status-reporter.py
goto :end

:full_mode
echo.
echo 启动完整模式...
echo 将同时运行FTP客户端和状态报告
echo.

:: 在新窗口启动状态报告
start "状态报告" cmd /c "python status-reporter.py & pause"

:: 等待2秒让状态报告启动
timeout /t 2 /nobreak >nul

:: 在当前窗口启动FTP客户端
echo 启动FTP客户端...
python ftp-client.py
goto :end

:exit
echo 退出程序
goto :end

:end
echo.
echo 程序已结束
pause