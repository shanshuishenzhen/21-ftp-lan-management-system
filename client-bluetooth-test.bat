@echo off
chcp 65001 >nul
echo 🔵 客户机蓝牙网络FTP连接测试
echo ========================================
echo 服务器IP: 192.168.44.99 (蓝牙网络)
echo 客户机IP: 192.168.22.62 (WiFi热点)
echo 连接方式: 通过蓝牙网络共享
echo.

echo 📋 第一步: 检查客户机网络配置
echo ----------------------------------------
ipconfig | findstr /C:"IPv4" /C:"默认网关"
echo.

echo 📋 第二步: 测试蓝牙网络服务器连通性
echo ----------------------------------------
echo 测试服务器 192.168.44.99 (蓝牙网络):
ping -n 4 192.168.44.99
if %errorLevel% equ 0 (
    echo ✅ 蓝牙网络服务器连通成功！
    set BLUETOOTH_OK=1
) else (
    echo ❌ 蓝牙网络服务器不可达
    set BLUETOOTH_OK=0
)
echo.

if %BLUETOOTH_OK%==0 (
    echo 🔧 蓝牙网络连接问题解决:
    echo ========================================
    echo 1. 确认客户机也连接到蓝牙网络
    echo 2. 或者确认蓝牙网络共享允许跨网段访问
    echo 3. 检查手机蓝牙网络共享设置
    echo.
    echo 💡 替代方案:
    echo - 客户机也通过蓝牙连接到手机
    echo - 或使用USB网络共享
    echo.
    goto :end
)

echo 📋 第三步: 测试FTP端口连通性
echo ----------------------------------------
echo 测试FTP端口21:
powershell -Command "Test-NetConnection -ComputerName 192.168.44.99 -Port 21"
echo.

echo 📋 第四步: 尝试FTP连接
echo ----------------------------------------
echo 创建FTP连接测试...
echo open 192.168.44.99 21 > ftp_test.txt
echo admin >> ftp_test.txt
echo admin123 >> ftp_test.txt
echo pwd >> ftp_test.txt
echo ls >> ftp_test.txt
echo quit >> ftp_test.txt

echo 正在执行FTP连接测试...
ftp -s:ftp_test.txt
set FTP_RESULT=%errorLevel%
del ftp_test.txt

if %FTP_RESULT% equ 0 (
    echo.
    echo 🎉 FTP连接测试成功！
    echo ✅ 蓝牙网络共享成功解决了AP隔离问题
    echo.
    echo 📋 FTP连接信息:
    echo - 服务器: 192.168.44.99 (蓝牙网络)
    echo - 端口: 21
    echo - 用户名: admin
    echo - 密码: admin123
    echo.
    echo 💡 现在可以使用FTP客户端软件进行文件传输
) else (
    echo ❌ FTP连接失败
    echo.
    echo 🔧 可能的问题:
    echo 1. 客户机防火墙阻止FTP连接
    echo 2. 蓝牙网络路由问题
    echo 3. FTP服务配置问题
)

:end
echo.
echo 📊 测试总结:
echo ========================================
if %BLUETOOTH_OK%==1 (
    echo ✅ 蓝牙网络连接成功
    echo 💡 这证明蓝牙网络共享可以绕过WiFi热点的AP隔离
) else (
    echo ❌ 蓝牙网络连接失败
    echo 💡 需要进一步配置蓝牙网络共享
)

echo.
echo 📞 技术说明:
echo ========================================
echo 蓝牙网络共享的工作原理:
echo 1. 服务器通过蓝牙连接获得新IP (192.168.44.99)
echo 2. 客户机通过WiFi热点连接 (192.168.22.62)
echo 3. 手机作为网络桥梁，允许跨网段通信
echo 4. 绕过了WiFi热点的AP隔离限制
echo.
pause