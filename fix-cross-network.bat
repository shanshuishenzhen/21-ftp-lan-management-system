@echo off
chcp 65001 >nul
echo 🔧 跨网段FTP连接问题 - 快速修复
echo ========================================
echo 问题: 服务器(192.168.1.14) ↔ 客户机(192.168.0.129) 无法通信
echo 原因: 不同网段 + 路由器隔离设置
echo.

echo 📋 当前状态检查:
ping -n 1 192.168.0.129 | findstr "TTL" >nul
if %errorLevel% equ 0 (
    echo ✅ 客户机网络连通正常
    goto :ftp_config
) else (
    echo ❌ 客户机网络不通 - 需要解决路由问题
)

echo.
echo 🔧 解决方案选择:
echo ========================================
echo 1. 快速解决 - 统一网段 (推荐)
echo 2. 高级解决 - 配置路由器
echo 3. 临时解决 - 关闭防火墙测试
echo 4. 诊断模式 - 详细检查
echo.

set /p choice="请选择解决方案 (1-4): "

if "%choice%"=="1" goto :unified_network
if "%choice%"=="2" goto :router_config
if "%choice%"=="3" goto :firewall_test
if "%choice%"=="4" goto :diagnostic_mode
goto :end

:unified_network
echo.
echo 🌐 方案1: 统一网段 (最简单有效)
echo ========================================
echo 这是最可靠的解决方案，将两台设备放在同一网段。
echo.
echo 选项A: 客户机连接到192.168.1.x网段
echo - 在客户机上断开当前WiFi
echo - 连接到服务器所在的WiFi网络
echo - 或使用有线连接到同一路由器
echo.
echo 选项B: 服务器连接到192.168.0.x网段  
echo - 在服务器上切换到客户机所在网络
echo - 修改网络适配器设置
echo.
echo 💡 推荐: 让客户机连接到192.168.1.x网段
echo    这样不需要重新配置服务器
echo.
goto :end

:router_config
echo.
echo 🔧 方案2: 路由器配置 (需要管理员权限)
echo ========================================
echo 需要登录路由器管理界面进行配置：
echo.
echo 步骤1: 登录路由器
echo - 打开浏览器访问: http://192.168.1.1 或 http://192.168.0.1
echo - 输入管理员用户名和密码
echo.
echo 步骤2: 禁用客户端隔离
echo - 查找 "无线设置" 或 "WiFi设置"
echo - 找到 "AP隔离" 或 "客户端隔离" 选项
echo - 将其设置为 "禁用" 或 "关闭"
echo.
echo 步骤3: 检查VLAN设置
echo - 确保2.4G和5G网络在同一VLAN
echo - 或者禁用VLAN隔离
echo.
echo 步骤4: 保存并重启路由器
echo.
echo ⚠️  注意: 不同品牌路由器界面可能不同
echo    常见位置: 高级设置 → 无线设置 → 安全设置
echo.
goto :end

:firewall_test
echo.
echo 🛡️  方案3: 防火墙测试 (临时解决)
echo ========================================
echo 临时关闭防火墙来测试是否为防火墙问题：
echo.

set /p confirm="确认临时关闭Windows防火墙? (y/n): "
if /i "%confirm%"=="y" (
    echo 正在关闭Windows防火墙...
    netsh advfirewall set allprofiles state off
    echo ✅ 防火墙已关闭
    echo.
    echo 现在测试连接:
    ping -n 2 192.168.0.129
    echo.
    echo 如果现在能ping通，说明是防火墙问题
    echo 如果仍然不通，说明是路由器配置问题
    echo.
    set /p restore="是否恢复防火墙设置? (y/n): "
    if /i "%restore%"=="y" (
        netsh advfirewall set allprofiles state on
        echo ✅ 防火墙已恢复
    )
) else (
    echo 跳过防火墙测试
)
goto :end

:diagnostic_mode
echo.
echo 🔍 方案4: 详细诊断模式
echo ========================================
echo 运行详细的网络诊断...
python network-diagnosis.py
goto :end

:ftp_config
echo.
echo ✅ 网络连通正常，配置FTP服务
echo ========================================
echo 网络连接正常，现在启动FTP服务器...
echo.
echo 启动FTP服务器...
start /b node final-start.js
echo.
echo 等待服务启动...
timeout /t 3 /nobreak >nul
echo.
echo 测试FTP连接...
echo open 192.168.1.14 21 > test_ftp.txt
echo admin >> test_ftp.txt  
echo admin123 >> test_ftp.txt
echo ls >> test_ftp.txt
echo quit >> test_ftp.txt

ftp -s:test_ftp.txt
del test_ftp.txt

echo.
echo ✅ FTP服务器配置完成！
echo 客户机可以使用以下信息连接:
echo - 服务器: 192.168.1.14
echo - 端口: 21
echo - 用户名: admin
echo - 密码: admin123
goto :end

:end
echo.
echo 📋 总结和建议:
echo ========================================
echo 跨网段连接问题的根本原因是路由器的隔离设置。
echo.
echo 最佳解决方案排序:
echo 1. 🥇 统一网段 - 最简单可靠
echo 2. 🥈 路由器配置 - 一次配置永久解决  
echo 3. 🥉 防火墙调整 - 安全性考虑
echo.
echo 📞 需要帮助?
echo - 检查路由器品牌和型号的具体设置方法
echo - 联系网络管理员
echo - 考虑使用移动热点临时测试
echo.
pause