@echo off
title FTP系统分步调试工具
color 0E

echo ========================================
echo      FTP系统分步调试工具
echo ========================================
echo.

:: 创建调试日志
echo FTP教室系统调试记录 > debug-log.txt
echo 开始时间: %date% %time% >> debug-log.txt
echo ======================== >> debug-log.txt

:menu
echo 请选择调试步骤:
echo.
echo 1. 环境检查 (Node.js, npm, 依赖)
echo 2. 编译检查 (TypeScript编译)
echo 3. 数据库测试 (SQLite初始化)
echo 4. FTP服务器测试 (单独启动FTP)
echo 5. Web服务器测试 (单独启动Web)
echo 6. 端口检查 (21, 3000端口状态)
echo 7. 防火墙配置 (添加防火墙规则)
echo 8. 完整系统测试 (启动完整系统)
echo 9. 网络连接测试 (客户端连接)
echo 10. 查看调试日志
echo 11. 清理和重置
echo 0. 退出
echo.
set /p choice="请选择 (0-11): "

if "%choice%"=="1" goto :env_check
if "%choice%"=="2" goto :compile_check
if "%choice%"=="3" goto :db_test
if "%choice%"=="4" goto :ftp_test
if "%choice%"=="5" goto :web_test
if "%choice%"=="6" goto :port_check
if "%choice%"=="7" goto :firewall_config
if "%choice%"=="8" goto :full_test
if "%choice%"=="9" goto :network_test
if "%choice%"=="10" goto :view_log
if "%choice%"=="11" goto :cleanup
if "%choice%"=="0" goto :end
goto :menu

:env_check
echo.
echo [1/4] 检查Node.js环境...
node --version
if errorlevel 1 (
    echo ❌ Node.js未安装或不在PATH中
    echo 请从 https://nodejs.org 下载安装Node.js
    echo Node.js检查失败 >> debug-log.txt
    pause
    goto :menu
) else (
    echo ✅ Node.js环境正常
    echo Node.js检查通过 >> debug-log.txt
)

echo.
echo [2/4] 检查npm环境...
npm --version
if errorlevel 1 (
    echo ❌ npm不可用
    echo npm检查失败 >> debug-log.txt
) else (
    echo ✅ npm环境正常
    echo npm检查通过 >> debug-log.txt
)

echo.
echo [3/4] 检查项目依赖...
if not exist "node_modules" (
    echo ⚠️ node_modules目录不存在，正在安装依赖...
    npm install
    if errorlevel 1 (
        echo ❌ 依赖安装失败
        echo 依赖安装失败 >> debug-log.txt
    ) else (
        echo ✅ 依赖安装成功
        echo 依赖安装成功 >> debug-log.txt
    )
) else (
    echo ✅ 依赖目录存在
    echo 依赖检查通过 >> debug-log.txt
)

echo.
echo [4/4] 检查关键依赖包...
npm list express typescript
echo 环境检查完成 >> debug-log.txt
pause
goto :menu

:compile_check
echo.
echo [1/3] 清理旧的编译文件...
if exist "dist" rmdir /s /q dist
echo ✅ 清理完成

echo.
echo [2/3] 编译TypeScript...
npm run build
if errorlevel 1 (
    echo ❌ TypeScript编译失败
    echo 编译失败 >> debug-log.txt
    pause
    goto :menu
) else (
    echo ✅ TypeScript编译成功
    echo 编译成功 >> debug-log.txt
)

echo.
echo [3/3] 检查编译结果...
if exist "dist\index.js" (
    echo ✅ 主文件编译成功
    echo 主文件编译成功 >> debug-log.txt
) else (
    echo ❌ 主文件编译失败
    echo 主文件编译失败 >> debug-log.txt
)

if exist "dist\ftp" (
    echo ✅ FTP模块编译成功
    echo FTP模块编译成功 >> debug-log.txt
) else (
    echo ❌ FTP模块编译失败
    echo FTP模块编译失败 >> debug-log.txt
)

pause
goto :menu

:db_test
echo.
echo [1/2] 创建数据目录...
if not exist "data" mkdir data
echo ✅ 数据目录已创建

