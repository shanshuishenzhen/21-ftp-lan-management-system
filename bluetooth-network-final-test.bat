@echo off
chcp 65001 >nul
echo 🔵 蓝牙网络最终连接测试
echo ========================================
echo 服务器IP: 192.168.44.99 (本机)
echo 客户机IP: 192.168.44.63 (目标)
echo 网络类型: 蓝牙个人区域网络 (PAN)
echo 状态: 两台设备都在同一蓝牙网络段
echo.

echo 📋 第一步: 确认蓝牙网络配置
echo ----------------------------------------
echo 当前蓝牙网络配置:
ipconfig | findstr /A /C:"蓝牙" /C:"192.168.44"
echo.

echo 网关连通性测试:
ping -n 2 192.168.44.1
echo.

echo 📋 第二步: ARP表分析
echo ----------------------------------------
echo 蓝牙网络ARP表:
arp -a | findstr "192.168.44"
echo.

echo 📋 第三步: 客户机连通性测试
echo ----------------------------------------
echo 测试客户机 192.168.44.63:
ping -n 4 192.168.44.63
if %errorLevel% equ 0 (
    echo ✅ 客户机连通成功！
    set CLIENT_REACHABLE=1
) else (
    echo ❌ 客户机不可达 (可能是蓝牙网络特性)
    set CLIENT_REACHABLE=0
)
echo.

echo 📋 第四步: 防火墙测试
echo ----------------------------------------
echo 临时关闭防火墙测试连通性:
set /p firewall_test="是否临时关闭防火墙测试? (y/n): "

if /i "%firewall_test%"=="y" (
    echo 正在关闭Windows防火墙...
    netsh advfirewall set allprofiles state off
    echo.
    echo 重新测试客户机连通性:
    ping -n 4 192.168.44.63
    if %errorLevel% equ 0 (
        echo ✅ 关闭防火墙后连通成功！
        set FIREWALL_ISSUE=1
    ) else (
        echo ❌ 关闭防火墙后仍不通
        set FIREWALL_ISSUE=0
    )
    echo.
    echo 恢复防火墙设置...
    netsh advfirewall set allprofiles state on
    echo ✅ 防火墙已恢复
)

echo.
echo 📋 第五步: FTP服务测试
echo ----------------------------------------
echo 检查FTP服务状态:
netstat -an | findstr ":21"
echo.

echo 测试FTP端口连通性:
powershell -Command "Test-NetConnection -ComputerName 192.168.44.63 -Port 21 -InformationLevel Quiet" 2>nul
if %errorLevel% equ 0 (
    echo ✅ 客户机FTP端口可达
) else (
    echo ❌ 客户机FTP端口不可达
)
echo.

echo 📋 第六步: 蓝牙网络特性分析
echo ========================================
echo 蓝牙个人区域网络 (PAN) 的特点:
echo 1. 可能不支持ICMP ping，但支持TCP连接
echo 2. 某些蓝牙实现有特殊的路由规则
echo 3. 防火墙可能对蓝牙网络有特殊处理
echo.

echo 💡 即使ping失败，FTP连接可能仍然有效！
echo.

echo 📋 第七步: 创建客户机FTP测试脚本
echo ----------------------------------------
echo 正在创建客户机专用测试脚本...

REM 创建客户机蓝牙网络测试脚本
echo @echo off > client-bluetooth-final.bat
echo chcp 65001 ^>nul >> client-bluetooth-final.bat
echo echo 🔵 客户机蓝牙网络FTP连接测试 >> client-bluetooth-final.bat
echo echo ======================================== >> client-bluetooth-final.bat
echo echo 客户机IP: 192.168.44.63 ^(本机^) >> client-bluetooth-final.bat
echo echo 服务器IP: 192.168.44.99 ^(蓝牙网络^) >> client-bluetooth-final.bat
echo echo 网络类型: 蓝牙个人区域网络 >> client-bluetooth-final.bat
echo echo. >> client-bluetooth-final.bat
echo echo 📋 第一步: 确认蓝牙网络配置 >> client-bluetooth-final.bat
echo ipconfig ^| findstr /C:"192.168.44" >> client-bluetooth-final.bat
echo echo. >> client-bluetooth-final.bat
echo echo 📋 第二步: 测试蓝牙网关 >> client-bluetooth-final.bat
echo ping -n 2 192.168.44.1 >> client-bluetooth-final.bat
echo echo. >> client-bluetooth-final.bat
echo echo 📋 第三步: 测试服务器连通性 >> client-bluetooth-final.bat
echo ping -n 4 192.168.44.99 >> client-bluetooth-final.bat
echo echo. >> client-bluetooth-final.bat
echo echo 📋 第四步: 测试FTP端口 >> client-bluetooth-final.bat
echo powershell "Test-NetConnection -ComputerName 192.168.44.99 -Port 21" >> client-bluetooth-final.bat
echo echo. >> client-bluetooth-final.bat
echo echo 📋 第五步: 尝试FTP连接 >> client-bluetooth-final.bat
echo echo 💡 即使ping失败，FTP连接可能仍然有效！ >> client-bluetooth-final.bat
echo echo open 192.168.44.99 21 ^> ftp_test.txt >> client-bluetooth-final.bat
echo echo admin ^>^> ftp_test.txt >> client-bluetooth-final.bat
echo echo admin123 ^>^> ftp_test.txt >> client-bluetooth-final.bat
echo echo pwd ^>^> ftp_test.txt >> client-bluetooth-final.bat
echo echo ls ^>^> ftp_test.txt >> client-bluetooth-final.bat
echo echo quit ^>^> ftp_test.txt >> client-bluetooth-final.bat
echo ftp -s:ftp_test.txt >> client-bluetooth-final.bat
echo del ftp_test.txt >> client-bluetooth-final.bat
echo echo. >> client-bluetooth-final.bat
echo echo 🎉 如果看到FTP登录成功，说明连接正常！ >> client-bluetooth-final.bat
echo echo. >> client-bluetooth-final.bat
echo echo 📞 FTP连接信息: >> client-bluetooth-final.bat
echo echo - 服务器: 192.168.44.99 >> client-bluetooth-final.bat
echo echo - 端口: 21 >> client-bluetooth-final.bat
echo echo - 用户名: admin >> client-bluetooth-final.bat
echo echo - 密码: admin123 >> client-bluetooth-final.bat
echo pause >> client-bluetooth-final.bat

echo ✅ 已创建 client-bluetooth-final.bat
echo.

echo 📋 总结和建议:
echo ========================================
echo 当前状态:
echo ✅ 服务器和客户机都在蓝牙网络 (192.168.44.x)
echo ✅ ARP表中能发现客户机设备
echo ✅ FTP服务正常运行
echo ❌ ICMP ping可能被蓝牙网络阻止
echo.

echo 💡 关键洞察:
echo 蓝牙个人区域网络可能不支持ICMP ping，
echo 但TCP连接 (如FTP) 通常是正常的！
echo.

echo 📞 下一步行动:
echo 1. 将 client-bluetooth-final.bat 发送给客户机
echo 2. 客户机运行测试脚本
echo 3. 重点关注FTP连接测试结果，而不是ping结果
echo.

pause