@echo off
chcp 65001 >nul
echo 🔧 跨网段FTP连接修复工具
echo ========================================
echo 服务器IP: 192.168.1.14 (当前机器)
echo 客户机IP: 192.168.0.129 (目标客户机)
echo 网络类型: 跨网段连接 (192.168.1.x ↔ 192.168.0.x)
echo.

echo 🔍 检测网络配置...
ipconfig | findstr "IPv4"
echo.

echo 正在更新配置文件...

REM 更新Python测试脚本
powershell -Command "(Get-Content 'test-ftp-connection.py') -replace '192\.168\.1\.208', '192.168.1.14' | Set-Content 'test-ftp-connection.py'"
echo ✅ 已更新 test-ftp-connection.py

REM 更新批处理文件
powershell -Command "(Get-Content 'client-test.bat') -replace '192\.168\.1\.208', '192.168.1.14' | Set-Content 'client-test.bat'"
echo ✅ 已更新 client-test.bat

powershell -Command "(Get-Content 'client-ftp-fix.bat') -replace '192\.168\.1\.208', '192.168.1.14' | Set-Content 'client-ftp-fix.bat'"
echo ✅ 已更新 client-ftp-fix.bat

powershell -Command "(Get-Content 'quick-test.bat') -replace '192\.168\.1\.208', '192.168.1.14' | Set-Content 'quick-test.bat'"
echo ✅ 已更新 quick-test.bat

powershell -Command "(Get-Content 'fix-ftp-server.bat') -replace '192\.168\.1\.208', '192.168.1.14' | Set-Content 'fix-ftp-server.bat'"
echo ✅ 已更新 fix-ftp-server.bat

REM 更新HTML文件
powershell -Command "(Get-Content 'public\ftp-test.html') -replace '192\.168\.1\.208', '192.168.1.14' | Set-Content 'public\ftp-test.html'"
echo ✅ 已更新 public\ftp-test.html

powershell -Command "(Get-Content 'public\network-check.html') -replace '192\.168\.1\.208', '192.168.1.14' | Set-Content 'public\network-check.html'"
echo ✅ 已更新 public\network-check.html

powershell -Command "(Get-Content 'public\connection-help.html') -replace '192\.168\.1\.208', '192.168.1.14' | Set-Content 'public\connection-help.html'"
echo ✅ 已更新 public\connection-help.html

echo.
echo 🎉 所有配置文件已更新完成！
echo 服务器IP地址: 192.168.1.14
echo.
echo 🌐 跨网段连接诊断:
echo ========================================
echo 1. 检查路由表...
route print | findstr "192.168"
echo.

echo 2. 测试到客户机的连通性...
ping -n 2 192.168.0.129
echo.

echo 📋 解决跨网段连接问题的步骤:
echo 1. 确保路由器支持跨网段通信
echo 2. 检查防火墙设置 (Windows防火墙 + 路由器防火墙)
echo 3. 配置FTP服务器监听所有网络接口 (0.0.0.0)
echo 4. 启动FTP服务器: node final-start.js
echo 5. 在客户机测试: ping 192.168.1.14
echo 6. 在客户机测试: telnet 192.168.1.14 21
echo.
echo ⚠️  如果ping失败，需要配置路由器允许跨网段通信
echo.
pause