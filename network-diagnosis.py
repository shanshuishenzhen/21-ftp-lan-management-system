#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
跨网段FTP连接诊断工具
专门用于诊断 192.168.1.14 (服务�? �?192.168.0.129 (客户�? 的连接问�?
"""

import socket
import subprocess
import platform
import time
import sys
import os

class NetworkDiagnostics:
    def __init__(self):
        self.server_ip = "192.168.1.14"
        self.client_ip = "192.168.1.6"  # 更新为正确的客户机IP
        self.ftp_port = 21
        self.http_port = 8080
        
    def print_header(self, title):
        print("\n" + "="*60)
        print(f"🔍 {title}")
        print("="*60)
    
    def print_section(self, title):
        print(f"\n📋 {title}")
        print("-"*40)
    
    def get_local_ip(self):
        """获取本机IP地址"""
        try:
            # 连接到一个远程地址来获取本机IP
            s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            s.connect(("8.8.8.8", 80))
            local_ip = s.getsockname()[0]
            s.close()
            return local_ip
        except:
            return "未知"
    
    def check_network_config(self):
        """检查网络配�?""
        self.print_section("网络配置检�?)
        
        local_ip = self.get_local_ip()
        print(f"本机IP地址: {local_ip}")
        
        # 判断当前机器角色
        if local_ip.startswith("192.168.1."):
            print("�?当前机器: FTP服务器端 (192.168.1.x网段)")
            self.is_server = True
        elif local_ip.startswith("192.168.0."):
            print("�?当前机器: FTP客户机端 (192.168.0.x网段)")
            self.is_server = False
        else:
            print(f"⚠️  当前机器: 其他网段 ({local_ip})")
            self.is_server = None
        
        # 显示网络接口信息
        if platform.system() == "Windows":
            try:
                result = subprocess.run(['ipconfig'], capture_output=True, text=True)
                lines = result.stdout.split('\n')
                for line in lines:
                    if 'IPv4' in line or '子网掩码' in line or '默认网关' in line:
                        print(f"   {line.strip()}")
            except:
                pass
    
    def test_ping(self, target_ip, description):
        """测试ping连通�?""
        print(f"\n🌐 测试ping连通�? {description} ({target_ip})")
        
        try:
            if platform.system() == "Windows":
                cmd = ['ping', '-n', '4', target_ip]
            else:
                cmd = ['ping', '-c', '4', target_ip]
            
            result = subprocess.run(cmd, capture_output=True, text=True, timeout=15)
            
            if result.returncode == 0:
                print("�?Ping测试成功")
                # 提取延迟信息
                lines = result.stdout.split('\n')
                for line in lines:
                    if 'time=' in line or '时间=' in line or 'TTL=' in line:
                        print(f"   {line.strip()}")
                return True
            else:
                print("�?Ping测试失败")
                if result.stderr:
                    print(f"   错误: {result.stderr.strip()}")
                return False
        except subprocess.TimeoutExpired:
            print("�?Ping测试超时")
            return False
        except Exception as e:
            print(f"�?Ping测试异常: {e}")
            return False
    
    def test_port(self, host, port, description):
        """测试端口连通�?""
        print(f"\n🔌 测试端口连通�? {description} ({host}:{port})")
        
        try:
            sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            sock.settimeout(5)
            result = sock.connect_ex((host, port))
            sock.close()
            
            if result == 0:
                print("�?端口连接成功")
                return True
            else:
                print(f"�?端口连接失败 (错误代码: {result})")
                return False
        except Exception as e:
            print(f"�?端口测试异常: {e}")
            return False
    
    def check_firewall(self):
        """检查防火墙状�?""
        self.print_section("防火墙检�?)
        
        if platform.system() == "Windows":
            try:
                # 检查Windows防火墙状�?
                result = subprocess.run(['netsh', 'advfirewall', 'show', 'allprofiles', 'state'], 
                                      capture_output=True, text=True)
                print("Windows防火墙状�?")
                print(result.stdout)
                
                # 检查FTP相关规则
                result = subprocess.run(['netsh', 'advfirewall', 'firewall', 'show', 'rule', 'name=all'], 
                                      capture_output=True, text=True)
                ftp_rules = [line for line in result.stdout.split('\n') if 'ftp' in line.lower() or '21' in line]
                if ftp_rules:
                    print("FTP相关防火墙规�?")
                    for rule in ftp_rules[:5]:  # 只显示前5�?
                        print(f"   {rule.strip()}")
                
            except Exception as e:
                print(f"检查防火墙失败: {e}")
    
    def check_routing(self):
        """检查路由表"""
        self.print_section("路由表检�?)
        
        try:
            if platform.system() == "Windows":
                result = subprocess.run(['route', 'print'], capture_output=True, text=True)
                lines = result.stdout.split('\n')
                
                print("相关路由条目:")
                for line in lines:
                    if '192.168.' in line:
                        print(f"   {line.strip()}")
            else:
                result = subprocess.run(['route', '-n'], capture_output=True, text=True)
                print(result.stdout)
                
        except Exception as e:
            print(f"检查路由表失败: {e}")
    
    def diagnose_cross_network(self):
        """诊断跨网段连接问�?""
        self.print_header("跨网段FTP连接诊断")
        
        print(f"服务器IP: {self.server_ip} (192.168.1.x网段)")
        print(f"客户机IP: {self.client_ip} (192.168.0.x网段)")
        print("问题类型: 跨网段连�?)
        
        # 1. 检查网络配�?
        self.check_network_config()
        
        # 2. 检查路由表
        self.check_routing()
        
        # 3. 检查防火墙
        self.check_firewall()
        
        # 4. 测试连通�?
        self.print_section("连通性测�?)
        
        if hasattr(self, 'is_server') and self.is_server:
            # 服务器端测试
            ping_ok = self.test_ping(self.client_ip, "到客户机")
            port_ok = self.test_port(self.client_ip, 22, "客户机SSH端口")  # 测试客户机是否在�?
        elif hasattr(self, 'is_server') and self.is_server == False:
            # 客户机端测试
            ping_ok = self.test_ping(self.server_ip, "到服务器")
            ftp_ok = self.test_port(self.server_ip, self.ftp_port, "FTP服务端口")
            http_ok = self.test_port(self.server_ip, self.http_port, "HTTP管理端口")
        else:
            # 第三方机器测�?
            ping_server = self.test_ping(self.server_ip, "到服务器")
            ping_client = self.test_ping(self.client_ip, "到客户机")
        
        # 5. 生成诊断报告
        self.generate_report()
    
    def generate_report(self):
        """生成诊断报告和解决方�?""
        self.print_header("诊断报告和解决方�?)
        
        print("🔍 跨网段连接问题分�?")
        print("1. 网络拓扑: 192.168.1.x �?192.168.0.x (不同子网)")
        print("2. 路由需�? 需要路由器支持跨网段通信")
        print("3. 防火墙影�? 可能阻止跨网段流�?)
        
        print("\n🔧 解决方案 (按优先级排序):")
        
        print("\n【方�?: 路由器配�?(推荐)�?)
        print("- 登录路由器管理界�?(通常 192.168.1.1 �?192.168.0.1)")
        print("- 禁用 'AP隔离' �?'客户端隔�? 功能")
        print("- 检查VLAN设置，确保允许跨网段通信")
        print("- 确认路由表包含两个网段的路由")
        
        print("\n【方�?: 网络统一 (简�?�?)
        print("- 将客户机连接�?92.168.1.x网段 (与服务器同网�?")
        print("- 或将服务器连接到192.168.0.x网段 (与客户机同网�?")
        print("- 使用有线连接替代无线连接测试")
        
        print("\n【方�?: 防火墙配置�?)
        print("- 临时关闭Windows防火墙测�? netsh advfirewall set allprofiles state off")
        print("- 添加FTP端口规则: netsh advfirewall firewall add rule name='FTP' dir=in action=allow protocol=TCP localport=21")
        print("- 配置路由器防火墙允许FTP流量")
        
        print("\n【方�?: 高级网络配置�?)
        print("- 配置静态路�? route add 192.168.0.0 mask 255.255.255.0 <gateway>")
        print("- 使用端口转发或NAT配置")
        print("- 配置双网卡或网桥模式")
        
        print("\n🚀 快速测试步�?")
        print("1. 在客户机运行: ping 192.168.1.14")
        print("2. 在客户机运行: telnet 192.168.1.14 21")
        print("3. 在服务器运行: ping 192.168.0.129")
        print("4. 检查路由器AP隔离设置")
        
        print("\n📞 如果问题仍然存在:")
        print("- 联系网络管理员检查路由器配置")
        print("- 考虑使用VPN或隧道技�?)
        print("- 检查ISP是否限制了局域网通信")

def main():
    print("🌐 跨网段FTP连接诊断工具")
    print("专门用于诊断 192.168.1.14 �?192.168.0.129 连接问题")
    
    diagnostics = NetworkDiagnostics()
    diagnostics.diagnose_cross_network()
    
    print("\n" + "="*60)
    print("诊断完成！请根据上述建议解决连接问题�?)
    print("="*60)
    
    input("\n按回车键退�?..")

if __name__ == "__main__":
    main()
