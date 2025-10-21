@echo off
setlocal
chcp 65001 >nul
title 启动干净服务器

echo.
echo ████████████████████████████████████████████████████████████
echo                    启动干净服务器
echo ████████████████████████████████████████████████████████████
echo.

:: 确保在正确的目录
cd /d "%~dp0"
echo 📂 当前目录: %CD%

echo [1/4] 停止现有服务器...
taskkill /IM node.exe /F >nul 2>&1
echo ✅ 已停止现有服务器

echo [2/4] 检查文件...
if exist "clean-server.js" (
    echo ✅ clean-server.js 文件存在
) else (
    echo ❌ clean-server.js 文件不存在
    pause
    exit /b 1
)

echo [3/4] 启动干净服务器...
echo 🚀 正在启动...
node clean-server.js

echo.
echo 🛑 服务器已停止
pause