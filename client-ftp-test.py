#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
客户机FTP连接测试脚本
用于测试从客户机(192.168.44.63)连接到服务器(192.168.44.99)
"""

import ftplib
import socket
import time
import sys

def test_network_connectivity(host):
    """测试网络连通性"""
    print(f"🌐 测试网络连通性到 {host}...")
    try:
        # 创建socket测试连接
        sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        sock.settimeout(5)
        result = sock.connect_ex((host, 21))
        sock.close()
        
        if result == 0:
            print(f"✅ 网络连接正常，端口21可达")
            return True
        else:
            print(f"❌ 网络连接失败，端口21不可达 (错误代码: {result})")
            return False
    except Exception as e:
        print(f"❌ 网络测试异常: {e}")
        return False

def test_ftp_connection(host, port=21, timeout=10):
    """测试FTP连接"""
    print(f"📡 测试FTP连接到 {host}:{port}...")
    try:
        ftp = ftplib.FTP()
        ftp.connect(host, port, timeout)
        welcome_msg = ftp.getwelcome()
        print(f"✅ FTP连接成功!")
        print(f"📝 服务器欢迎信息: {welcome_msg}")
        
        # 尝试匿名登录
        try:
            ftp.login('anonymous', 'test@example.com')
            print(f"✅ 匿名登录成功")
            
            # 获取当前目录
            current_dir = ftp.pwd()
            print(f"📁 当前目录: {current_dir}")
            
            # 列出目录内容
            try:
                file_list = ftp.nlst()
                print(f"📋 目录内容: {file_list[:5]}...")  # 只显示前5个
            except Exception as e:
                print(f"⚠️ 无法列出目录内容: {e}")
                
        except Exception as e:
            print(f"⚠️ 匿名登录失败: {e}")
        
        ftp.quit()
        return True
        
    except socket.timeout:
        print(f"❌ FTP连接超时 (超过{timeout}秒)")
        return False
    except ConnectionRefusedError:
        print(f"❌ FTP连接被拒绝 - 服务器可能没有运行FTP服务")
        return False
    except Exception as e:
        print(f"❌ FTP连接失败: {e}")
        return False

def test_http_connection(host, port=8080):
    """测试HTTP连接"""
    print(f"🌐 测试HTTP连接到 {host}:{port}...")
    try:
        import urllib.request
        import urllib.error
        
        url = f"http://{host}:{port}/health"
        req = urllib.request.Request(url)
        
        with urllib.request.urlopen(req, timeout=10) as response:
            data = response.read().decode('utf-8')
            print(f"✅ HTTP连接成功!")
            print(f"📝 健康检查响应: {data[:100]}...")
            return True
            
    except urllib.error.URLError as e:
        print(f"❌ HTTP连接失败: {e}")
        return False
    except Exception as e:
        print(f"❌ HTTP测试异常: {e}")
        return False

def main():
    print("=" * 50)
    print("🔧 FTP客户机连接测试工具")
    print("=" * 50)
    
    server_ip = "192.168.44.99"
    client_ip = "192.168.44.63"
    
    print(f"🖥️  服务器IP: {server_ip}")
    print(f"💻 客户机IP: {client_ip}")
    print()
    
    # 获取本机IP
    try:
        hostname = socket.gethostname()
        local_ip = socket.gethostbyname(hostname)
        print(f"🏠 本机IP: {local_ip}")
        print(f"🏠 本机主机名: {hostname}")
        
        if local_ip == client_ip:
            print("✅ 确认：这是客户机")
        elif local_ip == server_ip:
            print("✅ 确认：这是服务器")
        else:
            print("⚠️  注意：IP地址不匹配预期")
        print()
    except Exception as e:
        print(f"⚠️ 无法获取本机IP: {e}")
        print()
    
    # 测试序列
    tests_passed = 0
    total_tests = 3
    
    # 1. 网络连通性测试
    if test_network_connectivity(server_ip):
        tests_passed += 1
    print()
    
    # 2. FTP连接测试
    if test_ftp_connection(server_ip):
        tests_passed += 1
    print()
    
    # 3. HTTP连接测试
    if test_http_connection(server_ip):
        tests_passed += 1
    print()
    
    # 结果总结
    print("=" * 50)
    print("📊 测试结果总结")
    print("=" * 50)
    print(f"✅ 通过测试: {tests_passed}/{total_tests}")
    
    if tests_passed == total_tests:
        print("🎉 所有测试通过！客户机可以正常连接服务器")
    elif tests_passed >= 1:
        print("⚠️  部分测试通过，可能存在配置问题")
    else:
        print("❌ 所有测试失败，请检查网络和服务器配置")
    
    print()
    print("🔧 故障排除建议:")
    if tests_passed == 0:
        print("- 检查服务器是否正在运行")
        print("- 检查防火墙设置")
        print("- 确认IP地址配置正确")
    elif tests_passed < total_tests:
        print("- 检查FTP服务配置")
        print("- 检查端口是否被占用")
        print("- 查看服务器日志")
    
    print()
    print("📞 如需帮助，请提供以上测试结果")

if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n\n⏹️  测试被用户中断")
    except Exception as e:
        print(f"\n\n💥 程序异常: {e}")
    
    input("\n按回车键退出...")