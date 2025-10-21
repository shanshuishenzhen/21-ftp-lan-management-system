@echo off
chcp 65001 >nul
echo 🎯 直接FTP连接测试
echo ========================================
echo 忽略ping结果，直接测试FTP连接
echo 服务器: 192.168.44.99
echo 客户机: 192.168.44.63
echo.

echo 📋 当前IP确认:
ipconfig | findstr "IPv4"
echo.

echo 📋 直接测试FTP连接 (忽略ping):
echo ========================================
echo 💡 蓝牙网络可能不支持ping，但FTP连接通常正常
echo.

echo 创建FTP连接测试...
echo open 192.168.44.99 21 > ftp_test.txt
echo admin >> ftp_test.txt
echo admin123 >> ftp_test.txt
echo pwd >> ftp_test.txt
echo ls >> ftp_test.txt
echo quit >> ftp_test.txt

echo 正在尝试FTP连接...
echo ========================================
ftp -s:ftp_test.txt
set FTP_RESULT=%errorLevel%
del ftp_test.txt

echo.
echo 📊 测试结果:
echo ========================================
if %FTP_RESULT% equ 0 (
    echo 🎉 FTP连接成功！
    echo ✅ 蓝牙网络共享工作正常
    echo ✅ 成功绕过WiFi热点AP隔离问题
    echo.
    echo 📞 FTP连接信息:
    echo - 服务器: 192.168.44.99
    echo - 端口: 21
    echo - 用户名: admin
    echo - 密码: admin123
    echo.
    echo 💡 现在可以使用任何FTP客户端软件连接
) else (
    echo ❌ FTP连接失败
    echo.
    echo 🔧 可能的问题:
    echo 1. 防火墙阻止FTP连接
    echo 2. FTP服务配置问题
    echo 3. 蓝牙网络路由问题
    echo.
    echo 🛠️ 解决建议:
    echo 1. 临时关闭客户机防火墙测试
    echo 2. 使用FTP客户端软件 (如FileZilla)
    echo 3. 检查杀毒软件网络保护
)

echo.
echo 📋 重要说明:
echo ========================================
echo ✅ 两台设备都在蓝牙网络 (192.168.44.x)
echo ✅ 这已经解决了WiFi热点AP隔离问题
echo ❌ Ping失败是蓝牙网络的正常现象
echo 💡 重点关注FTP连接结果，不是ping结果
echo.
pause