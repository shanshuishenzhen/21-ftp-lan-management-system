@echo off
chcp 65001 >nul
title 客户机FTP连接脚本

echo.
echo ==========================================
echo          客户机FTP连接脚本
echo ==========================================
echo.

echo 📋 这个脚本可以直接在客户机上运行
echo 🎯 无需任何服务器连接
echo ✅ 直接连接到FTP服务器
echo.

echo 🔑 FTP服务器信息:
echo    服务器: 192.168.1.208:21
echo    用户名: test
echo    密码: 123
echo.

echo 🚀 开始FTP连接测试...
echo.

REM 创建FTP命令文件
(
echo open 192.168.1.208
echo test
echo 123
echo binary
echo pwd
echo ls
echo get welcome.txt client-downloaded-welcome.txt
echo quit
) > client_ftp_commands.txt

echo 📡 正在连接FTP服务器...
ftp -s:client_ftp_commands.txt

echo.
echo ==========================================
echo 📊 连接测试结果:
echo ==========================================

if exist client-downloaded-welcome.txt (
    echo ✅ FTP连接成功！
    echo ✅ 文件下载成功！
    echo.
    echo 📄 下载的文件内容:
    type client-downloaded-welcome.txt
    echo.
    echo 🎉 客户机FTP功能正常！
) else (
    echo ❌ FTP连接失败或文件下载失败
    echo.
    echo 💡 可能的原因:
    echo    1. FTP服务器未启动
    echo    2. 网络连接问题
    echo    3. 防火墙阻止连接
    echo    4. 用户名密码错误
    echo.
    echo 🔧 解决建议:
    echo    1. 确认FTP服务器正在运行
    echo    2. 检查网络连接
    echo    3. 检查防火墙设置
    echo    4. 验证用户凭据
)

echo.
echo 🧹 清理临时文件...
del client_ftp_commands.txt >nul 2>&1

echo.
echo ==========================================
echo 测试完成！
echo ==========================================
echo.
echo 💡 如果测试成功，您可以使用以下命令进行FTP操作:
echo.
echo 📋 基本FTP命令:
echo    ftp 192.168.1.208     # 连接服务器
echo    用户名: test          # 输入用户名
echo    密码: 123            # 输入密码
echo    ls                   # 查看文件列表
echo    get filename         # 下载文件
echo    put filename         # 上传文件
echo    mkdir dirname        # 创建目录
echo    quit                 # 退出FTP
echo.
pause