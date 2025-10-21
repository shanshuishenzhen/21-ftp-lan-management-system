@echo off
chcp 65001 >nul
echo 🔧 FTP服务器连接问题全面诊断
echo ========================================
echo 问题: 即使同网段客户机也无法连接FTP服务器
echo 当前服务器IP: 192.168.1.14
echo.

echo 🔍 第一步: 检查FTP服务器状态
echo ----------------------------------------
echo 检查FTP端口21是否被占用...
netstat -an | findstr ":21"
if %errorLevel% equ 0 (
    echo ✅ 端口21有进程监听
) else (
    echo ❌ 端口21没有进程监听 - FTP服务未启动！
    echo.
    echo 🚀 尝试启动FTP服务器...
    start /b node final-start.js
    echo 等待服务启动...
    timeout /t 5 /nobreak >nul
    netstat -an | findstr ":21"
)
echo.

echo 🔍 第二步: 检查Windows防火墙
echo ----------------------------------------
echo 当前防火墙状态:
netsh advfirewall show allprofiles state | findstr "State"
echo.

echo 检查FTP相关防火墙规则...
netsh advfirewall firewall show rule name=all | findstr /i "ftp\|21" | head -5
echo.

echo 🔍 第三步: 检查网络监听状态
echo ----------------------------------------
echo 检查所有网络监听端口...
netstat -an | findstr "LISTENING" | findstr ":21\|:8080"
echo.

echo 🔍 第四步: 测试本机回环连接
echo ----------------------------------------
echo 测试本机FTP连接...
echo open localhost 21 > test_local.txt
echo admin >> test_local.txt
echo admin123 >> test_local.txt
echo pwd >> test_local.txt
echo quit >> test_local.txt

echo 正在测试本机FTP连接...
ftp -s:test_local.txt
set LOCAL_FTP_RESULT=%errorLevel%
del test_local.txt
echo.

if %LOCAL_FTP_RESULT% equ 0 (
    echo ✅ 本机FTP连接成功
    set FTP_SERVICE_OK=1
) else (
    echo ❌ 本机FTP连接失败
    set FTP_SERVICE_OK=0
)

echo 🔍 第五步: 检查FTP服务配置
echo ----------------------------------------
echo 检查FTP服务器配置文件...
if exist "src\config\index.ts" (
    echo ✅ 配置文件存在
    findstr /i "ftp\|port\|host" src\config\index.ts
) else (
    echo ❌ 配置文件不存在
)
echo.

echo 🔍 第六步: 检查进程和服务
echo ----------------------------------------
echo 检查Node.js进程...
tasklist | findstr "node.exe"
echo.

echo 检查系统FTP服务...
sc query msftpsvc 2>nul
if %errorLevel% equ 0 (
    echo ⚠️  系统自带FTP服务可能冲突
) else (
    echo ✅ 系统FTP服务未启用
)
echo.

echo 📋 诊断结果分析:
echo ========================================

if %FTP_SERVICE_OK%==1 (
    echo ✅ FTP服务本身工作正常
    echo.
    echo 🔧 客户机连接失败的可能原因:
    echo 1. 客户机防火墙阻止连接
    echo 2. 杀毒软件网络保护
    echo 3. 网络设备（交换机/路由器）配置
    echo 4. FTP客户端配置问题
    echo 5. 被动模式端口范围问题
    echo.
    echo 🛠️  建议解决步骤:
    echo 1. 在客户机临时关闭防火墙测试
    echo 2. 在客户机临时关闭杀毒软件
    echo 3. 使用telnet测试端口连通性
    echo 4. 检查FTP客户端被动/主动模式设置
    
) else (
    echo ❌ FTP服务本身有问题
    echo.
    echo 🔧 FTP服务问题的可能原因:
    echo 1. Node.js FTP服务器未正确启动
    echo 2. 端口被其他程序占用
    echo 3. 配置文件错误
    echo 4. 依赖包缺失或损坏
    echo 5. 权限问题
    echo.
    echo 🛠️  建议解决步骤:
    echo 1. 重新安装依赖: npm install
    echo 2. 检查配置文件语法
    echo 3. 查看详细错误日志
    echo 4. 尝试不同端口启动
)

echo.
echo 🔥 一键修复尝试:
echo ========================================
set /p fix_choice="是否尝试自动修复? (y/n): "

if /i "%fix_choice%"=="y" (
    echo.
    echo 🔧 执行自动修复...
    
    REM 1. 停止可能冲突的服务
    echo 1. 停止系统FTP服务...
    net stop msftpsvc 2>nul
    
    REM 2. 临时关闭防火墙
    echo 2. 临时关闭Windows防火墙...
    netsh advfirewall set allprofiles state off
    
    REM 3. 添加防火墙规则
    echo 3. 添加FTP防火墙规则...
    netsh advfirewall firewall add rule name="FTP-Server-21" dir=in action=allow protocol=TCP localport=21
    netsh advfirewall firewall add rule name="FTP-Data-20" dir=in action=allow protocol=TCP localport=20
    netsh advfirewall firewall add rule name="FTP-Passive-Range" dir=in action=allow protocol=TCP localport=1024-65535
    
    REM 4. 重新启用防火墙
    echo 4. 重新启用防火墙...
    netsh advfirewall set allprofiles state on
    
    REM 5. 重启FTP服务
    echo 5. 重启FTP服务...
    taskkill /f /im node.exe 2>nul
    timeout /t 2 /nobreak >nul
    start /b node final-start.js
    
    echo 6. 等待服务启动...
    timeout /t 5 /nobreak >nul
    
    echo 7. 测试修复结果...
    netstat -an | findstr ":21"
    
    echo.
    echo ✅ 自动修复完成！
    echo.
    echo 📋 现在请在客户机测试:
    echo 1. ping 192.168.1.14
    echo 2. telnet 192.168.1.14 21
    echo 3. ftp 192.168.1.14
    
) else (
    echo 跳过自动修复
)

echo.
echo 📞 客户机测试命令:
echo ========================================
echo 请在客户机运行以下命令进行测试:
echo.
echo # 测试网络连通性
echo ping 192.168.1.14
echo.
echo # 测试FTP端口
echo telnet 192.168.1.14 21
echo.
echo # 测试FTP连接
echo ftp 192.168.1.14
echo 用户名: admin
echo 密码: admin123
echo.
echo 📋 如果客户机测试仍然失败:
echo 1. 在客户机临时关闭防火墙
echo 2. 在客户机临时关闭杀毒软件
echo 3. 尝试使用不同的FTP客户端
echo 4. 检查网络设备配置
echo.
pause