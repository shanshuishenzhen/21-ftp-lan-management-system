@echo off
chcp 65001 >nul
title 快速FTP测试

echo.
echo 🚀 快速FTP连接测试
echo 服务器: 192.168.1.208
echo 账户: test / 123
echo.

echo 创建测试文件...
echo Hello from client! > client-test.txt
echo %date% %time% >> client-test.txt

echo.
echo 连接FTP服务器...
(
echo open 192.168.1.208
echo test
echo 123
echo ls
echo get welcome.txt
echo put client-test.txt
echo ls
echo quit
) > quick-ftp.txt

ftp -s:quick-ftp.txt

echo.
echo 检查结果:
if exist welcome.txt (
    echo ✅ 文件下载成功！
    echo 📄 welcome.txt 内容:
    type welcome.txt
) else (
    echo ❌ 文件下载失败
)

echo.
del quick-ftp.txt >nul 2>&1
echo 测试完成！
pause