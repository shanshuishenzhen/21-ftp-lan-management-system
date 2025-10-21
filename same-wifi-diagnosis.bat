@echo off
chcp 65001 >nul
echo 🌐 同WiFi网络连接问题诊断
echo ========================================
echo 服务器IP: 192.168.1.14 (本机)
echo 客户机IP: 192.168.1.6 (目标)
echo WiFi网络: ChinaNet-dCyp_5G (相同)
echo 问题: 同WiFi同网段但无法ping通
echo.

echo 📋 第一步: 确认网络环境
echo ----------------------------------------
echo 服务器WiFi连接状态:
netsh wlan show interfaces | findstr /C:"SSID" /C:"State" /C:"Signal"
echo.

echo 网络配置:
ipconfig | findstr /C:"IPv4" /C:"子网掩码" /C:"默认网关"
echo.

echo 📋 第二步: ARP表分析
echo ----------------------------------------
echo 当前ARP表:
arp -a | findstr "192.168.1"
echo.

echo 尝试刷新ARP表:
arp -d *
ping -n 1 192.168.1.6 >nul
echo 刷新后的ARP表:
arp -a | findstr "192.168.1.6"
echo.

echo 📋 第三步: 路由器AP隔离检测
echo ----------------------------------------
echo 这是最可能的问题原因！
echo.
echo AP隔离 (Access Point Isolation) 会阻止:
echo - 连接到同一WiFi的设备间直接通信
echo - 设备只能与路由器通信，不能互相通信
echo - 这是一种安全功能，但会影响局域网应用
echo.

echo 测试路由器连通性:
ping -n 2 192.168.1.1
echo.

echo 📋 第四步: 防火墙影响分析
echo ----------------------------------------
echo 检查Windows防火墙状态:
netsh advfirewall show allprofiles state | findstr "State"
echo.

echo 📋 第五步: 网络发现和共享设置
echo ----------------------------------------
echo 检查网络发现设置:
netsh advfirewall firewall show rule name="网络发现" 2>nul
echo.

echo 📋 解决方案:
echo ========================================
echo.

echo 🥇 方案1: 路由器AP隔离设置 (最重要)
echo ----------------------------------------
echo 需要登录路由器管理界面修改设置:
echo.
echo 1. 打开浏览器访问: http://192.168.1.1
echo 2. 输入管理员用户名和密码
echo 3. 查找以下设置位置:
echo.
echo    【中国电信路由器】:
echo    - 无线设置 → 高级设置
echo    - 查找 "AP隔离" 或"无线隔离"
echo    - 设置为 "禁用" 或 "关闭"
echo.
echo    【通用路由器】:
echo    - WiFi设置 → 高级选项
echo    - 查找 "客户端隔离" 或 "Station Isolation"
echo    - 设置为 "禁用"
echo.
echo 4. 保存设置并重启路由器
echo.

echo 🥈 方案2: 临时关闭防火墙测试
echo ----------------------------------------
set /p firewall_test="是否临时关闭服务器防火墙进行测试? (y/n): "

if /i "%firewall_test%"=="y" (
    echo 正在关闭Windows防火墙...
    netsh advfirewall set allprofiles state off
    echo ✅ 防火墙已关闭
    echo.
    echo 现在测试连通性:
    ping -n 4 192.168.1.6
    echo.
    echo 如果现在能ping通，说明是防火墙问题
    echo 如果仍然不通，说明是路由器AP隔离问题
    echo.
    set /p restore="是否恢复防火墙? (y/n): "
    if /i "%restore%"=="y" (
        netsh advfirewall set allprofiles state on
        echo ✅ 防火墙已恢复
    )
)

echo.
echo 🥉 方案3: 网络发现和文件共享
echo ----------------------------------------
echo 启用网络发现功能:
echo.
echo 1. 打开控制面板 → 网络和共享中心
echo 2. 点击 "更改高级共享设置"
echo 3. 展开 "专用" 网络配置文件
echo 4. 启用以下选项:
echo    - 启用网络发现
echo    - 启用文件和打印机共享
echo 5. 保存更改
echo.

echo 📋 第六步: 客户机端检查指导
echo ========================================
echo 请指导客户机用户进行以下检查:
echo.

echo 1. 确认WiFi连接:
echo    netsh wlan show interfaces
echo    (应该显示连接到 ChinaNet-dCyp_5G)
echo.
echo 2. 确认IP配置:
echo    ipconfig
echo    (应该显示 192.168.1.6)
echo.
echo 3. 测试到路由器的连通性:
echo    ping 192.168.1.1
echo    (应该成功)
echo.
echo 4. 测试到服务器的连通性:
echo    ping 192.168.1.14
echo    (如果失败，说明是AP隔离问题)
echo.
echo 5. 临时关闭客户机防火墙测试:
echo    netsh advfirewall set allprofiles state off
echo    ping 192.168.1.14
echo    netsh advfirewall set allprofiles state on
echo.

echo 📋 第七步: 高级诊断
echo ----------------------------------------
echo 如果上述方法都无效，尝试:
echo.
echo 1. 使用tracert跟踪路由:
echo    tracert 192.168.1.6
echo.
echo 2. 检查网络适配器设置:
echo    - 设备管理器 → 网络适配器
echo    - 更新WiFi驱动程序
echo.
echo 3. 重置网络配置:
echo    netsh winsock reset
echo    netsh int ip reset
echo    (需要重启计算机)
echo.

echo 📞 预期结果:
echo ========================================
echo 修复AP隔离问题后:
echo ✅ ping 192.168.1.6 应该成功
echo ✅ 客户机应该能够 ping 192.168.1.14
echo ✅ FTP连接应该正常工作
echo.

echo 🔧 FTP服务器状态检查:
echo ----------------------------------------
echo 当前FTP服务状态:
netstat -an | findstr ":21"
echo.

echo 本机FTP测试:
echo open localhost 21 > temp_ftp.txt
echo admin >> temp_ftp.txt
echo admin123 >> temp_ftp.txt
echo quit >> temp_ftp.txt

echo 测试本机FTP连接...
ftp -s:temp_ftp.txt
del temp_ftp.txt
echo.

echo 📋 总结:
echo ========================================
echo 问题根源: 路由器AP隔离功能阻止同WiFi设备间通信
echo 解决方案: 登录路由器禁用AP隔离或客户端隔离
echo 验证方法: 修改后双向ping测试成功
echo.

pause