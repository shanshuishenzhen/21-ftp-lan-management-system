@echo off
title FTP连接问题快速修复
color 0A

echo ========================================
echo      FTP连接问题快速修复工具
echo ========================================
echo.

echo 🔧 正在执行快速修复...
echo.

:: 1. 配置Windows防火墙
echo [1/5] 配置Windows防火墙规则...
netsh advfirewall firewall delete rule name="FTP-Server" >nul 2>&1
netsh advfirewall firewall delete rule name="FTP-Data" >nul 2>&1
netsh advfirewall firewall delete rule name="Web-Management" >nul 2>&1

netsh advfirewall firewall add rule name="FTP-Server" dir=in action=allow protocol=TCP localport=21 >nul
netsh advfirewall firewall add rule name="FTP-Data" dir=in action=allow protocol=TCP localport=20 >nul
netsh advfirewall firewall add rule name="Web-Management" dir=in action=allow protocol=TCP localport=3000 >nul

echo ✅ 防火墙规则已配置

:: 2. 检查端口占用
echo.
echo [2/5] 检查端口占用情况...
netstat -an | findstr :21 >nul
if not errorlevel 1 (
    echo ✅ 端口21已被使用 (FTP服务可能已启动)
) else (
    echo ⚠️ 端口21未被使用 (FTP服务可能未启动)
)

netstat -an | findstr :3000 >nul
if not errorlevel 1 (
    echo ✅ 端口3000已被使用 (Web服务可能已启动)
) else (
    echo ⚠️ 端口3000未被使用 (Web服务可能未启动)
)

:: 3. 获取本机IP
echo.
echo [3/5] 获取网络信息...
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do (
    set "local_ip=%%a"
    goto :found_ip
)
:found_ip
set local_ip=%local_ip: =%
echo ✅ 本机IP地址: %local_ip%

:: 4. 测试本地连接
echo.
echo [4/5] 测试本地FTP连接...
(
echo open localhost 21
echo quit
) > test_local.txt

ftp -s:test_local.txt >nul 2>&1
if errorlevel 1 (
    echo ❌ 本地FTP连接失败 - FTP服务器可能未启动
) else (
    echo ✅ 本地FTP连接成功
)
del test_local.txt

:: 5. 生成网络配置信息
echo.
echo [5/5] 生成网络配置信息...
(
echo ========================================
echo        网络配置信息
echo ========================================
echo.
echo 服务器IP地址: %local_ip%
echo FTP端口: 21
echo Web管理端口: 3000
echo.
echo 客户机连接信息:
echo - 服务器地址: %local_ip%
echo - FTP端口: 21
echo - Web界面: http://%local_ip%:3000/professional-grid.html
echo.
echo 默认账户:
echo - 教师: teacher / teacher123
echo - 学生: student01-student25 / student123
echo.
echo 防火墙规则已配置:
echo - FTP服务器端口: 21
echo - FTP数据端口: 20  
echo - Web管理端口: 3000
echo.
echo 故障排除:
echo 1. 确认FTP服务器已启动
echo 2. 检查客户机网络连接
echo 3. 验证用户名密码正确
echo 4. 确认防火墙设置
echo ========================================
) > network-config.txt

echo ✅ 网络配置信息已保存到 network-config.txt

echo.
echo ========================================
echo           修复完成
echo ========================================
echo.
echo 📋 修复内容:
echo   ✅ Windows防火墙规则已配置
echo   ✅ 网络端口状态已检查
echo   ✅ 本地连接测试已完成
echo   ✅ 网络配置信息已生成
echo.
echo 📞 客户机连接信息:
echo   服务器地址: %local_ip%
echo   FTP端口: 21
echo   Web界面: http://%local_ip%:3000/professional-grid.html
echo.
echo 🔧 下一步操作:
echo   1. 确保FTP服务器正在运行 (运行 test-ftp-system.bat)
echo   2. 在客户机使用 client-simple.bat 连接
echo   3. 使用服务器IP: %local_ip%
echo.
echo 💡 如果客户机仍无法连接:
echo   1. 运行 network-connection-test.bat 进行详细诊断
echo   2. 在服务器端运行 server-network-check.bat
echo   3. 检查网络设备(路由器/交换机)配置
echo.

:: 询问是否启动服务器
set /p start_server="是否现在启动FTP服务器? (Y/N): "
if /i "%start_server%"=="Y" (
    echo.
    echo 启动FTP服务器...
    start "FTP教室系统" test-ftp-system.bat
    echo ✅ FTP服务器启动中...
    echo 💡 请等待服务器完全启动后再进行客户机连接测试
)

echo.
echo 修复工具使用完毕
pause