// 可视化FTP客户端JavaScript
class VisualFTPClient {
    constructor() {
        this.connected = false;
        this.currentRemotePath = '/';
        this.selectedFiles = [];
        this.ftpConnection = null;
        
        this.initializeEventListeners();
        this.loadLocalFiles();
    }

    initializeEventListeners() {
        // 文件拖拽上传
        const uploadArea = document.querySelector('.upload-area');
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

        // 文件选择
        document.getElementById('fileInput').addEventListener('change', (e) => {
            const files = Array.from(e.target.files);
            this.handleFileSelection(files);
        });

        // 回车键连接
        document.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !this.connected) {
                connectFTP();
            }
        });
    }

    handleFileSelection(files) {
        this.selectedFiles = files;
        this.log(`已选择 ${files.length} 个文件准备上传`, 'info');
        files.forEach(file => {
            this.log(`📄 ${file.name} (${this.formatFileSize(file.size)})`, 'info');
        });
    }

    async connectToFTP() {
        const host = document.getElementById('serverHost').value;
        const port = document.getElementById('serverPort').value;
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;

        this.log(`🔗 正在连接到 ${host}:${port}...`, 'info');
        this.updateProgress(10);

        try {
            // 模拟FTP连接过程
            await this.simulateConnection();
            
            this.connected = true;
            this.updateConnectionStatus(true);
            this.log(`✅ 连接成功! 用户: ${username}`, 'success');
            this.updateProgress(100);
            
            // 加载远程文件列表
            await this.loadRemoteFiles();
            
        } catch (error) {
            this.log(`❌ 连接失败: ${error.message}`, 'error');
            this.updateProgress(0);
        }
    }

    async simulateConnection() {
        // 模拟连接延迟和过程
        await this.delay(500);
        this.updateProgress(30);
        this.log('📡 建立TCP连接...', 'info');
        
        await this.delay(300);
        this.updateProgress(50);
        this.log('🔐 验证用户凭据...', 'info');
        
        await this.delay(400);
        this.updateProgress(80);
        this.log('📁 获取目录权限...', 'info');
        
        await this.delay(200);
    }

    async loadRemoteFiles() {
        this.log('📂 正在加载远程文件列表...', 'info');
        
        // 模拟从服务器获取文件列表
        const mockFiles = [
            { name: 'welcome.txt', size: 245, type: 'file', icon: '📄' },
            { name: 'test-download.txt', size: 156, type: 'file', icon: '📄' },
            { name: 'shared', size: 0, type: 'directory', icon: '📁' },
            { name: 'upload', size: 0, type: 'directory', icon: '📁' },
            { name: 'download', size: 0, type: 'directory', icon: '📁' }
        ];

        this.renderRemoteFiles(mockFiles);
        this.log(`📋 找到 ${mockFiles.length} 个项目`, 'success');
    }

    renderRemoteFiles(files) {
        const container = document.getElementById('remoteFiles');
        container.innerHTML = '';

        // 添加返回上级目录选项
        if (this.currentRemotePath !== '/') {
            const parentItem = this.createFileItem({
                name: '.. (返回上级)',
                size: 0,
                type: 'directory',
                icon: '⬆️'
            }, true);
            container.appendChild(parentItem);
        }

        files.forEach(file => {
            const fileItem = this.createFileItem(file);
            container.appendChild(fileItem);
        });
    }

    createFileItem(file, isParent = false) {
        const item = document.createElement('div');
        item.className = 'file-item';
        item.onclick = () => this.selectRemoteFile(item, file, isParent);
        
        if (file.type === 'directory') {
            item.ondblclick = () => this.navigateToDirectory(file.name, isParent);
        }

        item.innerHTML = `
            <div class="file-icon">${file.icon}</div>
            <div class="file-info">
                <span class="file-name">${file.name}</span>
                <span class="file-size">${file.type === 'file' ? this.formatFileSize(file.size) : '--'}</span>
            </div>
        `;

        return item;
    }

    selectRemoteFile(element, file, isParent = false) {
        // 清除其他选中状态
        document.querySelectorAll('#remoteFiles .file-item').forEach(item => {
            item.classList.remove('selected');
        });

        // 选中当前项
        element.classList.add('selected');
        this.selectedRemoteFile = file;
        
        if (!isParent) {
            this.log(`📋 已选择: ${file.name}`, 'info');
        }
    }

    async navigateToDirectory(dirName, isParent = false) {
        if (isParent) {
            // 返回上级目录
            const pathParts = this.currentRemotePath.split('/').filter(p => p);
            pathParts.pop();
            this.currentRemotePath = '/' + pathParts.join('/');
        } else {
            // 进入子目录
            this.currentRemotePath = this.currentRemotePath.endsWith('/') 
                ? this.currentRemotePath + dirName 
                : this.currentRemotePath + '/' + dirName;
        }

        this.updateRemotePath();
        this.log(`📁 进入目录: ${this.currentRemotePath}`, 'info');
        
        // 重新加载文件列表
        await this.loadRemoteFiles();
    }

    async downloadFile() {
        if (!this.selectedRemoteFile) {
            this.log('❌ 请先选择要下载的文件', 'error');
            return;
        }

        const fileName = this.selectedRemoteFile.name;
        this.log(`📥 开始下载: ${fileName}`, 'info');
        
        // 模拟下载过程
        for (let i = 0; i <= 100; i += 10) {
            this.updateProgress(i);
            await this.delay(100);
        }

        this.log(`✅ 下载完成: ${fileName}`, 'success');
        this.updateProgress(0);
    }

    async uploadFiles() {
        if (this.selectedFiles.length === 0) {
            this.log('❌ 请先选择要上传的文件', 'error');
            return;
        }

        this.closeUploadModal();

        for (const file of this.selectedFiles) {
            this.log(`📤 正在上传: ${file.name}`, 'info');
            
            // 模拟上传过程
            for (let i = 0; i <= 100; i += 5) {
                this.updateProgress(i);
                await this.delay(50);
            }

            this.log(`✅ 上传完成: ${file.name}`, 'success');
        }

        this.updateProgress(0);
        this.selectedFiles = [];
        
        // 刷新远程文件列表
        await this.loadRemoteFiles();
    }

    async deleteFile() {
        if (!this.selectedRemoteFile) {
            this.log('❌ 请先选择要删除的文件', 'error');
            return;
        }

        const fileName = this.selectedRemoteFile.name;
        
        if (confirm(`确定要删除文件 "${fileName}" 吗？`)) {
            this.log(`🗑️ 正在删除: ${fileName}`, 'info');
            
            // 模拟删除过程
            await this.delay(500);
            
            this.log(`✅ 删除完成: ${fileName}`, 'success');
            
            // 刷新文件列表
            await this.loadRemoteFiles();
        }
    }

    loadLocalFiles() {
        const mockLocalFiles = [
            { name: 'document.pdf', size: 2048576, icon: '📄' },
            { name: 'image.jpg', size: 1024000, icon: '🖼️' },
            { name: 'music.mp3', size: 5242880, icon: '🎵' },
            { name: 'video.mp4', size: 15728640, icon: '🎬' },
            { name: 'archive.zip', size: 3145728, icon: '📦' }
        ];

        const container = document.getElementById('localFiles');
        container.innerHTML = '';

        mockLocalFiles.forEach(file => {
            const item = document.createElement('div');
            item.className = 'file-item';
            item.innerHTML = `
                <div class="file-icon">${file.icon}</div>
                <div class="file-info">
                    <span class="file-name">${file.name}</span>
                    <span class="file-size">${this.formatFileSize(file.size)}</span>
                </div>
            `;
            container.appendChild(item);
        });
    }

    disconnect() {
        this.connected = false;
        this.updateConnectionStatus(false);
        this.log('🔌 已断开连接', 'info');
        
        // 清空远程文件列表
        document.getElementById('remoteFiles').innerHTML = `
            <div class="file-item">
                <div class="file-icon">📄</div>
                <div class="file-info">
                    <span class="file-name">连接服务器查看文件</span>
                    <span class="file-size">--</span>
                </div>
            </div>
        `;
        
        this.currentRemotePath = '/';
        this.updateRemotePath();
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
        document.getElementById('currentPath').textContent = this.currentRemotePath;
        document.getElementById('remotePath').textContent = `远程: ${this.currentRemotePath}`;
    }

    updateProgress(percent) {
        document.getElementById('progressFill').style.width = percent + '%';
    }

    log(message, type = 'info') {
        const logPanel = document.getElementById('logPanel');
        const entry = document.createElement('div');
        entry.className = `log-entry ${type}`;
        entry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
        
        logPanel.appendChild(entry);
        logPanel.scrollTop = logPanel.scrollHeight;
        
        // 限制日志条数
        const entries = logPanel.querySelectorAll('.log-entry');
        if (entries.length > 100) {
            entries[0].remove();
        }
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// 全局函数
let ftpClient;

document.addEventListener('DOMContentLoaded', () => {
    ftpClient = new VisualFTPClient();
});

function connectFTP() {
    ftpClient.connectToFTP();
}

function disconnectFTP() {
    ftpClient.disconnect();
}

function refreshRemote() {
    if (ftpClient.connected) {
        ftpClient.loadRemoteFiles();
        ftpClient.log('🔄 已刷新远程文件列表', 'info');
    } else {
        ftpClient.log('❌ 请先连接服务器', 'error');
    }
}

function refreshLocal() {
    ftpClient.loadLocalFiles();
    ftpClient.log('🔄 已刷新本地文件列表', 'info');
}

function downloadSelected() {
    ftpClient.downloadFile();
}

function deleteSelected() {
    ftpClient.deleteFile();
}

function showUploadModal() {
    if (!ftpClient.connected) {
        ftpClient.log('❌ 请先连接服务器', 'error');
        return;
    }
    document.getElementById('uploadModal').style.display = 'block';
}

function closeUploadModal() {
    document.getElementById('uploadModal').style.display = 'none';
    document.getElementById('fileInput').value = '';
    ftpClient.selectedFiles = [];
}

function uploadFiles() {
    ftpClient.uploadFiles();
}

function selectFile(element) {
    document.querySelectorAll('.file-item').forEach(item => {
        item.classList.remove('selected');
    });
    element.classList.add('selected');
}