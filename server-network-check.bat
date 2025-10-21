@echo off
title FTP服务器网络诊断
color 0C

echo ========================================
echo      FTP服务器网络诊断工具
echo ========================================
echo.

:: 获取服务器IP信息
echo [1/7] 服务器网络信息:
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do (
    set "server_ip=%%a"
    goto :found_server_ip
)
:found_server_ip
set server_ip=%server_ip: =%
echo ✅ 服务器IP地址: %server_ip%

:: 显示所有网络接口
echo.
echo 所有网络接口:
ipconfig | findstr /C:"适配器" /C:"IPv4"

:: 检查端口监听状态
echo.
echo [2/7] 检查端口监听状态:
echo FTP端口21监听状态:
netstat -an | findstr :21
echo.
echo Web端口3000监听状态:
netstat -an | findstr :3000

:: 检查进程状态
echo.
echo [3/7] 检查相关进程:
echo Node.js进程:
tasklist | findstr node.exe
echo.

:: 检查防火墙状态
echo.
echo [4/7] 检查Windows防火墙:
netsh advfirewall show allprofiles | findstr /C:"状态" /C:"State"

:: 测试本地连接
echo.
echo [5/7] 测试本地FTP连接:
echo 测试localhost连接...
(
echo open localhost 21
echo quit
) > local_ftp_test.txt

ftp -s:local_ftp_test.txt
del local_ftp_test.txt

:: 测试外部IP连接
echo.
echo [6/7] 测试外部IP连接:
echo 测试%server_ip%连接...
(
echo open %server_ip% 21
echo quit
) > external_ftp_test.txt

ftp -s:external_ftp_test.txt
del external_ftp_test.txt

:: 网络配置建议
echo.
echo [7/7] 网络配置检查完成
echo.
echo ========================================
echo           诊断结果和建议
echo ========================================
echo.

:: 检查是否有端口监听
netstat -an | findstr :21 >nul
if errorlevel 1 (
    echo ❌ FTP端口21未监听
    echo 💡 解决方案:
    echo    1. 确认FTP服务器已启动
    echo    2. 检查服务器代码中的监听地址
    echo    3. 重新启动FTP服务
    echo.
) else (
    echo ✅ FTP端口21正在监听
)

netstat -an | findstr :3000 >nul
if errorlevel 1 (
    echo ❌ Web端口3000未监听
    echo 💡 解决方案:
    echo    1. 确认Web服务器已启动
    echo    2. 检查端口占用情况
    echo    3. 重新启动Web服务
    echo.
) else (
    echo ✅ Web端口3000正在监听
)

echo 🔧 推荐的防火墙配置:
echo.
echo 添加入站规则允许FTP和Web访问:
echo netsh advfirewall firewall add rule name="FTP-Server" dir=in action=allow protocol=TCP localport=21
echo netsh advfirewall firewall add rule name="FTP-Data" dir=in action=allow protocol=TCP localport=20
echo netsh advfirewall firewall add rule name="Web-Management" dir=in action=allow protocol=TCP localport=3000
echo.

echo 📋 客户端连接测试命令:
echo 在客户机上运行以下命令测试连接:
echo ping %server_ip%
echo telnet %server_ip% 21
echo ftp %server_ip%
echo.

echo 🌐 Web管理界面访问地址:
echo http://%server_ip%:3000/professional-grid.html
echo.

:: 提供修复选项
echo 🔧 快速修复选项:
echo 1. 配置防火墙规则
echo 2. 重启FTP服务
echo 3. 检查服务状态
echo 4. 生成客户端测试脚本
echo 5. 退出
echo.
set /p fix_option="请选择修复选项 (1-5): "

if "%fix_option%"=="1" goto :config_firewall
if "%fix_option%"=="2" goto :restart_service
if "%fix_option%"=="3" goto :check_service
if "%fix_option%"=="4" goto :generate_client_test
if "%fix_option%"=="5" goto :end
goto :end

:config_firewall
echo.
echo 配置防火墙规则...
netsh advfirewall firewall add rule name="FTP-Server" dir=in action=allow protocol=TCP localport=21
netsh advfirewall firewall add rule name="FTP-Data" dir=in action=allow protocol=TCP localport=20
netsh advfirewall firewall add rule name="Web-Management" dir=in action=allow protocol=TCP localport=3000
echo ✅ 防火墙规则配置完成
goto :end

:restart_service
echo.
echo 重启FTP服务...
echo 请手动重启 test-ftp-system.bat 或 start-ftp-classroom.bat
echo 然后重新运行此诊断工具
goto :end

:check_service
echo.
echo 检查服务状态...
echo 当前监听的端口:
netstat -an | findstr "LISTENING"
echo.
echo 当前Node.js进程:
tasklist | findstr node
goto :end

:generate_client_test
echo.
echo 生成客户端测试脚本...
(
echo @echo off
echo title 客户端连接测试
echo echo 测试连接到服务器 %server_ip%
echo echo.
echo echo 1. 测试网络连通性:
echo ping -n 4 %server_ip%
echo echo.
echo echo 2. 测试FTP端口:
echo telnet %server_ip% 21
echo echo.
echo echo 3. 测试FTP登录:
echo ftp %server_ip%
echo pause
) > client-connection-test.bat

echo ✅ 客户端测试脚本已生成: client-connection-test.bat
echo 💡 请将此脚本复制到客户机运行
goto :end

:end
echo.
echo 服务器网络诊断完成
echo 如需进一步帮助，请查看系统日志或联系技术支持
pause