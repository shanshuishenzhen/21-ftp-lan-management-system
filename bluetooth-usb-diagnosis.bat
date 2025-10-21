@echo off
chcp 65001 >nul
echo 🔵 蓝牙/USB网络共享诊断
echo ========================================
echo 检查蓝牙和USB网络共享是否正确配置
echo.

echo 📋 第一步: 检查所有网络适配器
echo ----------------------------------------
echo 详细网络适配器信息:
ipconfig /all | findstr /C:"适配器" /C:"IPv4" /C:"物理地址" /C:"DHCP"
echo.

echo 📋 第二步: 检查蓝牙网络连接
echo ----------------------------------------
echo 蓝牙网络适配器状态:
netsh interface show interface | findstr /C:"蓝牙" /C:"Bluetooth"
echo.

echo 📋 第三步: 检查USB网络设备
echo ----------------------------------------
echo 查找USB网络相关设备:
wmic path win32_networkadapter where "NetConnectionStatus=2" get Name,AdapterType,NetConnectionID /format:list | findstr "="
echo.

echo 📋 第四步: 检查网络共享服务
echo ----------------------------------------
echo 检查网络共享相关服务:
sc query SharedAccess
echo.

echo 📋 第五步: 测试网络连通性
echo ----------------------------------------
echo 当前活动连接测试:
echo 测试互联网连接:
ping -n 1 8.8.8.8
echo.

echo 测试客户机连接:
ping -n 2 192.168.22.62
if %errorLevel% equ 0 (
    echo ✅ 客户机连通成功！AP隔离问题已解决
) else (
    echo ❌ 客户机仍然不可达
)
echo.

echo 📋 第六步: 蓝牙网络共享配置检查
echo ----------------------------------------
echo 蓝牙网络共享可能的问题:
echo 1. 蓝牙配对但未启用网络共享
echo 2. 需要在蓝牙设置中启用"个人区域网络"
echo 3. 蓝牙驱动程序问题
echo.

echo 🔧 蓝牙网络共享配置步骤:
echo ========================================
echo.

echo 【Windows端配置】:
echo 1. 控制面板 → 设备和打印机
echo 2. 找到配对的手机设备，右键点击
echo 3. 选择 "连接到" → "接入点"
echo 4. 或者选择 "使用" → "网络连接"
echo.

echo 【手机端配置】:
echo 1. 蓝牙设置 → 已配对设备
echo 2. 点击电脑设备名称
echo 3. 启用 "互联网连接共享" 或 "网络共享"
echo.

echo 📋 第七步: USB网络共享配置检查
echo ----------------------------------------
echo USB网络共享可能的问题:
echo 1. USB线仅支持充电，不支持数据传输
echo 2. 手机未启用USB网络共享
echo 3. 电脑未识别手机网络设备
echo.

echo 🔧 USB网络共享配置步骤:
echo ========================================
echo.

echo 【手机端配置】:
echo 1. 用USB线连接手机和电脑
echo 2. 手机设置 → 连接与共享 → 个人热点
echo 3. 启用 "USB共享网络" 或 "USB网络共享"
echo.

echo 【验证USB共享成功】:
echo 1. 电脑会出现新的网络适配器
echo 2. 通常名称包含 "Remote NDIS" 或 "USB"
echo 3. 获得新的IP地址 (192.168.42.x 或 172.20.10.x)
echo.

echo 📋 第八步: 当前网络状态总结
echo ========================================
echo 当前网络配置:
echo - 服务器IP: 192.168.22.95 (WiFi热点)
echo - 客户机IP: 192.168.22.62 (WiFi热点)
echo - 网关: 192.168.22.24 (手机热点)
echo - 连通性: 仍然受AP隔离影响
echo.

echo 💡 建议的解决方案:
echo ========================================
echo 1. 确认蓝牙网络共享已正确启用
echo 2. 或者尝试USB网络共享
echo 3. 检查手机是否支持关闭AP隔离
echo 4. 考虑使用其他网络环境
echo.

echo 🧪 快速测试方法:
echo ========================================
echo 如果蓝牙/USB网络共享成功:
echo 1. 服务器会获得新的IP地址
echo 2. 客户机可以ping通服务器
echo 3. FTP连接应该正常工作
echo.

pause