echo.
echo [2/2] 测试数据库初始化...
node -e "
const { DatabaseManager } = require('./dist/database/connection');
DatabaseManager.getInstance().initializeSQLite()
  .then(() => {
    console.log('✅ 数据库初始化成功');
    process.exit(0);
  })
  .catch(err => {
    console.error('❌ 数据库初始化失败:', err.message);
    process.exit(1);
  });
"

if errorlevel 1 (
    echo 数据库测试失败 >> debug-log.txt
) else (
    echo 数据库测试成功 >> debug-log.txt
)

if exist "data\classroom.db" (
    echo ✅ 数据库文件已创建
    echo 数据库文件创建成功 >> debug-log.txt
) else (
    echo ❌ 数据库文件未创建
    echo 数据库文件创建失败 >> debug-log.txt
)

pause
goto :menu

:ftp_test
echo.
echo 测试FTP服务器单独启动...
echo 创建FTP测试脚本...

(
echo const { FTPServiceManager } = require('./dist/ftp'^);
echo const { DatabaseManager } = require('./dist/database/connection'^);
echo.
echo async function testFTP(^) {
echo   try {
echo     // 初始化数据库
echo     await DatabaseManager.getInstance(^).initializeSQLite(^);
echo     console.log('✅ 数据库初始化成功'^);
echo.
echo     // 启动FTP服务器
echo     const ftpManager = FTPServiceManager.getInstance(^);
echo     await ftpManager.initialize(^);
echo     console.log('✅ FTP服务器启动成功'^);
echo.
echo     // 显示状态
echo     const status = ftpManager.getStatus(^);
echo     console.log('📊 FTP状态:', status^);
echo.
echo     // 创建测试用户
echo     const ftpServer = ftpManager.getFTPServer(^);
echo     if (ftpServer^) {
echo       await ftpServer.createUser('testuser', 'testpass', 50^);
echo       console.log('✅ 测试用户创建成功'^);
echo     }
echo.
echo     console.log('🎉 FTP服务器测试完成，按Ctrl+C停止'^);
echo.
echo   } catch (error^) {
echo     console.error('❌ FTP测试失败:', error.message^);
echo     process.exit(1^);
echo   }
echo }
echo.
echo testFTP(^);
) > test-ftp-only.js

echo 启动FTP测试...
node test-ftp-only.js

if errorlevel 1 (
    echo FTP测试失败 >> debug-log.txt
) else (
    echo FTP测试成功 >> debug-log.txt
)

del test-ftp-only.js
pause
goto :menu

:web_test
echo.
echo 测试Web服务器单独启动...
echo 创建Web测试脚本...

(
echo const express = require('express'^);
echo const app = express(^);
echo.
echo app.get('/test', (req, res^) =^> {
echo   res.json({ message: 'Web服务器正常', timestamp: new Date(^) }^);
echo }^);
echo.
echo app.get('/health', (req, res^) =^> {
echo   res.json({ status: 'ok', service: 'web-test' }^);
echo }^);
echo.
echo const server = app.listen(3000, '0.0.0.0', (^) =^> {
echo   console.log('✅ Web服务器启动成功: http://localhost:3000'^);
echo   console.log('🔗 测试地址: http://localhost:3000/test'^);
echo   console.log('❤️ 健康检查: http://localhost:3000/health'^);
echo   console.log('按Ctrl+C停止服务器'^);
echo }^);
echo.
echo server.on('error', (error^) =^> {
echo   console.error('❌ Web服务器启动失败:', error.message^);
echo   process.exit(1^);
echo }^);
) > test-web-only.js

echo 启动Web测试...
start "Web测试服务器" node test-web-only.js

echo 等待服务器启动...
timeout /t 3 /nobreak >nul

echo 测试Web服务器响应...
curl -s http://localhost:3000/test
if errorlevel 1 (
    echo ❌ Web服务器测试失败
    echo Web测试失败 >> debug-log.txt
) else (
    echo ✅ Web服务器测试成功
    echo Web测试成功 >> debug-log.txt
)

del test-web-only.js
pause
goto :menu

