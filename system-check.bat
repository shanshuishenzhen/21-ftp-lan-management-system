@echo off
title FTP System Diagnosis
color 0A

echo ========================================
echo      FTP System Environment Check
echo ========================================
echo.

echo [1/6] Checking project directory...
if exist "package.json" (
    echo OK - In correct project directory
) else (
    echo ERROR - Not in project directory
    echo Please navigate to project root directory first
    pause
    exit /b 1
)

echo.
echo [2/6] Checking Node.js...
node --version >nul 2>&1
if errorlevel 1 (
    echo ERROR - Node.js not installed
    echo Please install Node.js from https://nodejs.org
) else (
    echo OK - Node.js installed
    node --version
)

echo.
echo [3/6] Checking npm...
npm --version >nul 2>&1
if errorlevel 1 (
    echo ERROR - npm not available
) else (
    echo OK - npm available
    npm --version
)

echo.
echo [4/6] Checking dependencies...
if exist "node_modules" (
    echo OK - Dependencies installed
) else (
    echo WARNING - Installing dependencies...
    npm install
    if errorlevel 1 (
        echo ERROR - Failed to install dependencies
    ) else (
        echo OK - Dependencies installed successfully
    )
)

echo.
echo [5/6] Checking compilation...
if exist "dist" (
    echo OK - Code compiled
) else (
    echo WARNING - Compiling code...
    npm run build
    if errorlevel 1 (
        echo ERROR - Compilation failed
    ) else (
        echo OK - Code compiled successfully
    )
)

echo.
echo [6/6] Checking ports...
netstat -an | findstr :21 >nul
if errorlevel 1 (
    echo OK - Port 21 available
) else (
    echo WARNING - Port 21 in use
)

netstat -an | findstr :3000 >nul
if errorlevel 1 (
    echo OK - Port 3000 available
) else (
    echo WARNING - Port 3000 in use
)

echo.
echo ========================================
echo           Check Complete
echo ========================================
echo.

echo Next steps:
echo.
echo If all checks passed:
echo   Run: test-ftp-system.bat
echo.
echo If there are issues:
echo   Run: fix-connection-issue.bat
echo.
echo For detailed debugging:
echo   Run: manual-debug.bat
echo.

pause