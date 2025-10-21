@echo off
chcp 65001 >nul
echo 🔍 客户机连通性详细测�?
echo ========================================
echo 服务器IP: 192.168.1.14 (本机)
echo 客户机IP: 192.168.1.6 (目标)
echo 网段: 同一网段 (192.168.1.x)
echo.

echo 📋 第一�? 网络基础信息
echo ----------------------------------------
echo 本机网络配置:
ipconfig | findstr /C:"IPv4" /C:"子网掩码" /C:"默认网关"
echo.

echo 📋 第二�? ARP表检�?
echo ----------------------------------------
echo 检查ARP表中是否有客户机记录...
arp -a | findstr "192.168.1.6"
if %errorLevel% equ 0 (
    echo �?在ARP表中找到客户�?
) else (
    echo �?ARP表中没有客户机记�?
    echo 尝试添加ARP记录...
    ping -n 1 192.168.1.6 >nul
    arp -a | findstr "192.168.1.6"
)
echo.

echo 📋 第三�? 详细ping测试
echo ----------------------------------------
echo 测试1: 标准ping
ping -n 4 192.168.1.6

echo.
echo 测试2: 大包ping (1400字节)
ping -n 2 -l 1400 192.168.1.6

echo.
echo 测试3: 不分片ping
ping -n 2 -f 192.168.1.6

echo.
echo 📋 第四�? 路由表检�?
echo ----------------------------------------
echo 相关路由条目:
route print | findstr "192.168.1"
echo.

echo 📋 第五�? 防火墙出站规则检�?
echo ----------------------------------------
echo 检查Windows防火墙出站规�?..
netsh advfirewall firewall show rule dir=out | findstr /C:"Block" /C:"阻止" | head -3
echo.

echo 📋 第六�? 网络接口状�?
echo ----------------------------------------
echo 检查网络适配器状�?..
netsh interface show interface
echo.

echo 📋 第七�? tracert路由跟踪
echo ----------------------------------------
echo 跟踪到客户机的路由路�?..
tracert -h 5 192.168.1.6
echo.

echo 📋 第八�? 端口扫描测试
echo ----------------------------------------
echo 测试客户机常见端�?..
for %%p in (22 23 80 135 139 445 3389) do (
    echo 测试端口 %%p...
    powershell -Command "Test-NetConnection -ComputerName 192.168.1.6 -Port %%p -InformationLevel Quiet" && echo �?端口%%p开�?|| echo �?端口%%p关闭
)
echo.

echo 📋 诊断结果分析:
echo ========================================
echo 基于上述测试结果，可能的问题原因:
echo.
echo 1. 客户机防火墙阻止入站连接
echo    - Windows防火墙默认阻止大部分入站连接
echo    - 第三方防火墙或杀毒软件网络保�?
echo.
echo 2. 客户机不在线或网络配置问�?
echo    - 设备关机或休�?
echo    - IP地址冲突
echo    - 网络适配器问�?
echo.
echo 3. 网络设备配置问题
echo    - 交换机端口隔�?
echo    - 路由器AP隔离设置
echo    - VLAN配置问题
echo.
echo 4. 网络拓扑问题
echo    - 不在同一物理网络
echo    - 中间有防火墙设备
echo.

echo 🔧 建议的解决步�?
echo ========================================
echo 1. 确认客户机在�?
echo    - 在客户机上运�? ping 192.168.1.14
echo    - 检查客户机网络连接状�?
echo.
echo 2. 客户机防火墙配置:
echo    - 临时关闭客户机Windows防火�?
echo    - 添加FTP端口例外规则
echo.
echo 3. 服务器端测试:
echo    - 临时关闭服务器防火墙
echo    - 使用不同端口测试FTP服务
echo.
echo 4. 网络设备检�?
echo    - 检查路由器/交换机配�?
echo    - 确认物理连接正常
echo.

echo 📞 客户机端测试脚本:
echo ========================================
echo 请在客户�?192.168.1.6)运行以下命令:
echo.
echo # 测试到服务器的连通�?
echo ping 192.168.1.14
echo.
echo # 测试FTP端口
echo telnet 192.168.1.14 21
echo.
echo # 如果telnet不可用，使用PowerShell
echo powershell "Test-NetConnection -ComputerName 192.168.1.14 -Port 21"
echo.
echo # 尝试FTP连接
echo ftp 192.168.1.14
echo.
pause
