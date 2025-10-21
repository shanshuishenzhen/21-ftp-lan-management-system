@echo off
chcp 65001 >nul
echo 📱 手机热点环境FTP连接测试
echo ========================================
echo 服务器IP: 192.168.22.95
echo 客户机IP: 192.168.22.62 (预期)
echo 网关(手机): 192.168.22.24
echo 问题: 手机热点AP隔离
echo.

echo 📋 第一步: 确认客户机网络配置
echo ----------------------------------------
echo 客户机当前网络配置:
ipconfig | findstr /C:"IPv4" /C:"子网掩码" /C:"默认网关"
echo.

echo 📋 第二步: 测试网关连通性
echo ----------------------------------------
echo 测试手机热点连通性:
ping -n 2 192.168.22.24
if %errorLevel% equ 0 (
    echo ✅ 手机热点连通正常
) else (
    echo ❌ 手机热点不可达 - 检查WiFi连接
)
echo.

echo 📋 第三步: 测试服务器连通性
echo ----------------------------------------
echo 测试服务器连通性:
ping -n 4 192.168.22.95
if %errorLevel% equ 0 (
    echo ✅ 服务器连通正常 - AP隔离已关闭或不存在
    set SERVER_REACHABLE=1
) else (
    echo ❌ 服务器不可达 - 手机热点AP隔离问题
    set SERVER_REACHABLE=0
)
echo.

if %SERVER_REACHABLE%==0 (
    echo 🔧 手机热点AP隔离解决方案:
    echo ========================================
    echo.
    echo 【Android手机】:
    echo 1. 设置 → 网络和互联网 → 热点和网络共享
    echo 2. 点击便携式热点 → 高级设置
    echo 3. 查找"AP隔离"或"客户端隔离"选项
    echo 4. 设置为"关闭"或"禁用"
    echo.
    echo 【iPhone】:
    echo - iPhone默认不支持关闭AP隔离
    echo - 建议使用Android手机热点或路由器
    echo.
    echo 【替代方案】:
    echo 1. 使用USB网络共享
    echo 2. 更换支持关闭AP隔离的设备
    echo 3. 使用其他WiFi网络
    echo.
    goto :end
)

echo 📋 第四步: 测试FTP端口连通性
echo ----------------------------------------
echo 测试FTP端口21:
powershell -Command "Test-NetConnection -ComputerName 192.168.22.95 -Port 21 -InformationLevel Quiet"
if %errorLevel% equ 0 (
    echo ✅ FTP端口21连通正常
) else (
    echo ❌ FTP端口21不可达 - 检查防火墙
)
echo.

echo 📋 第五步: 尝试FTP连接
echo ----------------------------------------
echo 创建FTP连接测试...
echo open 192.168.22.95 21 > ftp_test.txt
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
    echo ✅ FTP连接测试成功！
    echo.
    echo 🎉 问题已解决！可以正常使用FTP服务
    echo.
    echo 📋 FTP连接信息:
    echo - 服务器: 192.168.22.95
    echo - 端口: 21
    echo - 用户名: admin
    echo - 密码: admin123
) else (
    echo ❌ FTP连接失败
    echo.
    echo 🔧 可能的问题:
    echo 1. 客户机防火墙阻止FTP连接
    echo 2. 服务器防火墙阻止FTP端口
    echo 3. FTP服务配置问题
    echo.
    echo 🛠️  解决步骤:
    echo 1. 临时关闭客户机防火墙测试
    echo 2. 检查杀毒软件网络保护
    echo 3. 尝试使用FTP客户端软件
)

:end
echo.
echo 📞 技术支持信息:
echo ========================================
echo 如果问题仍然存在:
echo 1. 确认手机热点是否支持关闭AP隔离
echo 2. 尝试使用USB网络共享
echo 3. 考虑使用其他网络环境
echo 4. 联系技术支持获取进一步帮助
echo.
pause