// 桌面FTP客户端JavaScript - 真实文件传输功能
const { ipcRenderer } = require('electron');

class DesktopFTPClient {
    constructor() {
        this.connected = false;
        this.currentRemotePath = '/';
        this.currentLocalPath = '';
        this.selectedRemoteFile = null;
        this.selectedLocalFiles = [];
        
        this.log('桌面FTP客户端初始化完成', 'info');
        this.log('支持真实的文件上传、下载、删除等操作', 'success');
        
        this.initializeEventListeners();
    }

    initializeEventListeners() {
        // 回车键连接
        document.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !this.connected) {
                connect();
            }
        });

        // 双击文件处理
        document.addEventListener('dblclick', (e) => {
            const fileItem = e.target.closest('.file-item');
            if (fileItem) {
                const fileName = fileItem.querySelector('.file-name').textContent;
                const isDirectory = fileItem.classList.contains('directory');
                const isRemote = fileItem.closest('#remoteFiles');
                
                if (isRemote && isDirectory) {
                    this.navigateRemoteDirectory(fileName);
                } else if (isRemote && !isDirectory) {
                    this.downloadFile(fileName);
                }
            }
        });
    }

    async connect() {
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
        
        try {
            const result = await ipcRenderer.invoke('ftp-connect', {
                host, port, username, password
            });

            if (result.success) {
                this.connected = true;
                this.updateConnectionStatus(true);
                this.log(`连接成功! 服务器: ${host}:${port}`, 'success');
                this.updateProgress(100, '连接完成');
                
                // 启用远程操作按钮
                this.enableRemoteButtons(true);
                
                // 加载远程文件列表
                await this.loadRemoteFiles();
                
                setTimeout(() => this.updateProgress(0, '就绪'), 1000);
            } else {
                this.log(`连接失败: ${result.message}`, 'error');
                this.updateProgress(0, '连接失败');
            }
        } catch (error) {
            this.log(`连接错误: ${error.message}`, 'error');
            this.updateProgress(0, '连接错误');
        }
    }

    async disconnect() {
        try {
            const result = await ipcRenderer.invoke('ftp-disconnect');
            
            this.connected = false;
            this.updateConnectionStatus(false);
            this.enableRemoteButtons(false);
            
            // 清空远程文件列表
            document.getElementById('remoteFiles').innerHTML = `
                <div class="empty-state">
                    <div class="icon">🌐</div>
                    <div>请先连接到FTP服务器</div>
                </div>
            `;
            
            this.currentRemotePath = '/';
            this.updateRemotePath();
            this.log('已断开连接', 'info');
            
        } catch (error) {
            this.log(`断开连接错误: ${error.message}`, 'error');
        }
    }

    async loadRemoteFiles() {
        if (!this.connected) return;

        this.log(`正在加载远程目录: ${this.currentRemotePath}`, 'info');
        this.updateProgress(50, '加载文件列表...');

        try {
            const result = await ipcRenderer.invoke('ftp-list', this.currentRemotePath);
            
            if (result.success) {
                this.renderRemoteFiles(result.files);
                this.log(`加载完成，找到 ${result.files.length} 个项目`, 'success');
            } else {
                this.log(`加载失败: ${result.message}`, 'error');
            }
        } catch (error) {
            this.log(`加载错误: ${error.message}`, 'error');
        }
        
        this.updateProgress(0, '就绪');
    }

    renderRemoteFiles(files) {
        const container = document.getElementById('remoteFiles');
        container.innerHTML = '';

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
            <div class="file-details">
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

        return item;
    }

    async navigateRemoteDirectory(dirName) {
        if (dirName === '..') {
            // 返回上级目录
            const pathParts = this.currentRemotePath.split('/').filter(p => p);
            pathParts.pop();
            this.currentRemotePath = '/' + pathParts.join('/');
            if (this.currentRemotePath === '/') this.currentRemotePath = '/';
        } else {
            // 进入子目录
            this.currentRemotePath = this.currentRemotePath.endsWith('/') 
                ? this.currentRemotePath + dirName 
                : this.currentRemotePath + '/' + dirName;
        }

        this.updateRemotePath();
        await this.loadRemoteFiles();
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

    async downloadFile(fileName = null) {
        const file = fileName ? { name: fileName } : this.selectedRemoteFile;
        
        if (!file) {
            this.log('请先选择要下载的文件', 'error');
            return;
        }

        if (file.type === 'directory') {
            this.log('无法下载目录，请选择文件', 'error');
            return;
        }

        try {
            // 选择保存位置
            const result = await ipcRenderer.invoke('select-directory');
            if (result.canceled) return;

            const localPath = require('path').join(result.filePaths[0], file.name);
            const remotePath = this.currentRemotePath.endsWith('/') 
                ? this.currentRemotePath + file.name 
                : this.currentRemotePath + '/' + file.name;

            this.log(`开始下载: ${file.name}`, 'info');
            this.updateProgress(0, `下载中: ${file.name}`);

            const downloadResult = await ipcRenderer.invoke('ftp-download', remotePath, localPath);
            
            if (downloadResult.success) {
                this.log(`下载完成: ${file.name} → ${localPath}`, 'success');
                this.updateProgress(100, '下载完成');
            } else {
                this.log(`下载失败: ${downloadResult.message}`, 'error');
                this.updateProgress(0, '下载失败');
            }

        } catch (error) {
            this.log(`下载错误: ${error.message}`, 'error');
            this.updateProgress(0, '下载错误');
        }

        setTimeout(() => this.updateProgress(0, '就绪'), 2000);
    }

    async uploadFiles() {
        if (this.selectedLocalFiles.length === 0) {
            this.log('请先选择要上传的文件', 'error');
            return;
        }

        for (const localPath of this.selectedLocalFiles) {
            const fileName = require('path').basename(localPath);
            const remotePath = this.currentRemotePath.endsWith('/') 
                ? this.currentRemotePath + fileName 
                : this.currentRemotePath + '/' + fileName;

            try {
                this.log(`开始上传: ${fileName}`, 'info');
                this.updateProgress(0, `上传中: ${fileName}`);

                const result = await ipcRenderer.invoke('ftp-upload', localPath, remotePath);
                
                if (result.success) {
                    this.log(`上传完成: ${fileName}`, 'success');
                    this.updateProgress(100, '上传完成');
                } else {
                    this.log(`上传失败: ${result.message}`, 'error');
                    this.updateProgress(0, '上传失败');
                }

            } catch (error) {
                this.log(`上传错误: ${error.message}`, 'error');
                this.updateProgress(0, '上传错误');
            }
        }

        // 刷新远程文件列表
        await this.loadRemoteFiles();
        this.selectedLocalFiles = [];
        setTimeout(() => this.updateProgress(0, '就绪'), 2000);
    }

    async deleteFile() {
        if (!this.selectedRemoteFile) {
            this.log('请先选择要删除的文件', 'error');
            return;
        }

        const file = this.selectedRemoteFile;
        
        if (!confirm(`确定要删除 "${file.name}" 吗？此操作无法撤销。`)) {
            return;
        }

        try {
            const remotePath = this.currentRemotePath.endsWith('/') 
                ? this.currentRemotePath + file.name 
                : this.currentRemotePath + '/' + file.name;

            this.log(`正在删除: ${file.name}`, 'info');
            this.updateProgress(50, `删除中: ${file.name}`);

            const result = await ipcRenderer.invoke('ftp-delete', remotePath);
            
            if (result.success) {
                this.log(`删除完成: ${file.name}`, 'success');
                this.updateProgress(100, '删除完成');
                
                // 刷新文件列表
                await this.loadRemoteFiles();
            } else {
                this.log(`删除失败: ${result.message}`, 'error');
                this.updateProgress(0, '删除失败');
            }

        } catch (error) {
            this.log(`删除错误: ${error.message}`, 'error');
            this.updateProgress(0, '删除错误');
        }

        setTimeout(() => this.updateProgress(0, '就绪'), 2000);
    }

    async createDirectory() {
        const dirName = prompt('请输入目录名称:');
        if (!dirName) return;

        try {
            const remotePath = this.currentRemotePath.endsWith('/') 
                ? this.currentRemotePath + dirName 
                : this.currentRemotePath + '/' + dirName;

            this.log(`正在创建目录: ${dirName}`, 'info');

            const result = await ipcRenderer.invoke('ftp-mkdir', remotePath);
            
            if (result.success) {
                this.log(`目录创建完成: ${dirName}`, 'success');
                
                // 刷新文件列表
                await this.loadRemoteFiles();
            } else {
                this.log(`目录创建失败: ${result.message}`, 'error');
            }

        } catch (error) {
            this.log(`目录创建错误: ${error.message}`, 'error');
        }
    }

    async selectLocalDirectory() {
        try {
            const result = await ipcRenderer.invoke('select-directory');
            if (result.canceled) return;

            this.currentLocalPath = result.filePaths[0];
            document.getElementById('localPath').textContent = `本地: ${this.currentLocalPath}`;
            
            await this.loadLocalFiles();
            this.log(`已选择本地目录: ${this.currentLocalPath}`, 'info');

        } catch (error) {
            this.log(`选择目录错误: ${error.message}`, 'error');
        }
    }

    async loadLocalFiles() {
        if (!this.currentLocalPath) return;

        try {
            const result = await ipcRenderer.invoke('local-list', this.currentLocalPath);
            
            if (result.success) {
                this.renderLocalFiles(result.files);
            } else {
                this.log(`加载本地文件失败: ${result.message}`, 'error');
            }

        } catch (error) {
            this.log(`加载本地文件错误: ${error.message}`, 'error');
        }
    }

    renderLocalFiles(files) {
        const container = document.getElementById('localFiles');
        container.innerHTML = '';

        files.forEach(file => {
            const item = this.createLocalFileItem(file);
            container.appendChild(item);
        });
    }

    createLocalFileItem(file) {
        const item = document.createElement('div');
        item.className = 'file-item';
        if (file.type === 'directory') {
            item.classList.add('directory');
        }

        const icon = this.getFileIcon(file);
        
        item.innerHTML = `
            <div class="file-icon">${icon}</div>
            <div class="file-details">
                <div class="file-name">${file.name}</div>
                <div class="file-meta">
                    <span>${file.type === 'file' ? this.formatFileSize(file.size) : '--'}</span>
                </div>
            </div>
        `;

        item.onclick = (e) => {
            e.stopPropagation();
            if (file.type === 'file') {
                this.selectLocalFile(item, file);
            }
        };

        return item;
    }

    selectLocalFile(element, file) {
        element.classList.toggle('selected');
        
        if (element.classList.contains('selected')) {
            if (!this.selectedLocalFiles.includes(file.path)) {
                this.selectedLocalFiles.push(file.path);
            }
        } else {
            const index = this.selectedLocalFiles.indexOf(file.path);
            if (index > -1) {
                this.selectedLocalFiles.splice(index, 1);
            }
        }

        this.log(`已选择 ${this.selectedLocalFiles.length} 个本地文件`, 'info');
    }

    async selectFiles() {
        try {
            const result = await ipcRenderer.invoke('select-file');
            if (result.canceled) return;

            this.selectedLocalFiles = result.filePaths;
            this.log(`已选择 ${this.selectedLocalFiles.length} 个文件准备上传`, 'info');
            
            // 显示选中的文件
            this.selectedLocalFiles.forEach(filePath => {
                const fileName = require('path').basename(filePath);
                this.log(`📄 ${fileName}`, 'info');
            });

        } catch (error) {
            this.log(`选择文件错误: ${error.message}`, 'error');
        }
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
        const buttons = ['downloadBtn', 'deleteBtn', 'refreshBtn', 'mkdirBtn'];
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
            statusText.textContent = '已连接';
        } else {
            statusDot.classList.remove('connected');
            statusText.textContent = '未连接';
        }
    }

    updateRemotePath() {
        document.getElementById('remotePath').textContent = `远程: ${this.currentRemotePath}`;
    }

    updateProgress(percent, message = '') {
        document.getElementById('progressFill').style.width = percent + '%';
        document.getElementById('progressText').textContent = message || '就绪';
        document.getElementById('transferInfo').textContent = message || '就绪';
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
    ftpClient = new DesktopFTPClient();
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

function refreshLocal() {
    ftpClient.loadLocalFiles();
}

function downloadSelected() {
    ftpClient.downloadFile();
}

function deleteSelected() {
    ftpClient.deleteFile();
}

function selectLocalDirectory() {
    ftpClient.selectLocalDirectory();
}

function selectFiles() {
    ftpClient.selectFiles();
}

function createDirectory() {
    ftpClient.createDirectory();
}

// 点击空白处取消选择
document.addEventListener('click', (e) => {
    if (!e.target.closest('.file-item')) {
        document.querySelectorAll('.file-item.selected').forEach(item => {
            item.classList.remove('selected');
        });
    }
});