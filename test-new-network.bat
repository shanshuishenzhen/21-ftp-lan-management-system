@echo off
chcp 65001 >nul
echo 🌐 新网络环境测试
echo ========================================
echo 服务器IP: 192.168.22.95 (本机)
echo 客户机IP: 192.168.22.62 (目标)
echo 网段: 192.168.22.x (新环境)
echo.

echo 📋 第一步: 确认网络配置
echo ----------------------------------------
echo 当前网络配置:
ipconfig | findstr /C:"IPv4" /C:"子网掩码" /C:"默认网关"
echo.

echo 📋 第二步: 检查网关连通性
echo ----------------------------------------
echo 测试网关连通性:
ping -n 2 192.168.22.1
echo.

echo 📋 第三步: 检查ARP表
echo ----------------------------------------
echo 当前ARP表 (192.168.22.x网段):
arp -a | findstr "192.168.22"
echo.

echo 📋 第四步: 测试客户机连通性
echo ----------------------------------------
echo 测试客户机 192.168.22.62:
ping -n 4 192.168.22.62
if %errorLevel% equ 0 (
    echo ✅ 客户机连通正常！
    set CLIENT_REACHABLE=1
) else (
    echo ❌ 客户机不可达
    set CLIENT_REACHABLE=0
)
echo.

echo 📋 第五步: 检查FTP服务状态
echo ----------------------------------------
echo 检查FTP端口监听:
netstat -an | findstr ":21"
if %errorLevel% equ 0 (
    echo ✅ FTP服务正在运行
) else (
    echo ❌ FTP服务未运行，正在启动...
    start /b node final-start.js
    timeout /t 3 /nobreak >nul
    netstat -an | findstr ":21"
)
echo.

echo 📋 第六步: 本机FTP测试
echo ----------------------------------------
echo 测试本机FTP连接:
powershell -Command "Test-NetConnection -ComputerName localhost -Port 21"
echo.

echo 📋 第七步: 网络类型检测
echo ----------------------------------------
echo 检查连接类型:
netsh interface show interface | findstr /C:"Connected" /C:"已连接"
echo.

echo 检查WiFi连接 (如果适用):
netsh wlan show interfaces 2>nul | findstr /C:"SSID" /C:"State"
echo.

echo 📋 诊断结果:
echo ========================================
if %CLIENT_REACHABLE%==1 (
    echo ✅ 网络连通正常
    echo 💡 可以直接测试FTP连接
    echo.
    echo 📞 客户机FTP测试命令:
    echo ftp 192.168.22.95
    echo 用户名: admin
    echo 密码: admin123
) else (
    echo ❌ 网络连通问题
    echo.
    echo 🔧 可能的原因:
    echo 1. 客户机防火墙阻止ICMP
    echo 2. 路由器AP隔离或端口隔离
    echo 3. 客户机不在线或IP地址错误
    echo 4. 网络设备配置问题
    echo.
    echo 🛠️  建议解决步骤:
    echo 1. 确认客户机IP确实是 192.168.22.62
    echo 2. 在客户机测试: ping 192.168.22.95
    echo 3. 检查路由器隔离设置
    echo 4. 临时关闭双方防火墙测试
)

echo.
echo 📋 客户机测试脚本:
echo ========================================
echo 正在创建客户机测试脚本...

REM 创建客户机测试脚本
echo @echo off > client-test-22.bat
echo chcp 65001 ^>nul >> client-test-22.bat
echo echo 🖥️  客户机连接测试 ^(192.168.22.x网段^) >> client-test-22.bat
echo echo ======================================== >> client-test-22.bat
echo echo 客户机IP: 192.168.22.62 ^(本机^) >> client-test-22.bat
echo echo 服务器IP: 192.168.22.95 ^(目标FTP服务器^) >> client-test-22.bat
echo echo. >> client-test-22.bat
echo echo 📋 第一步: 检查网络配置 >> client-test-22.bat
echo ipconfig ^| findstr /C:"IPv4" /C:"子网掩码" /C:"默认网关" >> client-test-22.bat
echo echo. >> client-test-22.bat
echo echo 📋 第二步: 测试网络连通性 >> client-test-22.bat
echo ping -n 4 192.168.22.95 >> client-test-22.bat
echo if %%errorLevel%% equ 0 ^( >> client-test-22.bat
echo     echo ✅ 服务器连通正常 >> client-test-22.bat
echo ^) else ^( >> client-test-22.bat
echo     echo ❌ 服务器不可达 >> client-test-22.bat
echo ^) >> client-test-22.bat
echo echo. >> client-test-22.bat
echo echo 📋 第三步: 测试FTP端口 >> client-test-22.bat
echo powershell "Test-NetConnection -ComputerName 192.168.22.95 -Port 21" >> client-test-22.bat
echo echo. >> client-test-22.bat
echo echo 📋 第四步: 尝试FTP连接 >> client-test-22.bat
echo echo open 192.168.22.95 21 ^> ftp_test.txt >> client-test-22.bat
echo echo admin ^>^> ftp_test.txt >> client-test-22.bat
echo echo admin123 ^>^> ftp_test.txt >> client-test-22.bat
echo echo pwd ^>^> ftp_test.txt >> client-test-22.bat
echo echo quit ^>^> ftp_test.txt >> client-test-22.bat
echo ftp -s:ftp_test.txt >> client-test-22.bat
echo del ftp_test.txt >> client-test-22.bat
echo pause >> client-test-22.bat

echo ✅ 已创建 client-test-22.bat
echo.

echo 📞 下一步行动:
echo ========================================
echo 1. 将 client-test-22.bat 发送给客户机用户
echo 2. 客户机用户运行该脚本进行测试
echo 3. 根据测试结果确定具体问题
echo.

pause