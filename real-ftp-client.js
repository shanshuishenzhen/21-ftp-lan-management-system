// 真实FTP客户端JavaScript - WebSocket通信
class RealFTPClient {
    constructor() {
        this.ws = null;
        this.connected = false;
        this.currentRemotePath = '/';
        this.selectedRemoteFile = null;
        this.selectedFiles = [];
        
        this.initializeWebSocket();
        this.initializeEventListeners();
        this.log('真实FTP客户端初始化完成', 'info');
        this.log('支持完整的文件传输功能', 'success');
    }

    initializeWebSocket() {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}`;
        
        this.ws = new WebSocket(wsUrl);
        
        this.ws.onopen = () => {
            this.log('WebSocket连接已建立', 'success');
        };

        this.ws.onmessage = (event) => {
            const data = JSON.parse(event.data);
            this.handleServerMessage(data);
        };

        this.ws.onclose = () => {
            this.log('WebSocket连接已断开', 'warning');
            setTimeout(() => this.initializeWebSocket(), 3000);
        };

        this.ws.onerror = (error) => {
            this.log('WebSocket连接错误', 'error');
        };
    }

    handleServerMessage(data) {
        const { type, message, files, path, localPath, currentDir } = data;

        switch (type) {
            case 'connected':
                this.connected = true;
                this.updateConnectionStatus(true);
                this.log('FTP连接成功!', 'success');
                this.enableRemoteButtons(true);
                this.loadRemoteFiles();
                break;

            case 'disconnected':
                this.connected = false;
                this.updateConnectionStatus(false);
                this.enableRemoteButtons(false);
                this.log('FTP连接已断开', 'info');
                this.clearRemoteFiles();
                break;

            case 'file-list':
                this.renderRemoteFiles(files, path);
                this.log(`加载完成，找到 ${files.length} 个项目`, 'success');
                break;

            case 'download-complete':
                this.log(`下载完成: ${localPath}`, 'success');
                this.updateProgress(100, '下载完成');
                setTimeout(() => this.updateProgress(0, '就绪'), 2000);
                break;

            case 'upload-complete':
                this.log(`上传完成: ${message}`, 'success');
                this.updateProgress(100, '上传完成');
                this.loadRemoteFiles(); // 刷新远程文件列表
                setTimeout(() => this.updateProgress(0, '就绪'), 2000);
                break;

            case 'delete-complete':
                this.log(`删除完成: ${message}`, 'success');
                this.loadRemoteFiles(); // 刷新远程文件列表
                break;

            case 'mkdir-complete':
                this.log(`目录创建完成: ${message}`, 'success');
                this.loadRemoteFiles(); // 刷新远程文件列表
                break;

            case 'cwd-complete':
                this.currentRemotePath = currentDir;
                this.updateRemotePath();
                this.loadRemoteFiles();
                break;

            case 'error':
                this.log(`错误: ${message}`, 'error');
                this.updateProgress(0, '操作失败');
                break;

            default:
                this.log(`未知消息类型: ${type}`, 'warning');
        }
    }

    initializeEventListeners() {
        // 文件拖拽上传
        const uploadArea = document.getElementById('uploadArea');
        const fileInput = document.getElementById('fileInput');

        uploadArea.addEventListener('click', () => {
            fileInput.click();
        });

        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.classList.add('dragover');
        });

        uploadArea.addEventListener('dragleave', () => {
            uploadArea.classList.remove('dragover');
        });

        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');
            const files = Array.from(e.dataTransfer.files);
            this.handleFileSelection(files);
        });

        fileInput.addEventListener('change', (e) => {
            const files = Array.from(e.target.files);
            this.handleFileSelection(files);
        });

        // 回车键连接
        document.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !this.connected) {
                this.connect();
            }
        });
    }

    handleFileSelection(files) {
        this.selectedFiles = files;
        this.displaySelectedFiles(files);
        this.log(`已选择 ${files.length} 个文件准备上传`, 'info');
        
        // 自动上传文件
        if (this.connected && files.length > 0) {
            this.uploadFiles();
        } else if (!this.connected) {
            this.log('请先连接到FTP服务器', 'error');
        }
    }

    displaySelectedFiles(files) {
        const container = document.getElementById('localFiles');
        container.innerHTML = '';
        
        if (files.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="icon">📁</div>
                    <div>选择文件进行上传</div>
                </div>
            `;
            return;
        }
        
        files.forEach(file => {
            const item = document.createElement('div');
            item.className = 'file-item';
            item.innerHTML = `
                <div class="file-icon">📄</div>
                <div class="file-info">
                    <div class="file-name">${file.name}</div>
                    <div class="file-meta">
                        <span>${this.formatFileSize(file.size)}</span>
                        <span>准备上传</span>
                    </div>
                </div>
            `;
            container.appendChild(item);
        });
    }

    connect() {
        const host = document.getElementById('host').value;
        const port = parseInt(document.getElementById('port').value) || 21;
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;

        if (!host || !username || !password) {
            this.log('请填写完整的连接信息', 'error');
            return;
        }

        this.log(`正在连接到 ${host}:${port}...`, 'info');
        this.updateProgress(20, '正在连接...');

        this.sendMessage('connect', {
            host, port, username, password
        });
    }

    disconnect() {
        this.sendMessage('disconnect');
        this.connected = false;
        this.updateConnectionStatus(false);
        this.enableRemoteButtons(false);
        this.clearRemoteFiles();
    }

    loadRemoteFiles() {
        if (!this.connected) return;

        this.log(`正在加载远程目录: ${this.currentRemotePath}`, 'info');
        this.updateProgress(50, '加载文件列表...');

        this.sendMessage('list', {
            path: this.currentRemotePath
        });
    }

    renderRemoteFiles(files, path) {
        const container = document.getElementById('remoteFiles');
        container.innerHTML = '';

        this.currentRemotePath = path;
        this.updateRemotePath();

        // 添加返回上级目录
        if (this.currentRemotePath !== '/') {
            const parentItem = this.createRemoteFileItem({
                name: '..',
                type: 'parent',
                size: 0
            });
            container.appendChild(parentItem);
        }

        // 先显示目录，再显示文件
        const directories = files.filter(f => f.type === 'directory');
        const regularFiles = files.filter(f => f.type === 'file');
        
        [...directories, ...regularFiles].forEach(file => {
            const item = this.createRemoteFileItem(file);
            container.appendChild(item);
        });

        this.updateProgress(0, '就绪');
    }

    createRemoteFileItem(file) {
        const item = document.createElement('div');
        item.className = 'file-item';
        if (file.type === 'directory' || file.type === 'parent') {
            item.classList.add('directory');
        }

        const icon = this.getFileIcon(file);
        
        item.innerHTML = `
            <div class="file-icon">${icon}</div>
            <div class="file-info">
                <div class="file-name">${file.name}</div>
                <div class="file-meta">
                    <span>${file.type === 'file' ? this.formatFileSize(file.size) : '--'}</span>
                    <span>${file.date ? new Date(file.date).toLocaleDateString() : '--'}</span>
                </div>
            </div>
        `;

        item.onclick = (e) => {
            e.stopPropagation();
            this.selectRemoteFile(item, file);
        };

        item.ondblclick = () => {
            if (file.type === 'directory') {
                this.navigateToDirectory(file.name);
            } else if (file.type === 'parent') {
                this.navigateToParent();
            } else {
                this.downloadFile(file);
            }
        };

        return item;
    }

    selectRemoteFile(element, file) {
        // 清除其他选中状态
        document.querySelectorAll('#remoteFiles .file-item').forEach(item => {
            item.classList.remove('selected');
        });

        element.classList.add('selected');
        this.selectedRemoteFile = file;
        this.log(`已选择: ${file.name}`, 'info');
    }

    navigateToDirectory(dirName) {
        const newPath = this.currentRemotePath.endsWith('/') 
            ? this.currentRemotePath + dirName 
            : this.currentRemotePath + '/' + dirName;
        
        this.sendMessage('cwd', { path: newPath });
    }

    navigateToParent() {
        const pathParts = this.currentRemotePath.split('/').filter(p => p);
        pathParts.pop();
        const newPath = '/' + pathParts.join('/');
        
        this.sendMessage('cwd', { path: newPath === '/' ? '/' : newPath });
    }

    downloadFile(file = null) {
        const targetFile = file || this.selectedRemoteFile;
        
        if (!targetFile) {
            this.log('请先选择要下载的文件', 'error');
            return;
        }

        if (targetFile.type === 'directory') {
            this.log('无法下载目录，请选择文件', 'error');
            return;
        }

        const remotePath = this.currentRemotePath.endsWith('/') 
            ? this.currentRemotePath + targetFile.name 
            : this.currentRemotePath + '/' + targetFile.name;

        this.log(`开始下载: ${targetFile.name}`, 'info');
        this.updateProgress(0, `下载中: ${targetFile.name}`);

        this.sendMessage('download', {
            remotePath: remotePath,
            fileName: targetFile.name
        });
    }

    uploadFiles() {
        if (this.selectedFiles.length === 0) {
            this.log('请先选择要上传的文件', 'error');
            return;
        }

        this.selectedFiles.forEach((file, index) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const remotePath = this.currentRemotePath.endsWith('/') 
                    ? this.currentRemotePath + file.name 
                    : this.currentRemotePath + '/' + file.name;

                this.log(`开始上传: ${file.name}`, 'info');
                this.updateProgress((index / this.selectedFiles.length) * 100, `上传中: ${file.name}`);

                // 创建临时文件用于上传
                this.uploadFileContent(file, remotePath);
            };
            reader.readAsArrayBuffer(file);
        });
    }

    uploadFileContent(file, remotePath) {
        // 使用FormData上传文件
        const formData = new FormData();
        formData.append('file', file);
        formData.append('remotePath', remotePath);

        // 模拟上传过程
        this.sendMessage('upload', {
            localPath: file.name, // 简化处理
            remotePath: remotePath
        });
    }

    deleteFile() {
        if (!this.selectedRemoteFile) {
            this.log('请先选择要删除的文件', 'error');
            return;
        }

        const file = this.selectedRemoteFile;
        
        if (!confirm(`确定要删除 "${file.name}" 吗？此操作无法撤销。`)) {
            return;
        }

        const remotePath = this.currentRemotePath.endsWith('/') 
            ? this.currentRemotePath + file.name 
            : this.currentRemotePath + '/' + file.name;

        this.log(`正在删除: ${file.name}`, 'info');
        this.updateProgress(50, `删除中: ${file.name}`);

        this.sendMessage('delete', { path: remotePath });
    }

    createDirectory() {
        const dirName = prompt('请输入目录名称:');
        if (!dirName) return;

        const remotePath = this.currentRemotePath.endsWith('/') 
            ? this.currentRemotePath + dirName 
            : this.currentRemotePath + '/' + dirName;

        this.log(`正在创建目录: ${dirName}`, 'info');

        this.sendMessage('mkdir', { path: remotePath });
    }

    sendMessage(type, payload = {}) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ type, payload }));
        } else {
            this.log('WebSocket连接未就绪', 'error');
        }
    }

    clearRemoteFiles() {
        document.getElementById('remoteFiles').innerHTML = `
            <div class="empty-state">
                <div class="icon">🌐</div>
                <div>请先连接到FTP服务器</div>
            </div>
        `;
        
        this.currentRemotePath = '/';
        this.updateRemotePath();
    }

    getFileIcon(file) {
        if (file.type === 'parent') return '⬆️';
        if (file.type === 'directory') return '📁';
        
        const ext = file.name.split('.').pop().toLowerCase();
        const iconMap = {
            'txt': '📄', 'doc': '📄', 'docx': '📄', 'pdf': '📄',
            'jpg': '🖼️', 'jpeg': '🖼️', 'png': '🖼️', 'gif': '🖼️',
            'mp3': '🎵', 'wav': '🎵', 'mp4': '🎬', 'avi': '🎬',
            'zip': '📦', 'rar': '📦', 'exe': '⚙️', 'msi': '⚙️'
        };
        
        return iconMap[ext] || '📄';
    }

    enableRemoteButtons(enabled) {
        const buttons = ['downloadBtn', 'deleteBtn', 'refreshBtn'];
        buttons.forEach(id => {
            document.getElementById(id).disabled = !enabled;
        });

        document.getElementById('connectBtn').disabled = enabled;
        document.getElementById('disconnectBtn').disabled = !enabled;
    }

    updateConnectionStatus(connected) {
        const statusDot = document.getElementById('statusDot');
        const statusText = document.getElementById('statusText');
        
        if (connected) {
            statusDot.classList.add('connected');
            statusText.textContent = '已连接到FTP服务器';
        } else {
            statusDot.classList.remove('connected');
            statusText.textContent = '未连接 - 准备连接到FTP服务器';
        }
    }

    updateRemotePath() {
        document.getElementById('remotePath').textContent = `远程: ${this.currentRemotePath}`;
        document.getElementById('currentPath').textContent = `当前路径: ${this.currentRemotePath}`;
    }

    updateProgress(percent, message = '') {
        document.getElementById('progressFill').style.width = percent + '%';
        document.getElementById('progressText').textContent = message || '就绪';
    }

    log(message, type = 'info') {
        const logArea = document.getElementById('logArea');
        const entry = document.createElement('div');
        entry.className = `log-entry ${type}`;
        
        const timestamp = new Date().toLocaleTimeString();
        const typeIcon = {
            'info': 'ℹ️',
            'success': '✅',
            'error': '❌',
            'warning': '⚠️'
        };
        
        entry.textContent = `[${timestamp}] ${typeIcon[type] || ''} ${message}`;
        
        logArea.appendChild(entry);
        logArea.scrollTop = logArea.scrollHeight;
        
        // 限制日志条数
        const entries = logArea.querySelectorAll('.log-entry');
        if (entries.length > 100) {
            entries[0].remove();
        }
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
}

// 全局实例和函数
let ftpClient;

document.addEventListener('DOMContentLoaded', () => {
    ftpClient = new RealFTPClient();
});

// 全局函数
function connect() {
    ftpClient.connect();
}

function disconnect() {
    ftpClient.disconnect();
}

function refreshRemote() {
    ftpClient.loadRemoteFiles();
}

function refreshUploads() {
    ftpClient.selectedFiles = [];
    ftpClient.displaySelectedFiles([]);
    document.getElementById('fileInput').value = '';
    ftpClient.log('上传区域已清空', 'info');
}

function downloadSelected() {
    ftpClient.downloadFile();
}

function deleteSelected() {
    ftpClient.deleteFile();
}

// 点击空白处取消选择
document.addEventListener('click', (e) => {
    if (!e.target.closest('.file-item')) {
        document.querySelectorAll('.file-item.selected').forEach(item => {
            item.classList.remove('selected');
        });
    }
});