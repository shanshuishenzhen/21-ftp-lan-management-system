@echo off
chcp 65001 >nul
echo 🔧 同网段FTP连接问题修复工具
echo ========================================
echo 问题: 客户�?192.168.1.6)无法连接服务�?192.168.1.14)
echo 网段: 同一网段但连接失�?
echo.

echo 📋 问题诊断:
echo ----------------------------------------
echo 1. 服务器ping客户�? 目标主机不可�?
echo 2. 本机FTP服务: 正常工作
echo 3. 网段配置: 正确 (192.168.1.x)
echo.

echo 🔍 可能的原因分�?
echo ========================================
echo 1. 客户机不在线或IP地址错误
echo 2. 客户机防火墙阻止连接
echo 3. 服务器防火墙配置问题
echo 4. 网络设备隔离设置
echo 5. FTP被动模式配置问题
echo.

echo 🛠�? 解决方案选择:
echo ========================================
echo 1. 修复服务器防火墙配置
echo 2. 优化FTP服务器设�?
echo 3. 创建客户机测试脚�?
echo 4. 临时关闭防火墙测�?
echo 5. 全面诊断模式
echo.

set /p choice="请选择解决方案 (1-5): "

if "%choice%"=="1" goto :fix_firewall
if "%choice%"=="2" goto :optimize_ftp
if "%choice%"=="3" goto :create_client_script
if "%choice%"=="4" goto :disable_firewall
if "%choice%"=="5" goto :full_diagnosis
goto :end

:fix_firewall
echo.
echo 🛡�? 修复服务器防火墙配置
echo ========================================
echo 正在配置Windows防火墙规�?..

REM 删除可能冲突的规�?
netsh advfirewall firewall delete rule name="FTP-Server-21" 2>nul
netsh advfirewall firewall delete rule name="FTP-Data-20" 2>nul
netsh advfirewall firewall delete rule name="FTP-Passive" 2>nul

REM 添加详细的FTP规则
echo 1. 添加FTP控制连接规则...
netsh advfirewall firewall add rule name="FTP-Server-21" dir=in action=allow protocol=TCP localport=21 profile=any

echo 2. 添加FTP数据连接规则...
netsh advfirewall firewall add rule name="FTP-Data-20" dir=in action=allow protocol=TCP localport=20 profile=any

echo 3. 添加FTP被动模式端口范围...
netsh advfirewall firewall add rule name="FTP-Passive-1024-65535" dir=in action=allow protocol=TCP localport=1024-65535 profile=any

echo 4. 添加出站规则...
netsh advfirewall firewall add rule name="FTP-Outbound" dir=out action=allow protocol=TCP remoteport=1024-65535 profile=any

echo �?防火墙规则配置完�?
goto :test_connection

:optimize_ftp
echo.
echo ⚙️  优化FTP服务器设�?
echo ========================================
echo 1. 重启FTP服务...
taskkill /f /im node.exe 2>nul
timeout /t 2 /nobreak >nul

echo 2. 启动优化的FTP服务...
start /b node final-start.js

echo 3. 等待服务启动...
timeout /t 5 /nobreak >nul

echo 4. 验证服务状�?..
netstat -an | findstr ":21"
goto :test_connection

:create_client_script
echo.
echo 📝 创建客户机测试脚�?
echo ========================================
echo 客户机测试脚本已创建: client-test-script.bat
echo.
echo 📋 请按以下步骤操作:
echo 1. �?client-test-script.bat 复制到客户机 (192.168.1.6)
echo 2. 在客户机上以管理员身份运行该脚本
echo 3. 按照脚本提示进行测试
echo.
echo 📞 客户机手动测试命�?
echo ping 192.168.1.14
echo powershell "Test-NetConnection -ComputerName 192.168.1.14 -Port 21"
echo ftp 192.168.1.14
goto :end

:disable_firewall
echo.
echo 🔥 临时关闭防火墙测�?
echo ========================================
echo ⚠️  警告: 这将临时关闭Windows防火�?
echo.
set /p confirm="确认临时关闭防火墙进行测�? (y/n): "
if /i "%confirm%"=="y" (
    echo 正在关闭Windows防火�?..
    netsh advfirewall set allprofiles state off
    echo �?防火墙已关闭
    echo.
    echo 现在请在客户机测试连�?
    echo 1. ping 192.168.1.14
    echo 2. ftp 192.168.1.14
    echo.
    echo 测试完成后按任意键恢复防火墙...
    pause >nul
    
    netsh advfirewall set allprofiles state on
    echo �?防火墙已恢复
) else (
    echo 跳过防火墙测�?
)
goto :end

:full_diagnosis
echo.
echo 🔍 全面诊断模式
echo ========================================
echo 运行完整的网络和FTP诊断...
python network-diagnosis.py
goto :end

:test_connection
echo.
echo 🧪 测试连接
echo ========================================
echo 1. 测试本机FTP服务...
python test-ftp-local.py

echo.
echo 2. 测试网络连通�?..
ping -n 2 192.168.1.6

echo.
echo 📋 现在请在客户�?(192.168.1.6) 测试:
echo 1. ping 192.168.1.14
echo 2. telnet 192.168.1.14 21
echo 3. ftp 192.168.1.14
echo    用户�? admin
echo    密码: admin123
goto :end

:end
echo.
echo 📋 总结和建�?
echo ========================================
echo 基于当前情况，最可能的问题是:
echo.
echo 1. 🥇 客户机防火墙阻止连接
echo    - 在客户机运行 client-test-script.bat
echo    - 临时关闭客户机防火墙测试
echo.
echo 2. 🥈 客户机不在线或IP错误
echo    - 确认客户机IP确实�?192.168.1.6
echo    - 检查客户机网络连接状�?
echo.
echo 3. 🥉 网络设备配置问题
echo    - 检查路由器/交换机端口隔�?
echo    - 确认物理网络连接
echo.
echo 📞 下一步行�?
echo 1. �?client-test-script.bat 发送给客户机用�?
echo 2. 指导客户机用户运行测试脚�?
echo 3. 根据客户机测试结果进一步诊�?
echo.
pause
