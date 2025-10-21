@echo off
title 快速问题诊断工具
color 0C

echo ========================================
echo        快速问题诊断工具
echo ========================================
echo.

echo 正在收集系统信息...
echo.

:: 1. 系统基本信息
echo [1/8] 系统信息:
echo 操作系统: 
systeminfo | findstr /C:"OS Name" /C:"OS Version"
echo.

:: 2. Node.js环境
echo [2/8] Node.js环境:
node --version 2>nul && echo ✅ Node.js已安装 || echo ❌ Node.js未安装
npm --version 2>nul && echo ✅ npm可用 || echo ❌ npm不可用
echo.

:: 3. 项目文件检查
echo [3/8] 项目文件:
if exist "package.json" (echo ✅ package.json存在) else (echo ❌ package.json不存在)
if exist "src\index.ts" (echo ✅ 主源文件存在) else (echo ❌ 主源文件不存在)
if exist "node_modules" (echo ✅ 依赖已安装) else (echo ❌ 依赖未安装)
if exist "dist" (echo ✅ 编译文件存在) else (echo ❌ 编译文件不存在)
echo.

:: 4. 端口占用检查
echo [4/8] 端口状态:
netstat -an | findstr :21 >nul && echo ⚠️ 端口21被占用 || echo ✅ 端口21空闲
netstat -an | findstr :3000 >nul && echo ⚠️ 端口3000被占用 || echo ✅ 端口3000空闲
echo.

:: 5. 防火墙状态
echo [5/8] 防火墙状态:
netsh advfirewall show allprofiles | findstr /C:"状态" /C:"State"
echo.

:: 6. 网络配置
echo [6/8] 网络配置:
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do (
    set "local_ip=%%a"
    goto :found_ip
)
:found_ip
set local_ip=%local_ip: =%
echo 本机IP: %local_ip%
echo.

:: 7. 进程检查
echo [7/8] 相关进程:
tasklist | findstr node.exe >nul && echo ✅ Node.js进程运行中 || echo ❌ 无Node.js进程
echo.

:: 8. 磁盘空间
echo [8/8] 磁盘空间:
dir /-c | findstr /C:"可用字节"
echo.

echo ========================================
echo           诊断建议
echo ========================================
echo.

:: 生成建议
if not exist "node_modules" (
    echo 🔧 建议1: 安装项目依赖
    echo    运行: npm install
    echo.
)

if not exist "dist" (
    echo 🔧 建议2: 编译TypeScript代码
    echo    运行: npm run build
    echo.
)

netstat -an | findstr :21 >nul && (
    echo 🔧 建议3: 端口21被占用
    echo    检查其他FTP服务器或修改端口配置
    echo.
)

netstat -an | findstr :3000 >nul && (
    echo 🔧 建议4: 端口3000被占用
    echo    检查其他Web服务器或修改端口配置
    echo.
)

echo 💡 推荐操作顺序:
echo 1. 运行 debug-step-by-step.bat 进行详细调试
echo 2. 按步骤检查每个组件
echo 3. 解决发现的问题
echo 4. 重新运行此诊断工具验证
echo.

echo 📋 常用调试命令:
echo - npm install          (安装依赖)
echo - npm run build        (编译代码)
echo - test-ftp-system.bat  (启动系统)
echo - fix-connection-issue.bat (修复连接问题)
echo.

:: 询问是否运行详细调试
set /p run_debug="是否运行详细调试工具? (Y/N): "
if /i "%run_debug%"=="Y" (
    debug-step-by-step.bat
)

echo.
echo 快速诊断完成
pause