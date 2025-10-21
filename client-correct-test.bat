@echo off
chcp 65001 >nul
echo 📱 客户机FTP连接测试 (正确版本)
echo ========================================
echo 客户机IP: 192.168.22.62 (本机)
echo 服务器IP: 192.168.22.95 (目标FTP服务器)
echo 网关(手机): 192.168.22.24
echo.

echo 📋 第一步: 确认网络配置
echo ----------------------------------------
ipconfig | findstr /C:"IPv4" /C:"默认网关"
echo.

echo 📋 第二步: 测试手机热点连通性
echo ----------------------------------------
echo 测试手机热点:
ping -n 2 192.168.22.24
echo.

echo 📋 第三步: 测试服务器连通性 (关键测试)
echo ----------------------------------------
echo 测试服务器 192.168.22.95:
ping -n 4 192.168.22.95
if %errorLevel% equ 0 (
    echo ✅ 服务器连通正常 - 手机热点AP隔离已关闭
    set SERVER_OK=1
) else (
    echo ❌ 服务器不可达 - 手机热点AP隔离问题
    set SERVER_OK=0
)
echo.

if %SERVER_OK%==0 (
    echo 🔧 手机热点AP隔离解决方案:
    echo ========================================
    echo.
    echo 请在提供热点的手机上进行以下操作:
    echo.
    echo 【Android手机】:
    echo 1. 打开 设置 → 网络和互联网
    echo 2. 点击 热点和网络共享 → 便携式热点
    echo 3. 点击 高级设置 或 更多选项
    echo 4. 查找 "AP隔离" 或 "客户端隔离" 选项
    echo 5. 将其设置为 "关闭" 或 "禁用"
    echo 6. 保存设置
    echo.
    echo 【华为/小米手机】:
    echo 1. 设置 → 移动网络 → 个人热点
    echo 2. 更多设置 → 查找隔离相关选项
    echo 3. 关闭设备隔离功能
    echo.
    echo 【如果找不到AP隔离选项】:
    echo 1. 尝试重启手机热点
    echo 2. 使用USB网络共享代替WiFi热点
    echo 3. 更换其他手机或路由器
    echo.
    goto :end
)

echo 📋 第四步: 测试FTP连接
echo ----------------------------------------
echo 服务器连通正常，现在测试FTP连接...
echo.

echo 测试FTP端口:
powershell -Command "Test-NetConnection -ComputerName 192.168.22.95 -Port 21"
echo.

echo 尝试FTP连接:
echo open 192.168.22.95 21 > ftp_test.txt
echo admin >> ftp_test.txt
echo admin123 >> ftp_test.txt
echo pwd >> ftp_test.txt
echo ls >> ftp_test.txt
echo quit >> ftp_test.txt

ftp -s:ftp_test.txt
del ftp_test.txt

echo.
echo 🎉 如果看到FTP登录成功信息，说明连接正常！
echo.

:end
echo 📋 总结:
echo ========================================
if %SERVER_OK%==1 (
    echo ✅ 网络连通正常，FTP应该可以工作
    echo.
    echo 📞 FTP连接信息:
    echo - 服务器: 192.168.22.95
    echo - 端口: 21  
    echo - 用户名: admin
    echo - 密码: admin123
    echo.
    echo 💡 可以使用FTP客户端软件如FileZilla进行文件传输
) else (
    echo ❌ 需要先解决手机热点AP隔离问题
    echo.
    echo 📞 替代方案:
    echo 1. 使用USB网络共享
    echo 2. 更换支持关闭AP隔离的设备
    echo 3. 使用其他WiFi网络环境
)

echo.
pause