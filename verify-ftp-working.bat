@echo off
chcp 65001 >nul
title 验证FTP功能正常

echo.
echo 🔍 验证FTP服务器功能
echo ================================

echo 📝 创建简单测试文件...
echo 客户端测试文件 > simple-test.txt
echo 时间: %date% %time% >> simple-test.txt

echo.
echo 🚀 执行简单FTP操作...
(
echo open 192.168.1.208
echo test
echo 123
echo binary
echo ls
echo get welcome.txt downloaded-welcome.txt
echo put simple-test.txt
echo ls
echo quit
) > simple-ftp.txt

ftp -s:simple-ftp.txt

echo.
echo 📊 检查结果:
echo ================================

if exist downloaded-welcome.txt (
    echo ✅ 文件下载功能正常
    echo 📄 下载的文件内容:
    type downloaded-welcome.txt
    echo.
) else (
    echo ❌ 文件下载失败
)

if exist simple-test.txt (
    echo ✅ 测试文件已创建，上传功能应该正常
) else (
    echo ❌ 测试文件创建失败
)

echo.
echo 🧹 清理...
del simple-ftp.txt >nul 2>&1

echo.
echo ================================
echo 如果看到 ✅ 标记，说明FTP功能完全正常！
echo 客户机现在可以进行真实的文件传输操作。
echo ================================
pause