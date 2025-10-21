@echo off
chcp 65001 >nul
echo 🖥�? 客户机FTP连接测试脚本
echo ========================================
echo 请将此脚本复制到客户�?(192.168.1.6) 运行
echo 服务器IP: 192.168.1.14
echo.

echo 📋 第一�? 检查客户机网络配置
echo ----------------------------------------
echo 客户机网络信�?
ipconfig | findstr /C:"IPv4" /C:"子网掩码" /C:"默认网关"
echo.

echo 📋 第二�? 测试到服务器的网络连通�?
echo ----------------------------------------
echo 正在ping服务�?192.168.1.14...
ping -n 4 192.168.1.14
if %errorLevel% equ 0 (
    echo �?网络连通正�?
    set NETWORK_OK=1
) else (
    echo �?网络连通失�?
    set NETWORK_OK=0
)
echo.

if %NETWORK_OK%==0 (
    echo �?网络连通性测试失败！
    echo.
    echo 🔧 可能的问�?
    echo 1. 客户机和服务器不在同一网络
    echo 2. 网络配置错误
    echo 3. 路由�?交换机配置问�?
    echo 4. 网线连接问题
    echo.
    echo 🛠�? 建议检�?
    echo 1. 确认客户机IP是否�?192.168.1.6
    echo 2. 确认服务器IP是否�?192.168.1.14
    echo 3. 检查网关设置是否相�?
    echo 4. 尝试重新连接网络
    echo.
    goto :end
)

echo 📋 第三�? 测试FTP端口连通�?
echo ----------------------------------------
echo 测试FTP端口 21...
powershell -Command "Test-NetConnection -ComputerName 192.168.1.14 -Port 21 -InformationLevel Detailed"
echo.

echo 📋 第四�? 尝试FTP连接
echo ----------------------------------------
echo 创建FTP连接测试...

REM 创建FTP命令文件
echo open 192.168.1.14 21 > ftp_test.txt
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
    echo �?FTP连接测试成功�?
) else (
    echo �?FTP连接失败
)
echo.

echo 📋 第五�? 防火墙检�?
echo ----------------------------------------
echo 检查客户机Windows防火墙状�?..
netsh advfirewall show allprofiles state | findstr "State"
echo.

echo 🔧 如果FTP连接失败，尝试以下解决方�?
echo ========================================
echo.

echo 【方�?: 临时关闭防火墙测试�?
set /p firewall_choice="是否临时关闭Windows防火墙进行测�? (y/n): "
if /i "%firewall_choice%"=="y" (
    echo 正在关闭防火�?..
    netsh advfirewall set allprofiles state off
    echo �?防火墙已关闭，现在重新测试FTP连接...
    echo.
    
    REM 重新测试FTP连接
    echo open 192.168.1.14 21 > ftp_test2.txt
    echo admin >> ftp_test2.txt
    echo admin123 >> ftp_test2.txt
    echo pwd >> ftp_test2.txt
    echo quit >> ftp_test2.txt
    
    ftp -s:ftp_test2.txt
    del ftp_test2.txt
    
    echo.
    set /p restore_firewall="是否恢复防火墙设�? (y/n): "
    if /i "%restore_firewall%"=="y" (
        netsh advfirewall set allprofiles state on
        echo �?防火墙已恢复
    )
)

echo.
echo 【方�?: 使用FTP客户端软件�?
echo 如果命令行FTP失败，可以尝�?
echo - FileZilla FTP客户�?
echo - WinSCP
echo - 浏览�? ftp://192.168.1.14
echo.

echo 【方�?: 检查杀毒软件�?
echo 某些杀毒软件可能阻止FTP连接:
echo - 临时关闭实时保护
echo - 添加FTP服务器到白名�?
echo - 检查网络保护设�?
echo.

:end
echo 📊 测试完成报告:
echo ========================================
if %NETWORK_OK%==1 (
    echo �?网络连通�? 正常
    echo 💡 如果FTP仍然失败，主要是防火墙或软件问题
) else (
    echo �?网络连通�? 失败
    echo 💡 需要先解决网络连接问题
)

echo.
echo 📞 FTP连接信息:
echo - 服务�? 192.168.1.14
echo - 端口: 21
echo - 用户�? admin
echo - 密码: admin123
echo.
echo 如需帮助，请联系网络管理员或技术支�?
echo.
pause
