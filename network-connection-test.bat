@echo off
title FTP网络连接诊断工具
color 0E

echo ========================================
echo      FTP网络连接诊断工具
echo ========================================
echo.

:: 获取本机IP信息
echo [1/8] 获取本机网络信息...
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do (
    set "local_ip=%%a"
    goto :found_ip
)
:found_ip
set local_ip=%local_ip: =%
echo ✅ 本机IP地址: %local_ip%

:: 显示详细网络配置
echo.
echo [2/8] 详细网络配置:
ipconfig | findstr /C:"IPv4" /C:"子网掩码" /C:"默认网关"

:: 获取服务器IP
echo.
set /p server_ip="请输入FTP服务器IP地址 (教师机): "
if "%server_ip%"=="" (
    echo ❌ 服务器地址不能为空
    pause
    exit /b 1
)

:: 基本网络连通性测试
echo.
echo [3/8] 测试网络连通性...
ping -n 4 %server_ip% | findstr /C:"TTL" /C:"超时" /C:"无法访问"
if errorlevel 1 (
    echo ❌ 网络连通性测试失败
    echo 💡 可能的原因:
    echo    - 服务器未启动
    echo    - 网络不通
    echo    - 防火墙阻止
) else (
    echo ✅ 网络连通性正常
)

:: 测试FTP端口21
echo.
echo [4/8] 测试FTP端口21连通性...
telnet %server_ip% 21 2>nul
if errorlevel 1 (
    echo ❌ FTP端口21无法连接
    echo 💡 可能的原因:
    echo    - FTP服务器未启动
    echo    - 端口21被防火墙阻止
    echo    - 服务器监听地址配置问题
) else (
    echo ✅ FTP端口21连接正常
)

:: 测试Web管理端口3000
echo.
echo [5/8] 测试Web管理端口3000...
curl -s --connect-timeout 5 http://%server_ip%:3000/api/v1/health >nul 2>&1
if errorlevel 1 (
    echo ❌ Web管理端口3000无法访问
    echo 💡 可能的原因:
    echo    - Web服务器未启动
    echo    - 端口3000被防火墙阻止
) else (
    echo ✅ Web管理端口3000正常
)

:: 检查本机防火墙
echo.
echo [6/8] 检查本机防火墙状态...
netsh advfirewall show allprofiles | findstr /C:"状态" /C:"State"

:: 尝试FTP连接测试
echo.
echo [7/8] 尝试FTP连接测试...
set /p username="请输入FTP用户名 (默认: student01): "
if "%username%"=="" set username=student01

set /p password="请输入FTP密码 (默认: student123): "
if "%password%"=="" set password=student123

echo 正在测试FTP连接...
(
echo open %server_ip% 21
echo %username%
echo %password%
echo pwd
echo quit
) > ftp_test.txt

ftp -s:ftp_test.txt
del ftp_test.txt

:: 网络路由检查
echo.
echo [8/8] 网络路由检查...
echo 追踪到服务器的网络路径:
tracert -h 10 %server_ip%

echo.
echo ========================================
echo           诊断结果总结
echo ========================================
echo.
echo 🔍 诊断完成，请根据以上结果进行故障排除:
echo.
echo 📋 常见解决方案:
echo.
echo 1️⃣ 如果ping不通:
echo    - 检查网络连接
echo    - 确认IP地址正确
echo    - 检查网络设备(路由器/交换机)
echo.
echo 2️⃣ 如果FTP端口21不通:
echo    - 确认FTP服务器已启动
echo    - 检查服务器防火墙设置
echo    - 确认服务器监听0.0.0.0而不是127.0.0.1
echo.
echo 3️⃣ 如果Web端口3000不通:
echo    - 确认Web服务器已启动
echo    - 检查端口占用情况
echo    - 检查防火墙规则
echo.
echo 4️⃣ 如果FTP认证失败:
echo    - 检查用户名密码
echo    - 确认用户账户已创建
echo    - 检查用户权限设置
echo.
echo ⚙️ 服务器端检查命令:
echo    netstat -an ^| findstr :21     (检查FTP端口监听)
echo    netstat -an ^| findstr :3000   (检查Web端口监听)
echo    netsh advfirewall firewall show rule name=all (检查防火墙规则)
echo.

:: 提供快速修复选项
echo 🔧 快速修复选项:
echo 1. 重新测试连接
echo 2. 配置Windows防火墙
echo 3. 生成服务器诊断脚本
echo 4. 退出
echo.
set /p fix_choice="请选择修复选项 (1-4): "

if "%fix_choice%"=="1" goto :eof
if "%fix_choice%"=="2" goto :firewall_config
if "%fix_choice%"=="3" goto :server_diag
if "%fix_choice%"=="4" goto :end
goto :end

:firewall_config
echo.
echo 配置Windows防火墙...
echo 正在添加FTP和Web服务的防火墙规则...

netsh advfirewall firewall add rule name="FTP Server" dir=in action=allow protocol=TCP localport=21
netsh advfirewall firewall add rule name="FTP Data" dir=in action=allow protocol=TCP localport=20
netsh advfirewall firewall add rule name="Web Management" dir=in action=allow protocol=TCP localport=3000

echo ✅ 防火墙规则已添加
goto :end

:server_diag
echo.
echo 生成服务器诊断脚本...
(
echo @echo off
echo title FTP服务器诊断
echo echo ========================================
echo echo      FTP服务器端诊断工具
echo echo ========================================
echo echo.
echo echo 检查端口监听状态:
echo netstat -an ^| findstr :21
echo netstat -an ^| findstr :3000
echo echo.
echo echo 检查进程状态:
echo tasklist ^| findstr node
echo echo.
echo echo 检查防火墙状态:
echo netsh advfirewall show allprofiles
echo echo.
echo echo 测试本地FTP连接:
echo ftp localhost
echo pause
) > server-diagnosis.bat

echo ✅ 服务器诊断脚本已生成: server-diagnosis.bat
echo 💡 请将此脚本复制到服务器端运行
goto :end

:end
echo.
echo 诊断工具使用完毕
echo 如需进一步帮助，请联系技术支持
pause