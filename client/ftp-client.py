#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
FTP客户机连接工具
用于学生机连接到教师机的FTP服务器
"""

import ftplib
import os
import sys
import time
import json
import socket
import threading
import requests
from pathlib import Path

class FTPClient:
    def __init__(self):
        self.ftp = None
        self.server_ip = None
        self.username = None
        self.password = None
        self.connected = False
        self.local_ip = self.get_local_ip()
        
    def get_local_ip(self):
        """获取本机IP地址"""
        try:
            # 连接到一个远程地址来获取本机IP
            s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            s.connect(("8.8.8.8", 80))
            ip = s.getsockname()[0]
            s.close()
            return ip
        except:
            return "127.0.0.1"
    
    def connect(self, server_ip, username, password):
        """连接到FTP服务器"""
        try:
            self.server_ip = server_ip
            self.username = username
            self.password = password
            
            print(f"正在连接到FTP服务器 {server_ip}...")
            
            # 创建FTP连接
            self.ftp = ftplib.FTP()
            self.ftp.connect(server_ip, 21, timeout=10)
            
            # 登录
            self.ftp.login(username, password)
            
            self.connected = True
            print(f"✅ 连接成功！欢迎 {username}")
            print(f"📁 当前目录: {self.ftp.pwd()}")
            
            # 报告在线状态
            self.report_online_status()
            
            return True
            
        except ftplib.error_perm as e:
            print(f"❌ 登录失败: {e}")
            return False
        except Exception as e:
            print(f"❌ 连接失败: {e}")
            return False
    
    def report_online_status(self):
        """向服务器报告在线状态"""
        try:
            # 向Web服务器报告状态
            status_data = {
                'client_ip': self.local_ip,
                'username': self.username,
                'status': 'online',
                'timestamp': time.time()
            }
            
            # 尝试发送状态到Web服务器
            requests.post(
                f'http://{self.server_ip}:3000/api/v1/clients/status',
                json=status_data,
                timeout=5
            )
        except:
            # 如果Web服务器不可用，忽略错误
            pass
    
    def list_files(self, path='.'):
        """列出文件"""
        if not self.connected:
            print("❌ 未连接到服务器")
            return
        
        try:
            print(f"\n📁 目录内容 ({path}):")
            print("-" * 50)
            files = []
            self.ftp.retrlines(f'LIST {path}', files.append)
            
            for file_info in files:
                print(file_info)
            print("-" * 50)
            
        except Exception as e:
            print(f"❌ 列出文件失败: {e}")
    
    def upload_file(self, local_path, remote_path=None):
        """上传文件"""
        if not self.connected:
            print("❌ 未连接到服务器")
            return False
        
        if not os.path.exists(local_path):
            print(f"❌ 本地文件不存在: {local_path}")
            return False
        
        try:
            if remote_path is None:
                remote_path = os.path.basename(local_path)
            
            file_size = os.path.getsize(local_path)
            print(f"📤 正在上传: {local_path} -> {remote_path} ({file_size} 字节)")
            
            with open(local_path, 'rb') as f:
                self.ftp.storbinary(f'STOR {remote_path}', f)
            
            print(f"✅ 上传成功: {remote_path}")
            return True
            
        except Exception as e:
            print(f"❌ 上传失败: {e}")
            return False
    
    def download_file(self, remote_path, local_path=None):
        """下载文件"""
        if not self.connected:
            print("❌ 未连接到服务器")
            return False
        
        try:
            if local_path is None:
                local_path = os.path.basename(remote_path)
            
            print(f"📥 正在下载: {remote_path} -> {local_path}")
            
            with open(local_path, 'wb') as f:
                self.ftp.retrbinary(f'RETR {remote_path}', f.write)
            
            file_size = os.path.getsize(local_path)
            print(f"✅ 下载成功: {local_path} ({file_size} 字节)")
            return True
            
        except Exception as e:
            print(f"❌ 下载失败: {e}")
            return False
    
    def change_directory(self, path):
        """切换目录"""
        if not self.connected:
            print("❌ 未连接到服务器")
            return False
        
        try:
            self.ftp.cwd(path)
            current_dir = self.ftp.pwd()
            print(f"📁 已切换到目录: {current_dir}")
            return True
        except Exception as e:
            print(f"❌ 切换目录失败: {e}")
            return False
    
    def create_directory(self, path):
        """创建目录"""
        if not self.connected:
            print("❌ 未连接到服务器")
            return False
        
        try:
            self.ftp.mkd(path)
            print(f"✅ 目录创建成功: {path}")
            return True
        except Exception as e:
            print(f"❌ 创建目录失败: {e}")
            return False
    
    def delete_file(self, path):
        """删除文件"""
        if not self.connected:
            print("❌ 未连接到服务器")
            return False
        
        try:
            self.ftp.delete(path)
            print(f"✅ 文件删除成功: {path}")
            return True
        except Exception as e:
            print(f"❌ 删除文件失败: {e}")
            return False
    
    def disconnect(self):
        """断开连接"""
        if self.ftp and self.connected:
            try:
                self.ftp.quit()
                print("👋 已断开FTP连接")
            except:
                pass
            finally:
                self.connected = False
                self.ftp = None

def main():
    print("=" * 60)
    print("           FTP客户机连接工具")
    print("=" * 60)
    print()
    
    client = FTPClient()
    
    # 获取连接信息
    server_ip = input("请输入FTP服务器IP地址: ").strip()
    if not server_ip:
        print("❌ 服务器地址不能为空")
        return
    
    username = input("请输入用户名: ").strip()
    if not username:
        print("❌ 用户名不能为空")
        return
    
    password = input("请输入密码: ").strip()
    if not password:
        print("❌ 密码不能为空")
        return
    
    # 尝试连接
    if not client.connect(server_ip, username, password):
        return
    
    print(f"\n本机IP: {client.local_ip}")
    print("\n可用命令:")
    print("  ls [路径]          - 列出文件")
    print("  cd <路径>          - 切换目录")
    print("  mkdir <目录名>     - 创建目录")
    print("  upload <本地文件>  - 上传文件")
    print("  download <远程文件> - 下载文件")
    print("  delete <文件名>    - 删除文件")
    print("  pwd               - 显示当前目录")
    print("  help              - 显示帮助")
    print("  quit              - 退出")
    print()
    
    # 命令循环
    try:
        while client.connected:
            try:
                command = input(f"{username}@{server_ip}> ").strip()
                
                if not command:
                    continue
                
                parts = command.split()
                cmd = parts[0].lower()
                
                if cmd == 'quit' or cmd == 'exit':
                    break
                elif cmd == 'ls':
                    path = parts[1] if len(parts) > 1 else '.'
                    client.list_files(path)
                elif cmd == 'cd':
                    if len(parts) < 2:
                        print("❌ 用法: cd <路径>")
                    else:
                        client.change_directory(parts[1])
                elif cmd == 'pwd':
                    if client.connected:
                        print(f"📁 当前目录: {client.ftp.pwd()}")
                elif cmd == 'mkdir':
                    if len(parts) < 2:
                        print("❌ 用法: mkdir <目录名>")
                    else:
                        client.create_directory(parts[1])
                elif cmd == 'upload':
                    if len(parts) < 2:
                        print("❌ 用法: upload <本地文件> [远程文件名]")
                    else:
                        remote_name = parts[2] if len(parts) > 2 else None
                        client.upload_file(parts[1], remote_name)
                elif cmd == 'download':
                    if len(parts) < 2:
                        print("❌ 用法: download <远程文件> [本地文件名]")
                    else:
                        local_name = parts[2] if len(parts) > 2 else None
                        client.download_file(parts[1], local_name)
                elif cmd == 'delete' or cmd == 'del':
                    if len(parts) < 2:
                        print("❌ 用法: delete <文件名>")
                    else:
                        client.delete_file(parts[1])
                elif cmd == 'help':
                    print("\n可用命令:")
                    print("  ls [路径]          - 列出文件")
                    print("  cd <路径>          - 切换目录")
                    print("  mkdir <目录名>     - 创建目录")
                    print("  upload <本地文件>  - 上传文件")
                    print("  download <远程文件> - 下载文件")
                    print("  delete <文件名>    - 删除文件")
                    print("  pwd               - 显示当前目录")
                    print("  help              - 显示帮助")
                    print("  quit              - 退出")
                else:
                    print(f"❌ 未知命令: {cmd}，输入 'help' 查看帮助")
                
            except KeyboardInterrupt:
                print("\n\n👋 用户中断，正在退出...")
                break
            except Exception as e:
                print(f"❌ 命令执行错误: {e}")
    
    finally:
        client.disconnect()

if __name__ == "__main__":
    main()