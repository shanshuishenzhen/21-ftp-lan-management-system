@echo off
echo ========================================
echo FTP客户机连接问题诊断和修复工具
echo ========================================
echo.

echo 1. 测试网络连通性...
ping 192.168.1.208 -n 2
echo.

echo 2. 测试FTP端口连接...
telnet 192.168.1.208 21
echo.

echo 3. 检查本机防火墙设置...
netsh advfirewall show allprofiles state
echo.

echo 4. 尝试FTP连接...
echo 正在尝试连接FTP服务器...
echo open 192.168.1.208 > ftp_commands.txt
echo admin >> ftp_commands.txt
echo admin123 >> ftp_commands.txt
echo ls >> ftp_commands.txt
echo quit >> ftp_commands.txt

ftp -s:ftp_commands.txt
del ftp_commands.txt
echo.

echo ========================================
echo 如果仍然无法连接，请尝试以下解决方案：
echo.
echo 1. 关闭客户机防火墙（临时测试）：
echo    netsh advfirewall set allprofiles state off
echo.
echo 2. 添加FTP客户端防火墙规则：
echo    netsh advfirewall firewall add rule name="FTP Client" dir=out action=allow protocol=TCP remoteport=21
echo.
echo 3. 使用被动模式FTP：
echo    在FTP客户端中启用被动模式（PASV）
echo.
echo 4. 检查代理设置：
echo    确保没有代理服务器阻止FTP连接
echo.
echo 5. 尝试使用其他FTP客户端：
echo    FileZilla, WinSCP, 或命令行FTP
echo ========================================
pause