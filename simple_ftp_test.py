import ftplib 
import sys 
 
def test_ftp_connection(host, port=21): 
    try: 
        print(f"尝试连接到 {host}:{port}...") 
        ftp = ftplib.FTP() 
        ftp.connect(host, port, timeout=10) 
        print("FTP连接成功!") 
        print("服务器欢迎信息:", ftp.getwelcome()) 
        ftp.quit() 
        return True 
    except Exception as e: 
        print(f"FTP连接失败: {e}") 
        return False 
 
if __name__ == "__main__": 
    server_ip = "192.168.44.99" 
    print("=== FTP连接测试 ===") 
    test_ftp_connection(server_ip) 
