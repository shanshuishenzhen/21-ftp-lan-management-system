@echo off
title Manual Debug Tool
color 0E

echo ========================================
echo        Manual Debug Tool
echo ========================================
echo.

echo Current directory: %CD%
echo.

:menu
echo Available debug options:
echo.
echo 1. Environment Check
echo 2. Install Dependencies  
echo 3. Compile Code
echo 4. Test Database
echo 5. Test FTP Server
echo 6. Test Web Server
echo 7. Check Ports
echo 8. Fix Firewall
echo 9. Start Full System
echo 0. Exit
echo.

set /p choice="Select option (0-9): "

if "%choice%"=="1" goto :env_check
if "%choice%"=="2" goto :install_deps
if "%choice%"=="3" goto :compile
if "%choice%"=="4" goto :test_db
if "%choice%"=="5" goto :test_ftp
if "%choice%"=="6" goto :test_web
if "%choice%"=="7" goto :check_ports
if "%choice%"=="8" goto :fix_firewall
if "%choice%"=="9" goto :start_system
if "%choice%"=="0" goto :end
echo Invalid choice
goto :menu

:env_check
echo.
echo === Environment Check ===
echo Node.js version:
node --version
echo npm version:
npm --version
echo Project files:
if exist "package.json" (echo OK - package.json exists) else (echo ERROR - package.json missing)
if exist "src" (echo OK - src directory exists) else (echo ERROR - src directory missing)
pause
goto :menu

:install_deps
echo.
echo === Installing Dependencies ===
npm install
pause
goto :menu

:compile
echo.
echo === Compiling Code ===
npm run build
pause
goto :menu

:test_db
echo.
echo === Testing Database ===
if not exist "data" mkdir data
node -e "const {DatabaseManager} = require('./dist/database/connection'); DatabaseManager.getInstance().initializeSQLite().then(() => console.log('Database OK')).catch(err => console.error('Database Error:', err.message));"
pause
goto :menu

:test_ftp
echo.
echo === Testing FTP Server ===
echo Creating FTP test script...
echo const {FTPServiceManager} = require('./dist/ftp'); > test-ftp.js
echo const {DatabaseManager} = require('./dist/database/connection'); >> test-ftp.js
echo async function test() { >> test-ftp.js
echo   try { >> test-ftp.js
echo     await DatabaseManager.getInstance().initializeSQLite(); >> test-ftp.js
echo     const ftp = FTPServiceManager.getInstance(); >> test-ftp.js
echo     await ftp.initialize(); >> test-ftp.js
echo     console.log('FTP Server OK'); >> test-ftp.js
echo   } catch(e) { console.error('FTP Error:', e.message); } >> test-ftp.js
echo } >> test-ftp.js
echo test(); >> test-ftp.js

node test-ftp.js
del test-ftp.js
pause
goto :menu

:test_web
echo.
echo === Testing Web Server ===
echo const express = require('express'); > test-web.js
echo const app = express(); >> test-web.js
echo app.get('/test', (req,res) => res.json({status:'ok'})); >> test-web.js
echo const server = app.listen(3001, () => { >> test-web.js
echo   console.log('Web Server OK on port 3001'); >> test-web.js
echo   server.close(); >> test-web.js
echo }); >> test-web.js

node test-web.js
del test-web.js
pause
goto :menu

:check_ports
echo.
echo === Checking Ports ===
echo Port 21 status:
netstat -an | findstr :21
echo Port 3000 status:
netstat -an | findstr :3000
echo All listening ports:
netstat -an | findstr LISTENING
pause
goto :menu

:fix_firewall
echo.
echo === Configuring Firewall ===
netsh advfirewall firewall add rule name="FTP-Server" dir=in action=allow protocol=TCP localport=21
netsh advfirewall firewall add rule name="FTP-Data" dir=in action=allow protocol=TCP localport=20
netsh advfirewall firewall add rule name="Web-Server" dir=in action=allow protocol=TCP localport=3000
echo Firewall rules added
pause
goto :menu

:start_system
echo.
echo === Starting Full System ===
if exist "test-ftp-system.bat" (
    call test-ftp-system.bat
) else (
    echo ERROR - test-ftp-system.bat not found
)
pause
goto :menu

:end
echo.
echo Debug session complete
pause