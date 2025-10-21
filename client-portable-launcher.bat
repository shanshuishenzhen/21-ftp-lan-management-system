@echo off
chcp 65001 >nul
title 便携式FTP客户端启动器

echo.
echo ==========================================
echo        📱 便携式FTP客户端启动器
echo ==========================================
echo.

echo 💡 这是一个完全独立的FTP客户端解决方案
echo ✅ 无需连接到服务器
echo ✅ 可以直接在客户机上运行
echo ✅ 生成FTP脚本和命令
echo.

echo 🚀 正在启动便携式FTP客户端...

REM 直接用默认浏览器打开HTML文件
start "" "%~dp0portable-ftp-client.html"

echo.
echo ✅ 便携式FTP客户端已启动!
echo.
echo 📋 功能说明:
echo    1. 生成FTP连接命令
echo    2. 创建可执行脚本文件
echo    3. 下载脚本到客户机运行
echo    4. 提供详细操作指导
echo.
echo 🔑 默认FTP服务器信息:
echo    服务器: 192.168.1.208:21
echo    用户名: test
echo    密码: 123
echo.
echo 💡 使用方法:
echo    1. 在打开的网页中填写FTP信息
echo    2. 点击"生成脚本"按钮
echo    3. 下载生成的脚本文件
echo    4. 在客户机上运行脚本文件
echo.
echo 🎯 优势:
echo    - 无需安装任何软件
echo    - 无需网络连接到本服务器
echo    - 可以离线使用
echo    - 支持所有FTP操作
echo.
pause