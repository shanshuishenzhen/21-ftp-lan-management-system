@echo off
chcp 65001 >nul
echo 🌐 有线/无线混合网络FTP连接诊断
echo ========================================
echo 服务器IP: 192.168.1.14
echo 客户机IP: 192.168.1.18
echo 问题: 考虑有线和无线连接的混合环境
echo.

echo 📋 第一步: 检查服务器网络连接类型
echo ----------------------------------------
echo 当前网络适配器状态:
netsh interface show interface
echo.

echo 详细网络配置:
ipconfig /all | findstr /C:"适配器" /C:"IPv4" /C:"物理地址" /C:"DHCP"
echo.

echo 📋 第二步: 分析网络拓扑
echo ----------------------------------------
echo 检查默认网关:
ipconfig | findstr "默认网关"
echo.

echo 检查路由表:
route print | findstr "192.168.1"
echo.

echo 📋 第三步: 有线/无线隔离检测
echo ----------------------------------------
echo 常见的有线/无线隔离问题:
echo 1. 路由器启用了有线/无线隔离
echo 2. 不同的VLAN配置
echo 3. 不同的网络段分配
echo 4. AP隔离影响无线设备间通信
echo.

echo 测试网关连通性:
ping -n 2 192.168.1.1
echo.

echo 📋 第四步: 网络设备类型检测
echo ----------------------------------------
echo 尝试检测网络设备类型...

REM 检查网络适配器类型
for /f "tokens=*" %%i in ('wmic path win32_networkadapter where "NetConnectionStatus=2" get Name^,AdapterType /format:list ^| findstr "="') do (
    echo %%i
)
echo.

echo 📋 第五步: 混合网络连接测试
echo ----------------------------------------
echo 测试策略:
echo 1. 如果服务器是有线连接，客户机是无线
echo 2. 如果服务器是无线连接，客户机是有线
echo 3. 两者都是无线但在不同频段 (2.4G vs 5G)
echo.

echo 当前服务器连接分析:
netsh wlan show profiles 2>nul
if %errorLevel% equ 0 (
    echo ✅ 服务器支持无线连接
    netsh wlan show interfaces 2>nul | findstr /C:"状态" /C:"SSID" /C:"信号"
) else (
    echo ❌ 服务器可能使用有线连接
)
echo.

echo 📋 第六步: 解决方案建议
echo ========================================
echo.

echo 🔧 方案1: 路由器配置检查 (最重要)
echo ----------------------------------------
echo 需要检查路由器的以下设置:
echo.
echo 1. 有线/无线隔离设置:
echo    - 登录路由器管理界面 (192.168.1.1)
echo    - 查找 "有线/无线隔离" 或 "Wired/Wireless Isolation"
echo    - 确保设置为 "禁用" 或 "关闭"
echo.
echo 2. AP隔离设置:
echo    - 无线设置 → 高级设置
echo    - 查找 "AP隔离" 或 "客户端隔离"
echo    - 确保设置为 "禁用"
echo.
echo 3. VLAN设置:
echo    - 高级设置 → VLAN配置
echo    - 确保有线和无线在同一VLAN
echo    - 或禁用VLAN隔离
echo.

echo 🔧 方案2: 网络连接类型统一
echo ----------------------------------------
echo 临时解决方案 - 统一连接类型:
echo.
echo 选项A: 都使用有线连接
echo - 将无线设备改为有线连接
echo - 使用网线直接连接到路由器/交换机
echo.
echo 选项B: 都使用无线连接
echo - 确保连接到同一个WiFi网络
echo - 检查是否连接到同一频段 (2.4G或5G)
echo.
echo 选项C: 检查双频WiFi设置
echo - 如果路由器支持2.4G和5G双频
echo - 确保两个设备连接到相同频段
echo - 或启用频段间通信
echo.

echo 🔧 方案3: 网络桥接配置
echo ----------------------------------------
echo 高级解决方案:
echo 1. 在路由器中启用桥接模式
echo 2. 配置有线和无线网络桥接
echo 3. 确保所有设备在同一广播域
echo.

echo 📋 第七步: 客户机端检查指导
echo ========================================
echo 请指导客户机用户检查以下内容:
echo.

echo 1. 确认连接类型:
echo    客户机运行: netsh interface show interface
echo.
echo 2. 如果是无线连接，检查WiFi信息:
echo    客户机运行: netsh wlan show interfaces
echo.
echo 3. 确认网关一致性:
echo    客户机运行: ipconfig ^| findstr "默认网关"
echo    应该显示: 192.168.1.1 (与服务器相同)
echo.
echo 4. 测试网关连通性:
echo    客户机运行: ping 192.168.1.1
echo.

echo 🚀 快速测试方案
echo ========================================
set /p test_choice="是否进行快速连接类型测试? (y/n): "

if /i "%test_choice%"=="y" (
    echo.
    echo 正在进行网络连接类型分析...
    
    REM 检查是否有活动的无线连接
    netsh wlan show interfaces | findstr "状态" | findstr "已连接" >nul
    if %errorLevel% equ 0 (
        echo ✅ 服务器使用无线连接
        echo 无线网络信息:
        netsh wlan show interfaces | findstr /C:"SSID" /C:"信号" /C:"频道"
        set SERVER_TYPE=wireless
    ) else (
        echo ✅ 服务器使用有线连接
        set SERVER_TYPE=wired
    )
    
    echo.
    echo 📋 基于服务器连接类型的建议:
    if "%SERVER_TYPE%"=="wireless" (
        echo 服务器使用无线连接，建议客户机:
        echo 1. 连接到相同的WiFi网络
        echo 2. 确认连接到相同频段
        echo 3. 检查路由器AP隔离设置
    ) else (
        echo 服务器使用有线连接，建议客户机:
        echo 1. 如果客户机是无线，检查有线/无线隔离
        echo 2. 尝试将客户机也改为有线连接
        echo 3. 检查路由器桥接设置
    )
)

echo.
echo 📞 路由器配置指导
echo ========================================
echo 常见路由器品牌的设置位置:
echo.
echo TP-Link:
echo - 高级功能 → 无线设置 → 无线高级设置
echo - 禁用 "隔离" 或 "AP隔离"
echo.
echo 华为/荣耀:
echo - 更多功能 → 安全设置 → 访问控制
echo - 关闭 "AP隔离" 和 "有线无线隔离"
echo.
echo 小米:
echo - 高级设置 → WiFi设置
echo - 关闭 "客户端隔离"
echo.
echo D-Link:
echo - 无线设置 → 高级
echo - 禁用 "无线隔离"
echo.
echo 网件(NETGEAR):
echo - 高级 → 无线设置
echo - 禁用 "无线隔离"
echo.

echo 📋 验证修复效果
echo ========================================
echo 路由器配置修改后，请测试:
echo 1. 服务器ping客户机: ping 192.168.1.18
echo 2. 客户机ping服务器: ping 192.168.1.14
echo 3. 双向ping成功后测试FTP连接
echo.

pause