@echo off
chcp 65001 >nul
title 完整FTP功能测试

echo.
echo ==========================================
echo           完整FTP功能测试
echo ==========================================
echo 服务器: 192.168.1.208:21
echo 测试账户: test / 123
echo.

echo 📝 创建测试上传文件...
echo 这是客户端创建的测试文件 > test-upload.txt
echo 创建时间: %date% %time% >> test-upload.txt
echo 客户端IP: %COMPUTERNAME% >> test-upload.txt

echo.
echo 🔧 准备FTP命令序列...
(
echo open 192.168.1.208
echo test
echo 123
echo binary
echo pwd
echo ls
echo get welcome.txt
echo get test-download.txt
echo put test-upload.txt
echo ls
echo mkdir client-test
echo cd client-test
echo put test-upload.txt uploaded-in-folder.txt
echo ls
echo cd ..
echo ls
echo quit
) > ftp-commands.txt

echo.
echo 🚀 执行完整FTP测试...
echo ==========================================
ftp -s:ftp-commands.txt

echo.
echo ==========================================
echo 📊 测试结果检查:
echo ==========================================

if exist welcome.txt (
    echo ✅ welcome.txt 下载成功
    echo 📄 内容预览:
    type welcome.txt | findstr /n "^"
    echo.
) else (
    echo ❌ welcome.txt 下载失败
)

if exist test-download.txt (
    echo ✅ test-download.txt 下载成功
    echo 📄 内容预览:
    type test-download.txt
    echo.
) else (
    echo ❌ test-download.txt 下载失败
)

if exist test-upload.txt (
    echo ✅ test-upload.txt 创建成功
) else (
    echo ❌ test-upload.txt 创建失败
)

echo.
echo ==========================================
echo 🧹 清理临时文件...
del ftp-commands.txt >nul 2>&1

echo.
echo 测试完成！
echo 如果看到 ✅ 标记，说明FTP功能正常工作
echo 如果看到 ❌ 标记，请检查网络连接和服务器状态
echo.
pause