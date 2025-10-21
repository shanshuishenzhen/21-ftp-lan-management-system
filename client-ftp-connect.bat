@echo off
title FTP客户端连接工具
color 0A

echo ========================================
echo      FTP多媒体教室客户端连接工具
echo ========================================
echo.

:: 获取本机IP地址
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do (
    set "ip=%%a"
    goto :found_ip
)
:found_ip
set ip=%ip: =%
echo 本机IP地址: %ip%
echo.

:: 设置服务器地址
set /p server_ip="请输入FTP服务器IP地址 (默认: 192.168.1.100): "
if "%server_ip%"=="" set server_ip=192.168.1.100

:: 设置用户名
set /p username="请输入用户名 (例如: student01): "
if "%username%"=="" (
    echo 错误: 用户名不能为空
    pause
    goto :eof
)

:: 设置密码
set /p password="请输入密码 (默认: student123): "
if "%password%"=="" set password=student123

echo.
echo ========================================
echo 连接信息确认
echo ========================================
echo 服务器地址: %server_ip%
echo 用户名: %username%
echo 密码: %password%
echo.
set /p confirm="确认连接? (Y/N): "
if /i not "%confirm%"=="Y" goto :eof

echo.
echo 正在连接到FTP服务器...
echo.

:: 创建FTP命令文件
echo open %server_ip% 21 > ftp_commands.txt
echo %username% >> ftp_commands.txt
echo %password% >> ftp_commands.txt
echo binary >> ftp_commands.txt
echo pwd >> ftp_commands.txt
echo ls >> ftp_commands.txt
echo quit >> ftp_commands.txt

:: 执行FTP连接
ftp -s:ftp_commands.txt

:: 清理临时文件
del ftp_commands.txt

echo.
echo ========================================
echo FTP连接已断开
echo ========================================
echo.

:: 提供常用操作选项
:menu
echo 请选择操作:
echo 1. 重新连接
echo 2. 上传文件
echo 3. 下载文件
echo 4. 查看帮助
echo 5. 退出
echo.
set /p choice="请输入选项 (1-5): "

if "%choice%"=="1" goto :eof
if "%choice%"=="2" goto :upload
if "%choice%"=="3" goto :download
if "%choice%"=="4" goto :help
if "%choice%"=="5" goto :exit
goto :menu

:upload
echo.
echo ========================================
echo 文件上传
echo ========================================
set /p local_file="请输入要上传的文件路径: "
if not exist "%local_file%" (
    echo 错误: 文件不存在
    goto :menu
)

echo open %server_ip% 21 > ftp_upload.txt
echo %username% >> ftp_upload.txt
echo %password% >> ftp_upload.txt
echo binary >> ftp_upload.txt
echo put "%local_file%" >> ftp_upload.txt
echo quit >> ftp_upload.txt

ftp -s:ftp_upload.txt
del ftp_upload.txt

echo 文件上传完成
goto :menu

:download
echo.
echo ========================================
echo 文件下载
echo ========================================
set /p remote_file="请输入要下载的文件名: "
set /p local_path="请输入保存路径 (默认: 当前目录): "
if "%local_path%"=="" set local_path=.

echo open %server_ip% 21 > ftp_download.txt
echo %username% >> ftp_download.txt
echo %password% >> ftp_download.txt
echo binary >> ftp_download.txt
echo get "%remote_file%" "%local_path%\%remote_file%" >> ftp_download.txt
echo quit >> ftp_download.txt

ftp -s:ftp_download.txt
del ftp_download.txt

echo 文件下载完成
goto :menu

:help
echo.
echo ========================================
echo 使用帮助
echo ========================================
echo.
echo 1. 确保网络连接正常
echo 2. 确认服务器IP地址正确
echo 3. 使用正确的用户名和密码
echo 4. 上传文件时请使用完整路径
echo 5. 如有问题请联系老师
echo.
echo 常用FTP命令:
echo   ls    - 列出文件
echo   pwd   - 显示当前目录
echo   cd    - 切换目录
echo   put   - 上传文件
echo   get   - 下载文件
echo   mkdir - 创建目录
echo   delete- 删除文件
echo.
goto :menu

:exit
echo 感谢使用FTP客户端连接工具！
pause
exit