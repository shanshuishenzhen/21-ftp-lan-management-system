@echo off
chcp 65001 >nul
echo 🌐 WiFi网络连接问题解决方案
echo ========================================
echo 问题发现: 服务器和客户机可能连接到不同的WiFi网络或频段
echo.

echo 📋 服务器WiFi状态:
echo ----------------------------------------
echo 服务器当前连接:
netsh wlan show interfaces | findstr /C:"SSID" /C:"频道" /C:"信号" /C:"Radio type"
echo.

echo 📋 问题分析:
echo ========================================
echo 1. 服务器连接到: ChinaNet-dCyp_5G (5G频段)
echo 2. 客户机可能连接到:
echo    - 不同的WiFi网络
echo    - 同一路由器的2.4G频段
echo    - 同一路由器但启用了频段隔离
echo.

echo 🔧 解决方案:
echo ========================================
echo.

echo 【方案1: 确保连接到相同WiFi网络 (推荐)】
echo ----------------------------------------
echo 客户机需要检查和修改WiFi连接:
echo.
echo 1. 客户机检查当前WiFi连接:
echo    netsh wlan show interfaces
echo.
echo 2. 如果客户机连接的不是 "ChinaNet-dCyp_5G":
echo    - 断开当前WiFi连接
echo    - 连接到 "ChinaNet-dCyp_5G" 网络
echo    - 输入相同的WiFi密码
echo.
echo 3. 确认连接成功后测试:
echo    ping 192.168.1.14
echo.

echo 【方案2: 检查双频WiFi设置】
echo ----------------------------------------
echo 如果路由器支持2.4G和5G双频:
echo.
echo 1. 登录路由器管理界面 (192.168.1.1)
echo 2. 查找无线设置或WiFi设置
echo 3. 检查以下选项:
echo    - "频段隔离" → 设置为禁用
echo    - "双频合一" → 设置为启用
echo    - "频段间通信" → 设置为允许
echo.

echo 【方案3: 统一到2.4G频段】
echo ----------------------------------------
echo 临时解决方案 - 都使用2.4G:
echo.
echo 1. 服务器切换到2.4G网络:
set /p switch_24g="是否将服务器切换到2.4G网络? (y/n): "

if /i "%switch_24g%"=="y" (
    echo.
    echo 正在扫描可用的2.4G网络...
    netsh wlan show profiles | findstr "All User Profile"
    echo.
    echo 可能的2.4G网络名称:
    netsh wlan show profiles | findstr "All User Profile" | findstr /v "_5G"
    echo.
    echo 请手动连接到2.4G网络，然后按任意键继续...
    pause >nul
)

echo.
echo 【方案4: 创建客户机WiFi检查脚本】
echo ----------------------------------------
echo 正在创建客户机WiFi检查脚本...

REM 创建客户机WiFi检查脚本
echo @echo off > client-wifi-check.bat
echo chcp 65001 ^>nul >> client-wifi-check.bat
echo echo 🌐 客户机WiFi连接检查 >> client-wifi-check.bat
echo echo ======================================== >> client-wifi-check.bat
echo echo 目标: 确保与服务器连接到相同WiFi网络 >> client-wifi-check.bat
echo echo 服务器WiFi: ChinaNet-dCyp_5G ^(5G频段^) >> client-wifi-check.bat
echo echo. >> client-wifi-check.bat
echo echo 📋 当前WiFi连接状态: >> client-wifi-check.bat
echo netsh wlan show interfaces >> client-wifi-check.bat
echo echo. >> client-wifi-check.bat
echo echo 📋 可用WiFi网络: >> client-wifi-check.bat
echo netsh wlan show profiles >> client-wifi-check.bat
echo echo. >> client-wifi-check.bat
echo echo 🔧 如果当前连接不是 ChinaNet-dCyp_5G: >> client-wifi-check.bat
echo echo 1. 断开当前WiFi连接 >> client-wifi-check.bat
echo echo 2. 连接到 ChinaNet-dCyp_5G 网络 >> client-wifi-check.bat
echo echo 3. 测试连接: ping 192.168.1.14 >> client-wifi-check.bat
echo echo. >> client-wifi-check.bat
echo pause >> client-wifi-check.bat

echo ✅ 已创建 client-wifi-check.bat
echo.

echo 📋 测试网络连通性:
echo ========================================
echo 当前测试客户机连通性...
ping -n 2 192.168.1.18
if %errorLevel% equ 0 (
    echo ✅ 客户机网络连通正常！
    echo 问题可能已解决，请测试FTP连接
) else (
    echo ❌ 客户机仍然不可达
    echo 需要客户机检查WiFi连接设置
)
echo.

echo 📞 客户机操作指导:
echo ========================================
echo 请将以下文件发送给客户机用户:
echo 1. client-wifi-check.bat - WiFi连接检查
echo 2. client-test-script.bat - 完整连接测试
echo.
echo 客户机用户需要:
echo 1. 运行 client-wifi-check.bat 检查WiFi
echo 2. 确保连接到 ChinaNet-dCyp_5G 网络
echo 3. 运行 client-test-script.bat 测试FTP连接
echo.

echo 🔍 路由器设置检查:
echo ========================================
echo 如果客户机已连接到正确WiFi但仍无法通信:
echo.
echo 1. 登录路由器: http://192.168.1.1
echo 2. 检查无线设置中的隔离选项:
echo    - AP隔离 → 禁用
echo    - 客户端隔离 → 禁用  
echo    - 频段隔离 → 禁用
echo 3. 保存设置并重启路由器
echo.

echo 📋 验证步骤:
echo ========================================
echo 修复后的验证步骤:
echo 1. 服务器ping客户机: ping 192.168.1.18
echo 2. 客户机ping服务器: ping 192.168.1.14
echo 3. 客户机测试FTP: ftp 192.168.1.14
echo.

echo 💡 额外建议:
echo ========================================
echo 1. 如果路由器支持，启用"双频合一"功能
echo 2. 考虑使用有线连接进行稳定的FTP传输
echo 3. 检查路由器固件是否需要更新
echo.

pause