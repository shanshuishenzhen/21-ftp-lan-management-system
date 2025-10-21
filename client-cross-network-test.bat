@echo off
chcp 65001 >nul
echo 🖥️  客户机跨网段FTP连接测试
echo ========================================
echo 客户机IP: 192.168.0.129 (本机)
echo 服务器IP: 192.168.1.14 (目标FTP服务器)
echo 网络类型: 跨网段连接测试
echo.

echo 📋 请将此脚本复制到客户机 (192.168.0.129) 运行
echo.

echo 🔍 第一步: 检查客户机网络配置
echo ----------------------------------------
ipconfig | findstr /C:"IPv4" /C:"子网掩码" /C:"默认网关"
echo.

echo 🔍 第二步: 测试到服务器的网络连通性
echo ----------------------------------------
echo 正在ping服务器 192.168.1.14...
ping -n 4 192.168.1.14
if %errorLevel% equ 0 (
    echo ✅ 服务器网络连通正常
    set PING_OK=1
) else (
    echo ❌ 服务器网络不通！
    set PING_OK=0
    echo.
    echo 🔧 网络不通的可能原因:
    echo 1. 路由器禁用了跨网段通信
    echo 2. 启用了AP隔离或客户端隔离
    echo 3. 防火墙阻止了ICMP包
    echo 4. 网络拓扑配置问题
    echo.
    goto :network_failed
)
echo.

echo 🔍 第三步: 测试FTP端口连通性
echo ----------------------------------------
echo 正在测试FTP端口 192.168.1.14:21...
telnet 192.168.1.14 21
echo.
echo 如果看到 "220 FTP Management System Ready" 说明FTP服务正常
echo 如果连接被拒绝，说明端口被防火墙阻止
echo.

echo 🔍 第四步: 尝试FTP连接
echo ----------------------------------------
echo 创建FTP连接测试...
echo open 192.168.1.14 21 > ftp_test.txt
echo admin >> ftp_test.txt
echo admin123 >> ftp_test.txt
echo ls >> ftp_test.txt
echo pwd >> ftp_test.txt
echo quit >> ftp_test.txt

echo 正在执行FTP连接测试...
ftp -s:ftp_test.txt
del ftp_test.txt

if %errorLevel% equ 0 (
    echo ✅ FTP连接测试成功！
) else (
    echo ❌ FTP连接失败
    echo.
    echo 🔧 FTP连接失败的可能原因:
    echo 1. FTP服务未启动
    echo 2. 用户名或密码错误
    echo 3. 防火墙阻止FTP端口
    echo 4. FTP服务配置问题
)
echo.

goto :end

:network_failed
echo ❌ 网络连通性测试失败！
echo.
echo 🔧 跨网段连接问题解决方案:
echo ========================================
echo.
echo 1. 检查路由器设置:
echo    - 登录路由器管理界面 (通常是 192.168.1.1 或 192.168.0.1)
echo    - 查找 "AP隔离" 或 "客户端隔离" 设置并禁用
echo    - 检查VLAN设置，确保允许跨网段通信
echo.
echo 2. 检查网络拓扑:
echo    - 确认两台设备连接到同一个路由器
echo    - 或确认路由器间有正确的路由配置
echo.
echo 3. 临时解决方案:
echo    - 将客户机连接到 192.168.1.x 网段 (与服务器同网段)
echo    - 使用有线连接替代无线连接测试
echo.
echo 4. 高级解决方案:
echo    - 在路由器中添加静态路由规则
echo    - 配置端口转发 (如果使用多级路由)
echo.

:end
echo 📊 测试完成报告:
echo ========================================
if %PING_OK%==1 (
    echo ✅ 网络连通性: 正常
    echo 💡 建议: 继续检查FTP服务和防火墙设置
) else (
    echo ❌ 网络连通性: 失败
    echo 💡 建议: 优先解决网络路由问题
)
echo.
echo 📞 需要帮助?
echo 1. 检查路由器的AP隔离设置
echo 2. 尝试有线连接测试
echo 3. 联系网络管理员
echo 4. 考虑将设备移到同一网段
echo.
echo 按任意键退出...
pause >nul