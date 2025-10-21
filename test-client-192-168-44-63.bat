@echo off
title 客户机192.168.44.63连接测试
color 0B

echo ========================================
echo   客户机 192.168.44.63 连接诊断
echo ========================================
echo.

set client_ip=192.168.44.63
set /p server_ip="请输入FTP服务器IP地址: "

if "%server_ip%"=="" (
    echo ❌ 服务器地址不能为空
    pause
    exit /b 1
)

echo 客户机IP: %client_ip%
echo 服务器IP: %server_ip%
echo.

:: 1. 基础网络测试
echo [1/6] 基础网络连通性测试...
ping -n 4 %server_ip%
if errorlevel 1 (
    echo ❌ 网络不通，请检查:
    echo    - 网络连接
    echo    - IP地址配置
    echo    - 网络设备状态
    goto :network_failed
) else (
    echo ✅ 网络连通正常
)

:: 2. FTP端口测试
echo.
echo [2/6] FTP端口21连通性测试...
telnet %server_ip% 21
echo 如果看到"220"开头的欢迎信息，说明FTP服务器正常

:: 3. Web端口测试
echo.
echo [3/6] Web管理端口3000测试...
curl -s --connect-timeout 5 http://%server_ip%:3000/api/v1/health
if errorlevel 1 (
    echo ❌ Web服务器连接失败
) else (
    echo ✅ Web服务器连接正常
)

:: 4. FTP登录测试
echo.
echo [4/6] FTP登录测试...
set /p username="请输入FTP用户名 (默认student01): "
if "%username%"=="" set username=student01

set /p password="请输入FTP密码 (默认student123): "
if "%password%"=="" set password=student123

echo 测试FTP登录...
(
echo open %server_ip% 21
echo %username%
echo %password%
echo pwd
echo ls
echo quit
) > ftp_login_test.txt

ftp -s:ftp_login_test.txt
del ftp_login_test.txt

:: 5. 网络配置检查
echo.
echo [5/6] 本机网络配置检查...
echo 本机IP配置:
ipconfig | findstr /C:"IPv4" /C:"子网掩码" /C:"默认网关"

echo.
echo 路由表信息:
route print | findstr %server_ip%

:: 6. 防火墙检查
echo.
echo [6/6] 防火墙状态检查...
netsh advfirewall show allprofiles | findstr /C:"状态" /C:"State"

echo.
echo ========================================
echo           诊断结果总结
echo ========================================
echo.

:: 提供解决方案
echo 🔍 针对客户机 %client_ip% 的连接问题:
echo.
echo 📋 常见解决方案:
echo.
echo 1️⃣ 网络层面:
echo    - 确认客户机和服务器在同一网段
echo    - 检查交换机/路由器配置
echo    - 确认网线连接正常
echo.
echo 2️⃣ 服务器端:
echo    - 确认FTP服务器监听 0.0.0.0:21 而不是 127.0.0.1:21
echo    - 检查服务器防火墙设置
echo    - 确认服务器正在运行
echo.
echo 3️⃣ 客户机端:
echo    - 检查本机防火墙设置
echo    - 确认网络配置正确
echo    - 尝试使用其他FTP客户端
echo.
echo 4️⃣ 账户问题:
echo    - 确认用户名密码正确
echo    - 检查用户账户是否已创建
echo    - 验证用户权限设置
echo.

:: 提供快速测试命令
echo 🔧 快速测试命令:
echo.
echo 在服务器端运行:
echo    netstat -an ^| findstr :21
echo    netstat -an ^| findstr :3000
echo.
echo 在客户机端运行:
echo    ping %server_ip%
echo    telnet %server_ip% 21
echo    ftp %server_ip%
echo.

:: 生成专用连接脚本
echo 📝 生成专用连接脚本...
(
echo @echo off
echo title 客户机%client_ip%专用FTP连接
echo color 0A
echo.
echo echo 客户机: %client_ip%
echo echo 服务器: %server_ip%
echo echo.
echo echo 正在连接FTP服务器...
echo ftp %server_ip%
echo.
echo pause
) > client-%client_ip%-ftp.bat

echo ✅ 专用连接脚本已生成: client-%client_ip%-ftp.bat

goto :end

:network_failed
echo.
echo ❌ 网络连接失败，无法继续测试
echo.
echo 🔧 网络故障排除步骤:
echo 1. 检查网线连接
echo 2. 确认IP地址配置
echo 3. 检查网络设备状态
echo 4. 联系网络管理员

:end
echo.
echo 诊断完成，请根据以上信息进行故障排除
echo 如需进一步帮助，请联系技术支持
pause