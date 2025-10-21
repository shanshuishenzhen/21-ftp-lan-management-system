@echo off
chcp 65001 >nul
echo 🔄 更新客户机IP地址
echo ========================================
echo 旧客户机IP: 192.168.1.18
echo 新客户机IP: 192.168.1.6
echo 服务器IP: 192.168.1.14 (不变)
echo.

echo 正在更新配置文件...

REM 更新Python诊断脚本
powershell -Command "(Get-Content 'network-diagnosis.py') -replace '192\.168\.1\.18', '192.168.1.6' | Set-Content 'network-diagnosis.py'"
echo ✅ 已更新 network-diagnosis.py

REM 更新测试脚本
powershell -Command "(Get-Content 'test-client-connectivity.bat') -replace '192\.168\.1\.18', '192.168.1.6' | Set-Content 'test-client-connectivity.bat'"
echo ✅ 已更新 test-client-connectivity.bat

powershell -Command "(Get-Content 'fix-same-network-issue.bat') -replace '192\.168\.1\.18', '192.168.1.6' | Set-Content 'fix-same-network-issue.bat'"
echo ✅ 已更新 fix-same-network-issue.bat

powershell -Command "(Get-Content 'client-test-script.bat') -replace '192\.168\.1\.18', '192.168.1.6' | Set-Content 'client-test-script.bat'"
echo ✅ 已更新 client-test-script.bat

echo.
echo ✅ 所有配置文件已更新完成！
echo.
echo 📋 现在测试新的客户机IP连通性:
ping -n 4 192.168.1.6

if %errorLevel% equ 0 (
    echo ✅ 客户机连通正常！
) else (
    echo ❌ 客户机仍然不可达，需要进一步诊断
)

echo.
pause