@echo off
chcp 65001 >nul
echo ========================================
echo 客户机连接测试脚本
echo 请在客户机(192.168.44.63)上运行此脚本
echo ========================================
echo.

echo 当前机器信息:
ipconfig | findstr "IPv4"
echo.

echo [1] 测试到服务器的网络连通性...
ping -n 4 192.168.44.99
echo.

echo [2] 测试FTP端口21...
echo 尝试连接到 192.168.44.99:21
telnet 192.168.44.99 21
echo.

echo [3] 测试HTTP端口8080...
echo 尝试连接到 192.168.44.99:8080
telnet 192.168.44.99 8080
echo.

echo [4] 使用Python测试FTP连接...
if exist python.exe (
    python client-ftp-test.py
) else if exist py.exe (
    py client-ftp-test.py
) else (
    echo Python未安装，跳过详细测试
)
echo.

echo [5] 尝试使用Windows内置FTP客户端...
echo 输入以下命令测试FTP连接:
echo ftp 192.168.44.99
echo 然后输入用户名: anonymous
echo 密码: test@example.com
echo.
echo 按任意键启动FTP客户端测试...
pause >nul
ftp 192.168.44.99

echo.
echo 测试完成！
pause