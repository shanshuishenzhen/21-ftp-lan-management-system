# 客户机连接故障排除指南

## 🔍 问题诊断步骤

### 1. 网络连通性检查
在客户机(192.168.44.63)上运行：
```cmd
ping 192.168.44.99
```
**期望结果**: 0% 丢包，延迟 <10ms

### 2. 端口连通性检查
```cmd
telnet 192.168.44.99 21
telnet 192.168.44.99 8080
```
**期望结果**: 能够连接，不显示"连接失败"

### 3. 防火墙检查
在客户机上检查防火墙：
```cmd
netsh advfirewall show allprofiles state
```

### 4. FTP客户端测试
```cmd
ftp 192.168.44.99
```
输入用户名: `anonymous`
输入密码: `test@example.com`

## 🛠️ 常见问题解决方案

### 问题1: "连接被拒绝"
**原因**: 防火墙阻止连接
**解决**: 
```cmd
# 在客户机上添加防火墙规则
netsh advfirewall firewall add rule name="Allow FTP Out" dir=out action=allow protocol=TCP remoteport=21
netsh advfirewall firewall add rule name="Allow HTTP Out" dir=out action=allow protocol=TCP remoteport=8080
```

### 问题2: "连接超时"
**原因**: 网络路由问题
**解决**: 
```cmd
# 检查路由表
route print
# 添加静态路由(如果需要)
route add 192.168.44.99 mask 255.255.255.255 192.168.44.1
```

### 问题3: "530 Login incorrect"
**原因**: FTP认证失败(这是正常的，说明连接成功)
**解决**: 连接已成功，只是匿名登录被拒绝

### 问题4: 蓝牙网络不稳定
**原因**: 蓝牙连接质量问题
**解决**: 
1. 重新配对蓝牙设备
2. 检查蓝牙驱动程序
3. 尝试使用WiFi热点连接

## 📞 获取帮助

如果问题仍然存在，请提供以下信息：
1. `ipconfig` 输出结果
2. `ping 192.168.44.99` 结果
3. `telnet 192.168.44.99 21` 结果
4. 防火墙状态
5. 错误信息截图

## 🎯 快速测试命令

在客户机上运行这个一键测试：
```cmd
@echo off
echo === 快速连接测试 ===
echo 1. 网络测试:
ping -n 2 192.168.44.99
echo.
echo 2. FTP端口测试:
telnet 192.168.44.99 21
echo.
echo 3. HTTP端口测试:
curl -I http://192.168.44.99:8080/health
echo.
echo 测试完成！
pause
```