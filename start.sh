#!/bin/bash

# FTP局域网文件传输管理系统 - 一键启动脚本

echo ""
echo "========================================"
echo "  FTP局域网文件传输管理系统"
echo "  一键启动程序"
echo "========================================"
echo ""

# 检查Python是否安装
if ! command -v python3 &> /dev/null; then
    echo "[错误] 未检测到Python3，请先安装Python 3.6+"
    exit 1
fi

# 检查是否在正确目录
if [ ! -f "package.json" ]; then
    echo "[错误] 请在项目根目录运行此脚本"
    exit 1
fi

# 启动Python启动器
echo "[信息] 正在启动系统启动器..."
python3 launcher.py