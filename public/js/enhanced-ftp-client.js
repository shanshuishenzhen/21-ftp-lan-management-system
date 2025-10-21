// 增强版FTP客户端JavaScript
class EnhancedFTPClient {
    constructor() {
        this.connected = false;
        this.currentRemotePath = '/';
        this.currentLocalPath = 'C:\\Users\\';
        this.selectedRemoteFile = null;
        this.selectedLocalFile = null;
        this.selectedFiles = [];
        
        this.initializeEventListeners();
        this.loadLocalFiles();
        this.log('系统初始化完成', 'info');
    }

    initializeEventListeners() {
        // 文件拖拽上传
        const uploadZone = document.getElementById('uploadZone');
        
        uploadZone.addEventListener('click', () => {
            document.getElementById('fileInput').click();
        });

        uploadZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadZone.classList.add('dragover');
        });

        uploadZone.addEventListener('dragleave', () => {
            uploadZone.classList.remove('dragover');
        });

        uploadZone.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadZone.classList.remove('dragover');
            const files = Array.from(e.dataTransfer.files);
            this.handleFileSelection(files);
        });

        // 文件选择
        document.getElementById('fileInput').addEventListener('change', (e) => {
            const files = Array.from(e.target.files);
            this.handleFileSelection(files);
        });

        // 右键菜单
        document.addEventListener('contextmenu', (e) => {
            if (e.target.closest('.file-item')) {
                e.preventDefault();
                this.showContextMenu(e.pageX, e.pageY);
            }
        });

        document.addEventListener('click', () => {
            this.hideContextMenu();
        });

        // 键盘快捷键
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey) {
                switch(e.key) {
                    case 'r':
                        e.preventDefault();
                        this.refreshRemote();
                        break;
                    case 'u':
                        e.preventDefault();
                        this.showUploadDialog();
                        break;
                    case 'd':
                        e.preventDefault();
                        this.downloadSelected();
                        break;
                }
            }
            
            if (e.key === 'Delete' && this.selectedRemoteFile) {
                this.deleteSelected();
            }
            
            if (e.key === 'F5') {
                e.preventDefault();
                this.refreshRemote();
            }
        });
    }

    handleFileSelection(files) {
        this.selectedFiles = files;
        this.displaySelectedFiles(files);
        this.log(`已选择 ${files.length} 个文件`, 'info');
    }

    displaySelectedFiles(files) {
        const container = document.getElementById('selectedFiles');
        container.innerHTML = '';
        
        if (files.length === 0) return;
        
        const title = document.createElement('div');
        title.style.fontWeight = 'bold';
        title.style.marginBottom = '10px';
        title.textContent = `已选择 ${files.length} 个文件:`;
        container.appendChild(title);
        
        files.forEach(file => {
            const item = document.createElement('div');
            item.style.padding = '5px 0';
            item.style.borderBottom = '1px solid #eee';
            item.innerHTML = `
                <div style="display: flex; justify-content: space-between;">
                    <span>📄 ${file.name}</span>
                    <span style="color: #666;">${this.formatFileSize(file.size)}</span>
                </div>
            `;
            container.appendChild(item);
        });
    }

    async connect() {
        const host = document.getElementById('host').value;
        const port = document.getElementById('port').value;
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;

        if (!host || !username || !password) {
            this.log('请填写完整的连接信息', 'error');
            return;
        }

        this.log(`正在连接到 ${host}:${port}...`, 'info');
        this.updateProgress(0, '正在连接...');

        try {
            // 模拟连接过程
            await this.simulateConnection(host, port, username, password);
            
            this.connected = true;
            this.updateConnectionStatus(true);
            this.log(`连接成功! 服务器: ${host}:${port}, 用户: ${username}`, 'success');
            
            // 加载远程文件
            await this.loadRemoteFiles();
            
        } catch (error) {
            this.log(`连接失败: ${error.message}`, 'error');
            this.updateProgress(0, '连接失败');
        }
    }

    async simulateConnection(host, port, username, password) {
        const steps = [
            { progress: 20, message: '建立TCP连接...', delay: 300 },
            { progress: 40, message: '发送用户凭据...', delay: 400 },
            { progress: 60, message: '验证用户权限...', delay: 500 },
            { progress: 80, message: '获取目录信息...', delay: 300 },
            { progress: 100, message: '连接完成', delay: 200 }
        ];

        for (const step of steps) {
            this.updateProgress(step.progress, step.message);
            this.log(step.message, 'info');
            await this.delay(step.delay);
        }

        // 模拟连接验证
        if (host === '192.168.1.208' && username === 'test' && password === '123') {
            return true;
        } else {
            throw new Error('认证失败 - 请检查用户名和密码');
        }
    }

    async loadRemoteFiles() {
        if (!this.connected) {
            this.log('未连接到服务器', 'error');
            return;
        }

        this.log(`正在加载远程目录: ${this.currentRemotePath}`, 'info');
        this.updateProgress(50, '加载文件列表...');

        // 模拟从服务器获取文件列表
        await this.delay(300);
        
        const mockFiles = [
            { name: 'welcome.txt', size: 245, type: 'file', modified: '2024-10-21 14:30' },
            { name: 'test-download.txt', size: 156, type: 'file', modified: '2024-10-21 14:25' },
            { name: 'shared', size: 0, type: 'directory', modified: '2024-10-21 10:00' },
            { name: 'upload', size: 0, type: 'directory', modified: '2024-10-21 09:30' },
            { name: 'download', size: 0, type: 'directory', modified: '2024-10-21 09:30' },
            { name: 'document.pdf', size: 2048576, type: 'file', modified: '2024-10-20 16:45' },
            { name: 'image.jpg', size: 1024000, type: 'file', modified: '2024-10-20 15:20' }
        ];

        this.renderRemoteFiles(mockFiles);
        this.updateProgress(0, '就绪');
        this.log(`加载完成，找到 ${mockFiles.length} 个项目`, 'success');
    }

    renderRemoteFiles(files) {
        const container = document.getElementById('remoteFiles');
        container.innerHTML = '';

        // 添加返回上级目录
        if (this.currentRemotePath !== '/') {
            const parentItem = this.createRemoteFileItem({
                name: '..',
                type: 'parent',
                size: 0,
                modified: ''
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
                    <span>${file.modified || '--'}</span>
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

    selectRemoteFile(element, file) {
        // 清除其他选中状态
        document.querySelectorAll('#remoteFiles .file-item').forEach(item => {
            item.classList.remove('selected');
        });

        element.classList.add('selected');
        this.selectedRemoteFile = file;
        this.log(`已选择: ${file.name}`, 'info');
    }

    async navigateToDirectory(dirName) {
        const newPath = this.currentRemotePath.endsWith('/') 
            ? this.currentRemotePath + dirName 
            : this.currentRemotePath + '/' + dirName;
        
        this.currentRemotePath = newPath;
        this.updateRemotePath();
        await this.loadRemoteFiles();
    }

    async navigateToParent() {
        const pathParts = this.currentRemotePath.split('/').filter(p => p);
        pathParts.pop();
        this.currentRemotePath = '/' + pathParts.join('/');
        if (this.currentRemotePath === '/') this.currentRemotePath = '/';
        
        this.updateRemotePath();
        await this.loadRemoteFiles();
    }

    loadLocalFiles() {
        const mockLocalFiles = [
            { name: 'Documents', type: 'directory', size: 0, modified: '2024-10-21 10:00' },
            { name: 'Pictures', type: 'directory', size: 0, modified: '2024-10-21 09:30' },
            { name: 'report.pdf', type: 'file', size: 2048576, modified: '2024-10-21 14:20' },
            { name: 'photo.jpg', type: 'file', size: 1024000, modified: '2024-10-21 13:15' },
            { name: 'music.mp3', type: 'file', size: 5242880, modified: '2024-10-21 12:30' },
            { name: 'video.mp4', type: 'file', size: 15728640, modified: '2024-10-21 11:45' },
            { name: 'archive.zip', type: 'file', size: 3145728, modified: '2024-10-21 10:20' }
        ];

        const container = document.getElementById('localFiles');
        container.innerHTML = '';

        mockLocalFiles.forEach(file => {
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
                    <span>${file.modified}</span>
                </div>
            </div>
        `;

        item.onclick = (e) => {
            e.stopPropagation();
            this.selectLocalFile(item, file);
        };

        return item;
    }

    selectLocalFile(element, file) {
        document.querySelectorAll('#localFiles .file-item').forEach(item => {
            item.classList.remove('selected');
        });

        element.classList.add('selected');
        this.selectedLocalFile = file;
    }

    async downloadSelected() {
        if (!this.connected) {
            this.log('请先连接到服务器', 'error');
            return;
        }

        if (!this.selectedRemoteFile) {
            this.log('请先选择要下载的文件', 'error');
            return;
        }

        await this.downloadFile(this.selectedRemoteFile);
    }

    async downloadFile(file) {
        if (file.type === 'directory') {
            this.log('无法下载目录，请选择文件', 'error');
            return;
        }

        this.log(`开始下载: ${file.name}`, 'info');
        
        // 模拟下载过程
        for (let i = 0; i <= 100; i += 2) {
            this.updateProgress(i, `下载中: ${file.name} (${i}%)`);
            await this.delay(30);
        }

        this.log(`下载完成: ${file.name}`, 'success');
        this.updateProgress(0, '就绪');
    }

    async deleteSelected() {
        if (!this.connected) {
            this.log('请先连接到服务器', 'error');
            return;
        }

        if (!this.selectedRemoteFile) {
            this.log('请先选择要删除的文件', 'error');
            return;
        }

        const file = this.selectedRemoteFile;
        if (confirm(`确定要删除 "${file.name}" 吗？此操作无法撤销。`)) {
            this.log(`正在删除: ${file.name}`, 'info');
            
            // 模拟删除过程
            this.updateProgress(50, `删除中: ${file.name}`);
            await this.delay(500);
            
            this.log(`删除完成: ${file.name}`, 'success');
            this.updateProgress(0, '就绪');
            
            // 刷新文件列表
            await this.loadRemoteFiles();
        }
    }

    showUploadDialog() {
        if (!this.connected) {
            this.log('请先连接到服务器', 'error');
            return;
        }
        
        document.getElementById('uploadModal').style.display = 'block';
    }

    closeUploadDialog() {
        document.getElementById('uploadModal').style.display = 'none';
        document.getElementById('fileInput').value = '';
        document.getElementById('selectedFiles').innerHTML = '';
        this.selectedFiles = [];
    }

    async startUpload() {
        if (this.selectedFiles.length === 0) {
            this.log('请先选择要上传的文件', 'error');
            return;
        }

        this.closeUploadDialog();

        for (const file of this.selectedFiles) {
            this.log(`开始上传: ${file.name}`, 'info');
            
            // 模拟上传过程
            for (let i = 0; i <= 100; i += 3) {
                this.updateProgress(i, `上传中: ${file.name} (${i}%)`);
                await this.delay(40);
            }

            this.log(`上传完成: ${file.name}`, 'success');
        }

        this.updateProgress(0, '就绪');
        this.selectedFiles = [];
        
        // 刷新远程文件列表
        await this.loadRemoteFiles();
    }

    disconnect() {
        this.connected = false;
        this.updateConnectionStatus(false);
        this.log('已断开连接', 'info');
        
        // 清空远程文件列表
        document.getElementById('remoteFiles').innerHTML = `
            <div class="file-item">
                <div class="file-icon">ℹ️</div>
                <div class="file-details">
                    <div class="file-name">请先连接到FTP服务器</div>
                </div>
            </div>
        `;
        
        this.currentRemotePath = '/';
        this.updateRemotePath();
        this.updateProgress(0, '未连接');
    }

    refreshRemote() {
        if (this.connected) {
            this.loadRemoteFiles();
        } else {
            this.log('请先连接到服务器', 'error');
        }
    }

    refreshLocal() {
        this.loadLocalFiles();
        this.log('本地文件列表已刷新', 'info');
    }

    showContextMenu(x, y) {
        const menu = document.getElementById('contextMenu');
        menu.style.display = 'block';
        menu.style.left = x + 'px';
        menu.style.top = y + 'px';
    }

    hideContextMenu() {
        document.getElementById('contextMenu').style.display = 'none';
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
        if (entries.length > 200) {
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

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// 全局实例和函数
let ftpClient;

document.addEventListener('DOMContentLoaded', () => {
    ftpClient = new EnhancedFTPClient();
});

// 全局函数
function connect() {
    ftpClient.connect();
}

function disconnect() {
    ftpClient.disconnect();
}

function refreshRemote() {
    ftpClient.refreshRemote();
}

function refreshLocal() {
    ftpClient.refreshLocal();
}

function downloadSelected() {
    ftpClient.downloadSelected();
}

function deleteSelected() {
    ftpClient.deleteSelected();
}

function showUploadDialog() {
    ftpClient.showUploadDialog();
}

function closeUploadDialog() {
    ftpClient.closeUploadDialog();
}

function startUpload() {
    ftpClient.startUpload();
}

// 右键菜单功能
function downloadFile() {
    ftpClient.downloadSelected();
    ftpClient.hideContextMenu();
}

function deleteFile() {
    ftpClient.deleteSelected();
    ftpClient.hideContextMenu();
}

function renameFile() {
    ftpClient.log('重命名功能开发中...', 'info');
    ftpClient.hideContextMenu();
}

function getFileInfo() {
    if (ftpClient.selectedRemoteFile) {
        const file = ftpClient.selectedRemoteFile;
        alert(`文件信息:\n名称: ${file.name}\n大小: ${ftpClient.formatFileSize(file.size)}\n修改时间: ${file.modified || '未知'}`);
    }
    ftpClient.hideContextMenu();
}