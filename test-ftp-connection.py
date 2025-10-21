#!/usr/bin/env python3
"""
FTP连接测试脚本
用于测试网格管理系统的客户机检测功能
"""

import ftplib
import time
import threading
import random
import sys

def create_ftp_connection(host='localhost', port=21, username='admin', password='admin123'):
    """创建FTP连接"""
    try:
        ftp = ftplib.FTP()
        ftp.connect(host, port)
        ftp.login(username, password)
        print(f"FTP连接成功: {host}:{port}")
        return ftp
    except Exception as e:
        print(f"FTP连接失败: {e}")
        return None

def simulate_ftp_activity(ftp, client_id):
    """模拟FTP活动"""
    try:
        # 列出目录
        files = ftp.nlst()
        print(f"客户机 {client_id}: 列出文件 - {len(files)} 个文件")
        
        # 模拟一些延迟
        time.sleep(random.uniform(1, 3))
        
        # 获取当前目录
        current_dir = ftp.pwd()
        print(f"客户机 {client_id}: 当前目录 - {current_dir}")
        
        # 模拟传输活动
        time.sleep(random.uniform(2, 5))
        
    except Exception as e:
        print(f"客户机 {client_id} 活动失败: {e}")

def ftp_client_thread(client_id, duration=30):
    """FTP客户端线程"""
    print(f"启动客户机 {client_id}")
    
    ftp = create_ftp_connection()
    if not ftp:
        return
    
    start_time = time.time()
    try:
        while time.time() - start_time < duration:
            simulate_ftp_activity(ftp, client_id)
            time.sleep(random.uniform(3, 8))
    except KeyboardInterrupt:
        print(f"客户机 {client_id} 被中断")
    finally:
        try:
            ftp.quit()
            print(f"客户机 {client_id} 断开连接")
        except:
            pass

def main():
    """主函数"""
    print("FTP客户端连接测试")
    print("这将创建多个FTP连接来测试网格管理系统")
    
    # 检查FTP服务器是否可用
    test_ftp = create_ftp_connection()
    if not test_ftp:
        print("无法连接到FTP服务器，请确保服务器正在运行")
        return
    test_ftp.quit()
    
    # 创建多个客户端线程
    client_count = 3
    duration = 60  # 运行60秒
    
    print(f"创建 {client_count} 个FTP客户端，运行 {duration} 秒")
    
    threads = []
    for i in range(client_count):
        client_id = f"test-client-{i+1}"
        thread = threading.Thread(target=ftp_client_thread, args=(client_id, duration))
        threads.append(thread)
        thread.start()
        time.sleep(1)  # 错开连接时间
    
    try:
        # 等待所有线程完成
        for thread in threads:
            thread.join()
    except KeyboardInterrupt:
        print("\n测试被中断")
    
    print("FTP客户端测试完成")

if __name__ == "__main__":
    main()