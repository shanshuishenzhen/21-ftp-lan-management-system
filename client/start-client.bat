@echo off
title FTP客户机连接工具
color 0A

echo ========================================
echo        FTP客户机连接工具
echo ========================================
echo.

:: 检查Python是否安装
python --version >nul 2>&1
if errorlevel 1 (
    echo 错误: 未检测到Python，请先安装Python 3.x
    echo 下载地址: https://www.python.org/downloads/
    pause
    exit /b 1
)

:: 安装必要的Python包
echo 正在检查Python依赖包...
pip install requests >nul 2>&1

:: 获取本机IP
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do (
    set "local_ip=%%a"
    goto :found_ip
)
:found_ip
set local_ip=%local_ip: =%

echo 本机IP地址: %local_ip%
echo.

:: 启动Python客户端
python ftp-client.py

pause