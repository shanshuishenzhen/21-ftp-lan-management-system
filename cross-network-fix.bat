@echo off
chcp 65001 >nul
echo 🌐 跨网段FTP连接诊断修复工具
echo ========================================
echo 服务器: 192.168.1.14 (本机)
echo 客户机: 192.168.0.129 (目标)
echo 问题: 跨网段连接 (不同子网)
echo.

echo 🔍 第一步: 网络环境检查
echo ----------------------------------------
echo 本机网络配置:
ipconfig | findstr /C:"IPv4" /C:"子网掩码" /C:"默认网关"
echo.

echo 🔍 第二步: 路由表检查
echo ----------------------------------------
echo 当前路由表 (192.168网段):
route print | findstr "192.168"
echo.

echo 🔍 第三步: 测试客户机连通性
echo ----------------------------------------
echo 正在ping客户机 192.168.0.129...
ping -n 4 192.168.0.129
if %errorLevel% equ 0 (
    echo ✅ 客户机网络连通正常
    set NETWORK_OK=1
) else (
    echo ❌ 客户机网络不通 - 这是主要问题！
    set NETWORK_OK=0
)
echo.

echo 🔍 第四步: 防火墙检查
echo ----------------------------------------
echo 检查Windows防火墙状态...
netsh advfirewall show allprofiles state
echo.

echo 🔍 第五步: FTP端口检查
echo ----------------------------------------
echo 检查FTP端口21是否被占用...
netstat -an | findstr ":21"
echo.

echo 📋 诊断结果和解决方案:
echo ========================================

if %NETWORK_OK%==0 (
    echo ❌ 主要问题: 跨网段网络不通
    echo.
    echo 🔧 解决方案:
    echo 1. 路由器配置问题:
    echo    - 登录路由器管理界面
    echo    - 检查是否启用了"AP隔离"或"客户端隔离"
    echo    - 确保VLAN设置允许跨网段通信
    echo.
    echo 2. 网络拓扑问题:
    echo    - 确认两台设备连接到同一个路由器
    echo    - 或者确认路由器间有正确的路由配置
    echo.
    echo 3. 临时解决方案:
    echo    - 将客户机连接到192.168.1.x网段
    echo    - 或将服务器连接到192.168.0.x网段
) else (
    echo ✅ 网络连通正常，检查FTP服务配置
    echo.
    echo 🔧 FTP服务配置:
    echo 1. 确保FTP服务监听所有接口 (0.0.0.0:21)
    echo 2. 配置被动模式端口范围
    echo 3. 检查防火墙规则
)

echo.
echo 🛠️  快速修复步骤:
echo ========================================
echo 1. 临时关闭Windows防火墙测试:
echo    netsh advfirewall set allprofiles state off
echo.
echo 2. 启动FTP服务器 (监听所有接口):
echo    node final-start.js
echo.
echo 3. 在客户机 (192.168.0.129) 测试:
echo    ping 192.168.1.14
echo    telnet 192.168.1.14 21
echo    ftp 192.168.1.14
echo.
echo 4. 如果仍然失败，检查路由器设置:
echo    - 禁用AP隔离
echo    - 检查VLAN配置
echo    - 确认跨网段路由规则
echo.

echo 🔥 一键修复 (高级用户):
echo ========================================
set /p choice="是否执行一键修复? (y/n): "
if /i "%choice%"=="y" (
    echo 正在执行修复...
    
    REM 临时关闭防火墙
    echo 1. 临时关闭Windows防火墙...
    netsh advfirewall set allprofiles state off
    
    REM 添加FTP端口规则
    echo 2. 添加FTP端口防火墙规则...
    netsh advfirewall firewall add rule name="FTP-Server-21" dir=in action=allow protocol=TCP localport=21
    netsh advfirewall firewall add rule name="FTP-Data-20" dir=in action=allow protocol=TCP localport=20
    netsh advfirewall firewall add rule name="FTP-Passive" dir=in action=allow protocol=TCP localport=1024-65535
    
    REM 重新启用防火墙
    echo 3. 重新启用防火墙...
    netsh advfirewall set allprofiles state on
    
    echo ✅ 修复完成！现在启动FTP服务器测试...
    echo.
    echo 按任意键启动FTP服务器...
    pause >nul
    node final-start.js
) else (
    echo 跳过自动修复，请手动执行上述步骤。
)

echo.
echo 📞 如需进一步帮助:
echo - 检查路由器管理界面的VLAN/AP隔离设置
echo - 确认网络拓扑结构
echo - 联系网络管理员
echo.
pause