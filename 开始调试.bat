@echo off
chcp 65001 >nul
title FTP教室系统调试启动
color 0A

echo ========================================
echo      FTP教室系统调试启动
echo ========================================
echo.

echo 当前目录: %CD%
echo.

:: 检查是否在正确的项目目录
if not exist "package.json" (
    echo ❌ 错误: 当前不在项目根目录
    echo.
    echo 💡 解决方法:
    echo 1. 使用 cd 命令切换到项目目录
    echo 2. 例如: cd D:\21-ftp_system
    echo 3. 然后运行: 开始调试.bat
    echo.
    pause
    exit /b 1
)

echo ✅ 项目目录检查通过
echo.

echo 🔧 可用的调试工具:
echo.
echo 1. 快速诊断 - 检查系统环境和基础问题
echo 2. 分步调试 - 逐个模块详细测试
echo 3. 连接修复 - 修复网络连接问题
echo 4. 启动系统 - 直接启动FTP教室系统
echo 5. 查看帮助 - 显示详细使用说明
echo 0. 退出
echo.

:menu
set /p choice="请选择调试工具 (0-5): "

if "%choice%"=="1" goto :quick_diag
if "%choice%"=="2" goto :step_debug
if "%choice%"=="3" goto :fix_connection
if "%choice%"=="4" goto :start_system
if "%choice%"=="5" goto :show_help
if "%choice%"=="0" goto :end
echo 无效选择，请重新输入
goto :menu

:quick_diag
echo.
echo 启动快速诊断工具...
if exist "quick-diagnosis.bat" (
    call quick-diagnosis.bat
) else (
    echo ❌ quick-diagnosis.bat 文件不存在
)
goto :menu

:step_debug
echo.
echo 启动分步调试工具...
if exist "debug-step-by-step.bat" (
    call debug-step-by-step.bat
) else (
    echo ❌ debug-step-by-step.bat 文件不存在
)
goto :menu

:fix_connection
echo.
echo 启动连接修复工具...
if exist "fix-connection-issue.bat" (
    call fix-connection-issue.bat
) else (
    echo ❌ fix-connection-issue.bat 文件不存在
)
goto :menu

:start_system
echo.
echo 启动FTP教室系统...
if exist "test-ftp-system.bat" (
    call test-ftp-system.bat
) else (
    echo ❌ test-ftp-system.bat 文件不存在
)
goto :menu

:show_help
echo.
echo ========================================
echo           使用说明
echo ========================================
echo.
echo 📋 调试步骤建议:
echo.
echo 1️⃣ 首次使用 - 运行"快速诊断"
echo    检查Node.js环境、项目依赖等基础问题
echo.
echo 2️⃣ 详细检查 - 运行"分步调试"  
echo    逐个模块测试，定位具体问题
echo.
echo 3️⃣ 网络问题 - 运行"连接修复"
echo    解决客户机连接不上的问题
echo.
echo 4️⃣ 正常启动 - 运行"启动系统"
echo    启动完整的FTP教室系统
echo.
echo 🔧 手动调试命令:
echo.
echo 检查环境:
echo   node --version
echo   npm --version
echo.
echo 安装依赖:
echo   npm install
echo.
echo 编译代码:
echo   npm run build
echo.
echo 启动系统:
echo   test-ftp-system.bat
echo.
echo 📁 重要文件位置:
echo   - 调试指引.md (详细说明文档)
echo   - 调试检查清单.md (检查清单)
echo   - package.json (项目配置)
echo   - src/ (源代码目录)
echo.
pause
goto :menu

:end
echo.
echo 调试工具使用完毕
echo 如需帮助请查看 调试指引.md 文件
pause