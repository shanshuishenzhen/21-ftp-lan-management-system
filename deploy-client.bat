@echo off
title 客户机部署工具
color 0B

echo ========================================
echo      FTP教室客户机部署工具
echo ========================================
echo.

:: 创建客户机目录
if not exist "client-package" mkdir client-package

:: 复制客户机文件
echo 正在准备客户机文件...

:: 复制简单连接脚本
copy "client-simple.bat" "client-package\" >nul

:: 创建客户机说明文件
echo 创建客户机使用说明...
(
echo ========================================
echo      FTP教室客户机使用说明
echo ========================================
echo.
echo 📋 使用步骤:
echo 1. 双击运行 client-simple.bat
echo 2. 输入教师机IP地址
echo 3. 输入用户名和密码
echo 4. 选择需要的操作
echo.
echo 👤 默认账户:
echo   用户名: student01, student02, ..., student25
echo   密码: student123
echo.
echo 🔧 网络要求:
echo   - 与教师机在同一局域网
echo   - 能够访问教师机IP地址
echo   - FTP端口21可访问
echo.
echo 📁 文件操作:
echo   - 上传作业到个人目录
echo   - 下载教师分发的资料
echo   - 管理个人文件
echo.
echo ❓ 常见问题:
echo   Q: 连接失败怎么办？
echo   A: 检查网络连接和IP地址是否正确
echo.
echo   Q: 忘记密码怎么办？
echo   A: 联系老师重置密码
echo.
echo   Q: 上传失败怎么办？
echo   A: 检查文件路径和磁盘空间
echo.
echo 📞 技术支持:
echo   如有问题请联系老师或技术管理员
echo ========================================
) > "client-package\使用说明.txt"

:: 创建快速连接脚本
echo 创建快速连接脚本...
(
echo @echo off
echo title 快速FTP连接
echo color 0A
echo.
echo 请输入连接信息:
echo.
echo set /p server_ip="教师机IP地址: "
echo set /p username="用户名: "
echo.
echo echo 正在连接到 %%server_ip%%...
echo ftp %%server_ip%%
echo.
echo pause
) > "client-package\快速连接.bat"

:: 创建自动配置脚本
echo 创建自动配置脚本...
(
echo @echo off
echo title 客户机自动配置
echo.
echo echo 正在配置客户机环境...
echo.
echo :: 创建本地工作目录
echo if not exist "我的作业" mkdir "我的作业"
echo if not exist "下载文件" mkdir "下载文件"
echo if not exist "上传文件" mkdir "上传文件"
echo.
echo :: 获取本机信息
echo for /f "tokens=2 delims=:" %%%%a in ^('ipconfig ^^^| findstr /c:"IPv4"'^) do ^(
echo     set "local_ip=%%%%a"
echo     goto :found_ip
echo ^)
echo :found_ip
echo set local_ip=%%local_ip: =%%
echo.
echo echo 客户机配置完成！
echo echo 本机IP: %%local_ip%%
echo echo 工作目录已创建
echo.
echo pause
) > "client-package\自动配置.bat"

echo.
echo ✅ 客户机部署包创建完成！
echo.
echo 📦 部署包内容:
echo   - client-simple.bat     (主连接工具)
echo   - 快速连接.bat          (快速连接)
echo   - 自动配置.bat          (环境配置)
echo   - 使用说明.txt          (详细说明)
echo.
echo 📋 部署步骤:
echo 1. 将 client-package 文件夹复制到学生机
echo 2. 在学生机上运行"自动配置.bat"
echo 3. 使用"client-simple.bat"连接FTP服务器
echo.
echo 💡 提示:
echo   - 可以通过U盘、网络共享等方式分发
echo   - 建议在每台学生机桌面创建快捷方式
echo   - 首次使用前请运行自动配置脚本
echo.

explorer client-package

echo 按任意键退出...
pause >nul