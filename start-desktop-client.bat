@echo off
chcp 65001 >nul
title 启动桌面FTP客户端

echo.
echo ==========================================
echo      🖥️ 桌面FTP客户端启动器
echo ==========================================
echo.

REM 检查是否已安装依赖
if not exist "node_modules" (
    echo ❌ 未找到依赖包
    echo 💡 请先运行安装程序: install-desktop-client.bat
    echo.
    pause
    exit /b 1
)

if not exist "node_modules\electron" (
    echo ❌ 未找到Electron
    echo 💡 请先运行安装程序: install-desktop-client.bat
    echo.
    pause
    exit /b 1
)

echo ✅ 环境检查通过

echo.
echo 🚀 启动桌面FTP客户端...
echo.
echo 💡 功能说明:
echo    ✅ 真实FTP文件传输
echo    ✅ 可视化操作界面
echo    ✅ 支持上传/下载/删除
echo    ✅ 目录管理功能
echo    ✅ 批量文件操作
echo.
echo 🔑 默认连接信息:
echo    服务器: 192.168.1.208:21
echo    用户名: test
echo    密码: 123
echo.

REM 启动Electron应用
call npm start

if %errorlevel% neq 0 (
    echo.
    echo ❌ 启动失败
    echo 💡 请检查错误信息或重新安装依赖
    echo.
    pause
)

echo.
echo 桌面FTP客户端已关闭
pause