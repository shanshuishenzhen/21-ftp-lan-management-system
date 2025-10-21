@echo off
chcp 65001 >nul
title 打开独立FTP客户端

echo.
echo ==========================================
echo        🌐 独立FTP客户端启动器
echo ==========================================
echo.

echo 📋 正在启动独立FTP客户端...
echo 💡 此客户端无需Web服务器，直接在浏览器中运行
echo.

echo ✅ 特点:
echo    - 无需安装Node.js或其他依赖
echo    - 直接双击HTML文件即可使用
echo    - 提供FTP命令参考和操作指导
echo    - 可生成自定义FTP连接脚本
echo.

echo 🔑 FTP服务器信息:
echo    服务器: 192.168.1.208:21
echo    用户名: test
echo    密码: 123
echo.

echo 🚀 正在打开浏览器...

REM 尝试用默认浏览器打开
start "" "%~dp0standalone-ftp-client.html"

echo.
echo ✅ 独立FTP客户端已启动!
echo.
echo 💡 如果浏览器没有自动打开，请手动打开:
echo    %~dp0standalone-ftp-client.html
echo.
echo 📋 使用说明:
echo    1. 界面提供FTP命令参考
echo    2. 可生成自定义连接脚本
echo    3. 显示服务器文件列表信息
echo    4. 提供测试脚本快速访问
echo.
echo 🛠️ 实际FTP操作请使用:
echo    - 命令行FTP (推荐)
echo    - 提供的测试脚本
echo    - FTP客户端软件
echo.
pause