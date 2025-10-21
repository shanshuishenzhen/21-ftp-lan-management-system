#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
本机FTP连接测试
"""

import ftplib
import socket
import time

def test_ftp_connection():
    print("🔧 本机FTP连接测试")
    print("="*50)
    
    # 测试参数
    host = "localhost"
    port = 21
    username = "admin"
    password = "admin123"
    
    print(f"测试目标: {host}:{port}")
    print(f"用户凭证: {username} / {'*' * len(password)}")
    print()
    
    try:
        print("1. 测试端口连通性...")
        sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        sock.settimeout(5)
        result = sock.connect_ex((host, port))
        sock.close()
        
        if result == 0:
            print("✅ 端口21连接成功")
        else:
            print(f"❌ 端口21连接失败 (错误代码: {result})")
            return False
        
        print("\n2. 测试FTP协议连接...")
        ftp = ftplib.FTP()
        ftp.connect(host, port, timeout=10)
        print("✅ FTP协议连接成功")
        
        # 获取欢迎信息
        welcome = ftp.getwelcome()
        print(f"   服务器欢迎信息: {welcome}")
        
        print("\n3. 测试用户认证...")
        ftp.login(username, password)
        print("✅ 用户认证成功")
        
        print("\n4. 测试基本FTP命令...")
        
        # 测试PWD命令
        try:
            pwd = ftp.pwd()
            print(f"✅ PWD命令成功: {pwd}")
        except Exception as e:
            print(f"⚠️ PWD命令失败: {e}")
        
        # 测试LIST命令
        try:
            files = []
            ftp.retrlines('LIST', files.append)
            print(f"✅ LIST命令成功: 找到{len(files)}个项目")
            if files:
                print("   目录内容:")
                for i, file in enumerate(files[:3]):  # 只显示前3个
                    print(f"     {i+1}. {file}")
        except Exception as e:
            print(f"⚠️ LIST命令失败: {e}")
        
        # 测试NLST命令
        try:
            filenames = ftp.nlst()
            print(f"✅ NLST命令成功: {len(filenames)}个文件名")
        except Exception as e:
            print(f"⚠️ NLST命令失败: {e}")
        
        # 测试SYST命令
        try:
            system_info = ftp.sendcmd('SYST')
            print(f"✅ SYST命令成功: {system_info}")
        except Exception as e:
            print(f"⚠️ SYST命令失败: {e}")
        
        ftp.quit()
        print("\n🎉 所有测试通过！FTP服务器工作正常。")
        return True
        
    except ftplib.error_perm as e:
        print(f"❌ FTP权限错误: {e}")
        return False
    except ftplib.error_temp as e:
        print(f"❌ FTP临时错误: {e}")
        return False
    except Exception as e:
        print(f"❌ FTP连接异常: {e}")
        return False

def test_external_connection():
    print("\n🌐 外部连接测试指南")
    print("="*50)
    
    # 获取本机IP
    try:
        import socket
        hostname = socket.gethostname()
        local_ip = socket.gethostbyname(hostname)
        print(f"本机IP地址: {local_ip}")
        
        print(f"\n📋 客户机测试命令:")
        print(f"1. 测试网络连通性:")
        print(f"   ping {local_ip}")
        print(f"\n2. 测试FTP端口:")
        print(f"   telnet {local_ip} 21")
        print(f"\n3. 测试FTP连接:")
        print(f"   ftp {local_ip}")
        print(f"   用户名: admin")
        print(f"   密码: admin123")
        
        print(f"\n🔧 如果客户机连接失败:")
        print("1. 检查客户机防火墙设置")
        print("2. 检查杀毒软件网络保护")
        print("3. 确认客户机和服务器在同一网段")
        print("4. 尝试临时关闭服务器防火墙测试")
        
    except Exception as e:
        print(f"获取网络信息失败: {e}")

if __name__ == "__main__":
    success = test_ftp_connection()
    
    if success:
        test_external_connection()
    else:
        print("\n❌ 本机FTP测试失败，需要先解决服务器问题")
    
    print("\n" + "="*50)
    input("按回车键退出...")