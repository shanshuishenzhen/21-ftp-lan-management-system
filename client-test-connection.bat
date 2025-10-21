@echo off 
echo 客户机连接测试 
echo 尝试连接到服务器: 192.168.44.99 
echo. 
echo [1] Ping服务器... 
ping -n 4 192.168.44.99 
echo. 
echo [2] 测试FTP端口21... 
telnet 192.168.44.99 21 
echo. 
echo [3] 测试HTTP端口8080... 
telnet 192.168.44.99 8080 
echo. 
echo [4] 使用FTP客户端测试... 
ftp 192.168.44.99 
pause 
