@echo off
title FTP教室系统测试
color 0B

echo ========================================
echo      FTP多媒体教室系统 - 测试模式
echo ========================================
echo.

:: 检查Node.js
echo [1/6] 检查Node.js环境...
node --version >nul 2>&1
if errorlevel 1 (
    echo ❌ 错误: 未检测到Node.js
    echo 请从 https://nodejs.org 下载并安装Node.js
    pause
    exit /b 1
)
echo ✅ Node.js 环境正常

:: 安装依赖
echo.
echo [2/6] 检查项目依赖...
if not exist "node_modules" (
    echo 正在安装依赖包...
    npm install
    if errorlevel 1 (
        echo ❌ 依赖安装失败
        pause
        exit /b 1
    )
)
echo ✅ 项目依赖完整

:: 编译代码
echo.
echo [3/6] 编译TypeScript代码...
npm run build
if errorlevel 1 (
    echo ❌ 代码编译失败
    pause
    exit /b 1
)
echo ✅ 代码编译成功

:: 创建目录
echo.
echo [4/6] 创建必要目录...
if not exist "data" mkdir data
if not exist "ftp-data" mkdir ftp-data
if not exist "ftp-data\users" mkdir ftp-data\users
if not exist "logs" mkdir logs
echo ✅ 目录创建完成

:: 初始化数据库
echo.
echo [5/6] 初始化数据库...
npm run db:init
if errorlevel 1 (
    echo ❌ 数据库初始化失败
    pause
    exit /b 1
)
echo ✅ 数据库初始化完成

:: 启动测试
echo.
echo [6/6] 启动FTP教室系统...
echo.
echo ========================================
echo           系统启动信息
echo ========================================
echo 🌐 Web管理界面: http://localhost:3000/professional-grid.html
echo 📁 FTP服务端口: 21
echo 👨‍🏫 教师账户: teacher / teacher123
echo 👨‍🎓 学生账户: student01-25 / student123
echo.
echo 📋 测试步骤:
echo 1. 打开浏览器访问管理界面
echo 2. 查看客户机网格状态
echo 3. 测试文件发送/收集功能
echo 4. 使用客户端脚本连接FTP
echo.
echo 按 Ctrl+C 停止服务器
echo ========================================
echo.

:: 设置环境变量
set NODE_ENV=development
set HOST=0.0.0.0
set PORT=3000
set FTP_PORT=21

:: 启动服务器
echo 🚀 启动FTP教室系统...
echo.
start "FTP教室系统" node dist/index.js

:: 等待服务器启动
echo 等待服务器启动...
timeout /t 5 /nobreak >nul

:: 检查服务器是否启动成功
curl -s http://localhost:3000/api/v1/health >nul 2>&1
if errorlevel 1 (
    echo ⚠️ 服务器可能未完全启动，请稍等片刻
) else (
    echo ✅ 服务器启动成功！
)

echo.
echo ========================================
echo           测试和使用指南
echo ========================================
echo.
echo 🌐 管理界面测试:
echo   1. 打开浏览器访问: http://localhost:3000/professional-grid.html
echo   2. 查看客户机网格状态
echo   3. 测试各种管理功能
echo.
echo 👥 用户管理测试:
echo   1. 点击"FTP用户"按钮
echo   2. 查看默认用户列表
echo   3. 测试用户管理功能
echo.
echo 📁 FTP连接测试:
echo   1. 运行 client-simple.bat
echo   2. 使用 teacher/teacher123 或 student01/student123
echo   3. 测试文件上传下载
echo.
echo 🔧 客户机部署:
echo   1. 运行 deploy-client.bat 创建部署包
echo   2. 将部署包复制到学生机
echo   3. 在学生机运行客户端程序
echo.
echo 📊 系统监控:
echo   - 点击"FTP状态"查看服务器状态
echo   - 点击"监控"查看客户机详情
echo   - 查看实时传输进度
echo.
echo ⚠️ 注意事项:
echo   - 确保防火墙允许端口21和3000
echo   - 学生机需要与教师机在同一网络
echo   - 首次使用建议先测试本机连接
echo.
echo 按任意键打开管理界面...
pause >nul

:: 打开管理界面
start http://localhost:3000/professional-grid.html

echo.
echo 系统正在后台运行...
echo 关闭此窗口将停止FTP服务器
echo.
pause