:port_check
echo.
echo 检查端口占用情况...
echo.
echo [1/3] 检查FTP端口21:
netstat -an | findstr :21
if errorlevel 1 (
    echo ✅ 端口21空闲
    echo 端口21空闲 >> debug-log.txt
) else (
    echo ⚠️ 端口21被占用
    echo 端口21被占用 >> debug-log.txt
)

echo.
echo [2/3] 检查Web端口3000:
netstat -an | findstr :3000
if errorlevel 1 (
    echo ✅ 端口3000空闲
    echo 端口3000空闲 >> debug-log.txt
) else (
    echo ⚠️ 端口3000被占用
    echo 端口3000被占用 >> debug-log.txt
)

echo.
echo [3/3] 检查所有监听端口:
netstat -an | findstr LISTENING

echo 端口检查完成 >> debug-log.txt
pause
goto :menu

:firewall_config
echo.
echo 配置Windows防火墙规则...
echo.
echo [1/3] 删除旧规则...
netsh advfirewall firewall delete rule name="FTP-Server" >nul 2>&1
netsh advfirewall firewall delete rule name="FTP-Data" >nul 2>&1
netsh advfirewall firewall delete rule name="Web-Management" >nul 2>&1

echo [2/3] 添加新规则...
netsh advfirewall firewall add rule name="FTP-Server" dir=in action=allow protocol=TCP localport=21
netsh advfirewall firewall add rule name="FTP-Data" dir=in action=allow protocol=TCP localport=20
netsh advfirewall firewall add rule name="Web-Management" dir=in action=allow protocol=TCP localport=3000

echo [3/3] 验证规则...
netsh advfirewall firewall show rule name="FTP-Server"

echo ✅ 防火墙规则配置完成
echo 防火墙配置完成 >> debug-log.txt
pause
goto :menu

:full_test
echo.
echo 启动完整系统测试...
echo 这将启动完整的FTP教室系统
echo.
set /p confirm="确定要启动完整系统吗? (Y/N): "
if /i not "%confirm%"=="Y" goto :menu

echo 启动完整系统...
echo 完整系统测试开始 >> debug-log.txt
start "FTP教室系统" test-ftp-system.bat

echo 等待系统启动...
timeout /t 10 /nobreak >nul

echo 测试系统响应...
curl -s http://localhost:3000/api/v1/health
if errorlevel 1 (
    echo ❌ 系统启动可能失败
    echo 完整系统测试失败 >> debug-log.txt
) else (
    echo ✅ 系统启动成功
    echo 完整系统测试成功 >> debug-log.txt
)

pause
goto :menu

:network_test
echo.
echo 网络连接测试...
echo.
echo 1. 基础网络诊断
echo 2. 客户端连接测试
echo 3. 特定IP测试 (192.168.44.63)
echo 4. 返回主菜单
echo.
set /p net_choice="请选择 (1-4): "

if "%net_choice%"=="1" network-connection-test.bat
if "%net_choice%"=="2" client-simple.bat
if "%net_choice%"=="3" test-client-192-168-44-63.bat
if "%net_choice%"=="4" goto :menu

echo 网络测试完成 >> debug-log.txt
pause
goto :menu

:view_log
echo.
echo ========================================
echo           调试日志内容
echo ========================================
if exist debug-log.txt (
    type debug-log.txt
) else (
    echo 调试日志文件不存在
)
echo ========================================
pause
goto :menu

:cleanup
echo.
echo 清理和重置...
echo.
echo 警告: 这将删除以下内容:
echo - 编译文件 (dist目录)
echo - 数据库文件 (data目录)
echo - 日志文件
echo - 临时文件
echo.
set /p cleanup_confirm="确定要清理吗? (Y/N): "
if /i not "%cleanup_confirm%"=="Y" goto :menu

echo 正在清理...
if exist "dist" rmdir /s /q dist
if exist "data" rmdir /s /q data
if exist "logs" rmdir /s /q logs
if exist "uploads" rmdir /s /q uploads
if exist "exports" rmdir /s /q exports
if exist "debug-log.txt" del debug-log.txt
if exist "test-*.js" del test-*.js

echo ✅ 清理完成
pause
goto :menu

:end
echo.
echo 调试工具使用完毕
echo 调试日志已保存到 debug-log.txt
echo 感谢使用FTP教室系统调试工具！
pause