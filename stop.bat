@echo off
chcp 65001 >nul
title 停止FTP教室系统

echo.
echo ████████████████████████████████████████████████████████████
echo                停止FTP教室管理系统
echo ████████████████████████████████████████████████████████████
echo.

echo [1/2] 停止服务器进程...

:: 停止Node.js进程
taskkill /IM node.exe /F >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ 已停止Node.js进程
) else (
    echo ⚠️  没有找到Node.js进程
)

echo [2/2] 释放端口...

:: 释放端口8080
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8080 2^>nul') do (
    taskkill /PID %%a /F >nul 2>&1
    if !errorlevel! equ 0 (
        echo ✅ 端口8080已释放
    )
)

:: 验证端口状态
netstat -ano | findstr :8080 >nul 2>&1
if %errorlevel% neq 0 (
    echo ✅ 端口8080已完全释放
) else (
    echo ⚠️  端口8080可能仍被占用
)

echo.
echo ████████████████████████████████████████████████████████████
echo 🛑 FTP教室系统已停止
echo ████████████████████████████████████████████████████████████
echo.

timeout /t 2 >nul