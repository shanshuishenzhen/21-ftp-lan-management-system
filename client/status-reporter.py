#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
客户机状态报告工具
定期向服务器报告客户机状态，用于网格界面显示
"""

import time
import json
import socket
import requests
import threading
import psutil
import os
from datetime import datetime

class StatusReporter:
    def __init__(self, server_ip, client_name=None):
        self.server_ip = server_ip
        self.client_name = client_name or f"client_{self.get_local_ip().replace('.', '_')}"
        self.local_ip = self.get_local_ip()
        self.running = False
        self.report_interval = 5  # 5秒报告一次
        
    def get_local_ip(self):
        """获取本机IP地址"""
        try:
            s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            s.connect(("8.8.8.8", 80))
            ip = s.getsockname()[0]
            s.close()
            return ip
        except:
            return "127.0.0.1"
    
    def get_system_info(self):
        """获取系统信息"""
        try:
            # CPU使用率
            cpu_percent = psutil.cpu_percent(interval=1)
            
            # 内存信息
            memory = psutil.virtual_memory()
            memory_percent = memory.percent
            memory_used = memory.used // (1024 * 1024)  # MB
            
            # 磁盘信息
            disk = psutil.disk_usage('/')
            disk_percent = (disk.used / disk.total) * 100
            
            # 网络信息
            network = psutil.net_io_counters()
            
            return {
                'cpu_percent': cpu_percent,
                'memory_percent': memory_percent,
                'memory_used_mb': memory_used,
                'disk_percent': disk_percent,
                'network_bytes_sent': network.bytes_sent,
                'network_bytes_recv': network.bytes_recv,
                'timestamp': datetime.now().isoformat()
            }
        except:
            return {
                'cpu_percent': 0,
                'memory_percent': 0,
                'memory_used_mb': 0,
                'disk_percent': 0,
                'network_bytes_sent': 0,
                'network_bytes_recv': 0,
                'timestamp': datetime.now().isoformat()
            }
    
    def report_status(self):
        """报告状态到服务器"""
        try:
            system_info = self.get_system_info()
            
            status_data = {
                'client_name': self.client_name,
                'ip_address': self.local_ip,
                'status': 'online',
                'system_info': system_info,
                'last_seen': datetime.now().isoformat()
            }
            
            # 发送到Web服务器
            response = requests.post(
                f'http://{self.server_ip}:3000/api/v1/clients/status',
                json=status_data,
                timeout=3
            )
            
            if response.status_code == 200:
                print(f"✅ 状态报告成功 - CPU: {system_info['cpu_percent']:.1f}% | 内存: {system_info['memory_percent']:.1f}%")
            else:
                print(f"⚠️ 状态报告失败: HTTP {response.status_code}")
                
        except requests.exceptions.RequestException as e:
            print(f"❌ 网络错误: {e}")
        except Exception as e:
            print(f"❌ 报告错误: {e}")
    
    def start_reporting(self):
        """开始状态报告"""
        self.running = True
        print(f"🚀 开始向服务器 {self.server_ip} 报告状态...")
        print(f"📍 客户机名称: {self.client_name}")
        print(f"🌐 本机IP: {self.local_ip}")
        print(f"⏱️ 报告间隔: {self.report_interval}秒")
        print("按 Ctrl+C 停止报告")
        print("-" * 50)
        
        try:
            while self.running:
                self.report_status()
                time.sleep(self.report_interval)
        except KeyboardInterrupt:
            print("\n👋 用户中断，停止状态报告")
        except Exception as e:
            print(f"\n❌ 报告线程错误: {e}")
        finally:
            self.running = False
    
    def stop_reporting(self):
        """停止状态报告"""
        self.running = False

def main():
    print("=" * 60)
    print("           客户机状态报告工具")
    print("=" * 60)
    print()
    
    # 获取服务器IP
    server_ip = input("请输入服务器IP地址: ").strip()
    if not server_ip:
        print("❌ 服务器地址不能为空")
        return
    
    # 获取客户机名称（可选）
    client_name = input("请输入客户机名称 (回车使用默认): ").strip()
    
    # 创建状态报告器
    reporter = StatusReporter(server_ip, client_name)
    
    # 开始报告
    reporter.start_reporting()

if __name__ == "__main__":
    main()