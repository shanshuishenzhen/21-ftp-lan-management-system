@echo off
chcp 65001 >nul
echo 🔌 USB网络共享测试
echo ========================================
echo 测试USB网络共享是否正常工作
echo.

echo 📋 第一步: 检查网络适配器
echo ----------------------------------------
echo 当前网络适配器状态:
netsh interface show interface
echo.

echo 📋 第二步: 检查IP配置
echo ----------------------------------------
echo 所有网络接口IP配置:
ipconfig | findstr /C:"适配器" /C:"IPv4" /C:"默认网关"
echo.

echo 📋 第三步: 检测USB网络接口
echo ----------------------------------------
echo 查找USB网络共享接口:
ipconfig | findstr /A /C:"USB" /C:"Remote NDIS" /C:"RNDIS"
echo.

echo 📋 第四步: 测试网络连通性
echo ----------------------------------------
echo 测试互联网连接:
ping -n 2 8.8.8.8
echo.

echo 📋 第五步: 检查FTP服务状态
echo ----------------------------------------
echo 检查FTP端口监听:
netstat -an | findstr ":21"
echo.

echo 当前监听的所有端口:
netstat -an | findstr "LISTENING" | findstr ":21\|:8080\|:80"
echo.

echo 📋 第六步: 获取当前IP地址
echo ----------------------------------------
echo 提取当前活动IP地址:
for /f "tokens=2 delims=:" %%i in ('ipconfig ^| findstr "IPv4"') do (
    set ip=%%i
    set ip=!ip: =!
    echo 发现IP地址: !ip!
)
echo.

echo 📋 USB网络共享配置指导:
echo ========================================
echo.

echo 【Android手机USB共享】:
echo 1. 用USB线连接手机和电脑
echo 2. 手机: 设置 → 网络和互联网 → 热点和网络共享
echo 3. 启用 "USB网络共享"
echo 4. 电脑会自动获得新IP (通常192.168.42.x)
echo.

echo 【iPhone USB共享】:
echo 1. 用USB线连接iPhone和电脑
echo 2. iPhone: 设置 → 个人热点 → 允许其他人加入
echo 3. 选择 "仅USB" 模式
echo 4. 电脑自动安装驱动并连接
echo.

echo 📋 验证USB共享成功的标志:
echo ========================================
echo ✅ 网络适配器中出现USB相关接口
echo ✅ 获得新的IP地址 (通常192.168.42.x或172.20.10.x)
echo ✅ 能够ping通互联网 (8.8.8.8)
echo ✅ FTP服务在新IP上正常监听
echo.

echo 📞 USB共享的优势:
echo ========================================
echo 1. 绕过WiFi热点的AP隔离限制
echo 2. 更稳定的网络连接
echo 3. 通常更快的传输速度
echo 4. 手机可以同时充电
echo.

echo 🔧 如果USB共享不工作:
echo ========================================
echo 1. 检查USB线是否支持数据传输
echo 2. 确认手机USB调试模式已启用
echo 3. 更新手机驱动程序
echo 4. 尝试不同的USB端口
echo 5. 重启手机和电脑
echo.

pause