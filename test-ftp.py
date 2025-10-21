#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
FTP功能测试脚本
"""

import ftplib
import socket
import sys

def test_ftp_connection():
    """测试FTP连接"""
    print("🔍 测试FTP服务器连接...")
    print("=" * 50)
    
    try:
        # 创建FTP连接
        ftp = ftplib.FTP()
        
        # 连接到服务器
        print("📡 正在连接到 localhost:21...")
        response = ftp.connect('localhost', 21, timeout=10)
        print(f"✅ 连接成功: {response}")
        
        # 获取欢迎消息
        welcome = ftp.getwelcome()
        print(f"📝 欢迎消息: {welcome}")
        
        # 尝试匿名登录
        print("\n🔐 尝试匿名登录...")
        try:
            ftp.login('anonymous', 'test@example.com')
            print("✅ 匿名登录成功")
            
            # 获取当前目录
            pwd = ftp.pwd()
            print(f"📁 当前目录: {pwd}")
            
            # 列出目录内容
            print("\n📋 目录内容:")
            files = []
            ftp.retrlines('LIST', files.append)
            for file in files:
                print(f"   {file}")
            
        except ftplib.error_perm as e:
            print(f"⚠️  匿名登录失败: {e}")
            print("💡 可能需要用户名和密码")
        
        # 测试其他FTP命令
        print("\n🧪 测试FTP命令:")
        try:
            # 测试SYST命令
            syst = ftp.sendcmd('SYST')
            print(f"   SYST: {syst}")
        except Exception as e:
            print(f"   SYST: 失败 - {e}")
        
        try:
            # 测试FEAT命令
            feat = ftp.sendcmd('FEAT')
            print(f"   FEAT: {feat}")
        except Exception as e:
            print(f"   FEAT: 失败 - {e}")
        
        # 关闭连接
        ftp.quit()
        print("\n✅ FTP测试完成")
        
        return True
        
    except socket.timeout:
        print("❌ 连接超时 - FTP服务器可能未启动")
        return False
    except ConnectionRefusedError:
        print("❌ 连接被拒绝 - FTP服务器可能未在端口21上监听")
        return False
    except Exception as e:
        print(f"❌ FTP测试失败: {str(e)}")
        return False

def test_ftp_with_credentials():
    """使用凭据测试FTP"""
    print("\n🔐 测试用户认证...")
    
    username = input("请输入用户名 (默认: admin): ").strip() or "admin"
    password = input("请输入密码 (默认: admin123): ").strip() or "admin123"
    
    try:
        ftp = ftplib.FTP()
        ftp.connect('localhost', 21, timeout=10)
        
        print(f"🔑 尝试登录: {username}")
        ftp.login(username, password)
        print("✅ 用户登录成功!")
        
        # 获取当前目录
        pwd = ftp.pwd()
        print(f"📁 当前目录: {pwd}")
        
        # 列出目录内容
        print("\n📋 目录内容:")
        files = []
        ftp.retrlines('LIST', files.append)
        for file in files:
            print(f"   {file}")
        
        ftp.quit()
        return True
        
    except ftplib.error_perm as e:
        print(f"❌ 登录失败: {e}")
        return False
    except Exception as e:
        print(f"❌ 测试失败: {str(e)}")
        return False

def main():
    """主函数"""
    print("🚀 FTP服务器功能测试")
    print("=" * 50)
    
    # 基础连接测试
    if not test_ftp_connection():
        print("\n❌ 基础FTP连接测试失败")
        return False
    
    # 询问是否测试用户认证
    try:
        response = input("\n是否测试用户认证? (y/n): ").lower().strip()
        if response in ['y', 'yes', '是']:
            test_ftp_with_credentials()
    except KeyboardInterrupt:
        print("\n👋 测试被中断")
    
    print("\n🎉 FTP功能测试完成!")
    print("\n📋 测试结果总结:")
    print("   ✅ FTP服务器正在运行")
    print("   ✅ 端口21正常监听")
    print("   ✅ 基础FTP协议支持")
    print("   📡 可以使用任何FTP客户端连接")
    
    return True

if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n👋 程序被中断")
    except Exception as e:
        print(f"\n❌ 程序出错: {str(e)}")
        sys.exit(1)