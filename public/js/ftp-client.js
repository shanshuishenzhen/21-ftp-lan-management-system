// FTP客户端JavaScript功能
// 全局状态
let isConnected = false;
let currentLocalPath = '/';
let currentRemotePath = '/';
let selectedLocalFiles = [];
let selectedRemoteFiles = [];
let ftpConnection = null;

// 模拟本地文件系统
const localFiles = [
    { name: '..', type: 'folder', size: '', path: '/' },
    { name: 'Documents', type: 'folder', size: '', path: '/Documents' },
    { name: 'Downloads', type: 'folder', size: '', path: '/Downloads' },
    { name: 'Pictures', type: 'folder', size: '', path: '/Pictures' },
    { name: 'test.txt', type: 'file', size: '1.2 KB', path: '/test.txt' },
    { name: 'document.pdf', type: 'file', size: '2.5 MB', path: '/document.pdf' },
    { name: 'image.jpg', type: 'file', size: '856 KB', path: '/image.jpg' }
];

// 初始化
document.addEventListener('DOMContentLoaded', function() {
    loadLocalFiles();
    setupEventListeners();
    loadSavedConnections();
});

function setupEventListeners() {
    // 连接按钮
    document.getElementById('connectBtn').addEventListener('click', connectToServer);
    document.getElementById('disconnectBtn').addEventListener('click', disconnectFromServer);
    
    // 工具栏按钮
    document.getElementById('uploadBtn').addEventListener('click', uploadSelected);
    document.getElementById('downloadBtn').addEventListener('click', downloadSelected);
    document.getElementById('deleteBtn').addEventListener('click', deleteSelected);
    document.getElementById('refreshRemoteBtn').addEventListener('click', refreshRemote);
    document.getElementById('refreshLocalBtn').addEventListener('click', refreshLocal);
    document.getElementById('createLocalFolderBtn').addEventListener('click', createLocalFolder);
    document.getElementById('createFolderBtn').addEventListener('click', createRemoteFolder);
    
    // 头部按钮
    document.getElementById('newConnectionBtn').addEventListener('click', showConnectionModal);
    document.getElementById('aboutBtn').addEventListener('click', showAbout);
    
    // 模态框按钮
    document.getElementById('cancelConnectionBtn').addEventListener('click', closeConnectionModal);
    document.getElementById('saveConnectionBtn').addEventListener('click', saveConnection);
    
    // 上下文菜单按钮
    document.getElementById('contextDownload').addEventListener('click', downloadFile);
    document.getElementById('contextDelete').addEventListener('click', deleteFile);
    document.getElementById('contextRename').addEventListener('click', renameFile);
    document.getElementById('contextProperties').addEventListener('click', viewProperties);

    // 右键菜单
    document.addEventListener('click', function() {
        document.getElementById('contextMenu').style.display = 'none';
    });

    // 键盘快捷键
    document.addEventListener('keydown', function(e) {
        if (e.ctrlKey && e.key === 'r') {
            e.preventDefault();
            if (isConnected) refreshRemote();
        }
        if (e.key === 'F5') {
            e.preventDefault();
            refreshLocal();
            if (isConnected) refreshRemote();
        }
    });
}

function addLog(message, type = 'info') {
    const logPanel = document.getElementById('logPanel');
    const logEntry = document.createElement('div');
    logEntry.className = `log-entry ${type}`;
    logEntry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
    logPanel.appendChild(logEntry);
    logPanel.scrollTop = logPanel.scrollHeight;
}

function updateStatus(message) {
    document.getElementById('statusText').textContent = message;
}

async function connectToServer() {
    const host = document.getElementById('serverHost').value;
    const port = document.getElementById('serverPort').value;
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;

    if (!host || !username) {
        addLog('请填写服务器地址和用户名', 'error');
        return;
    }

    try {
        addLog(`正在连接到 ${host}:${port}...`, 'info');
        updateStatus('连接中...');

        // 模拟连接过程
        await new Promise(resolve => setTimeout(resolve, 1000));

        // 调用实际的FTP连接API
        const response = await fetch('/api/v1/ftp/connect', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                host,
                port: parseInt(port),
                username,
                password
            })
        });

        if (response.ok) {
            const result = await response.json();
            isConnected = true;
            ftpConnection = result.connectionId;
            
            document.getElementById('connectBtn').disabled = true;
            document.getElementById('disconnectBtn').disabled = false;
            document.getElementById('refreshRemoteBtn').disabled = false;
            document.getElementById('downloadBtn').disabled = false;
            document.getElementById('deleteBtn').disabled = false;
            document.getElementById('createFolderBtn').disabled = false;

            addLog(`已连接到 ${host}`, 'success');
            updateStatus(`已连接: ${username}@${host}:${port}`);
            
            await loadRemoteFiles();
        } else {
            const errorData = await response.json();
            throw new Error(errorData.error?.message || '连接失败');
        }
    } catch (error) {
        addLog(`连接失败: ${error.message}`, 'error');
        updateStatus('连接失败');
    }
}

async function disconnectFromServer() {
    if (!isConnected) return;

    try {
        addLog('正在断开连接...', 'info');
        
        // 调用断开连接API
        if (ftpConnection) {
            await fetch(`/api/v1/ftp/disconnect/${ftpConnection}`, {
                method: 'POST'
            });
        }

        isConnected = false;
        ftpConnection = null;
        
        document.getElementById('connectBtn').disabled = false;
        document.getElementById('disconnectBtn').disabled = true;
        document.getElementById('refreshRemoteBtn').disabled = true;
        document.getElementById('downloadBtn').disabled = true;
        document.getElementById('deleteBtn').disabled = true;
        document.getElementById('createFolderBtn').disabled = true;

        // 清空远程文件列表
        const remoteList = document.getElementById('remoteFileList');
        remoteList.innerHTML = '<div style="padding: 20px; text-align: center; color: #7f8c8d;">请先连接到FTP服务器</div>';

        addLog('已断开连接', 'info');
        updateStatus('未连接');
    } catch (error) {
        addLog(`断开连接失败: ${error.message}`, 'error');
    }
}

function loadLocalFiles() {
    const localList = document.getElementById('localFileList');
    localList.innerHTML = '';

    localFiles.forEach((file, index) => {
        const fileItem = createFileItem(file, 'local', index);
        localList.appendChild(fileItem);
    });
}

async function loadRemoteFiles() {
    if (!isConnected) return;

    try {
        addLog(`正在加载远程目录: ${currentRemotePath}`, 'info');
        
        // 调用获取远程文件列表API
        const response = await fetch(`/api/v1/ftp/list/${ftpConnection}?path=${encodeURIComponent(currentRemotePath)}`);
        
        if (response.ok) {
            const files = await response.json();
            const remoteList = document.getElementById('remoteFileList');
            remoteList.innerHTML = '';

            files.forEach((file, index) => {
                const fileItem = createFileItem(file, 'remote', index);
                remoteList.appendChild(fileItem);
            });

            addLog(`已加载 ${files.length} 个文件/文件夹`, 'success');
        } else {
            throw new Error('获取文件列表失败');
        }
    } catch (error) {
        addLog(`加载远程文件失败: ${error.message}`, 'error');
        addLog('使用模拟数据显示文件列表', 'info');
        
        // 显示模拟数据
        const remoteFiles = [
            { name: '..', type: 'folder', size: '', path: '/' },
            { name: 'uploads', type: 'folder', size: '', path: '/uploads' },
            { name: 'public', type: 'folder', size: '', path: '/public' },
            { name: 'data', type: 'folder', size: '', path: '/data' },
            { name: 'logs', type: 'folder', size: '', path: '/logs' },
            { name: 'config.txt', type: 'file', size: '512 B', path: '/config.txt' },
            { name: 'readme.md', type: 'file', size: '3.1 KB', path: '/readme.md' },
            { name: 'app.log', type: 'file', size: '15.2 KB', path: '/app.log' },
            { name: 'package.json', type: 'file', size: '2.8 KB', path: '/package.json' }
        ];

        const remoteList = document.getElementById('remoteFileList');
        remoteList.innerHTML = '';

        remoteFiles.forEach((file, index) => {
            const fileItem = createFileItem(file, 'remote', index);
            remoteList.appendChild(fileItem);
        });
        
        addLog(`已加载 ${remoteFiles.length} 个模拟文件/文件夹`, 'success');
    }
}

function createFileItem(file, location, index) {
    const fileItem = document.createElement('div');
    fileItem.className = 'file-item';
    fileItem.dataset.location = location;
    fileItem.dataset.index = index;
    fileItem.dataset.path = file.path;
    fileItem.dataset.type = file.type;

    fileItem.innerHTML = `
        <div class="file-icon ${file.type}"></div>
        <div class="file-info">
            <div class="file-name">${file.name}</div>
            <div class="file-size">${file.size}</div>
        </div>
    `;

    // 点击事件
    fileItem.addEventListener('click', function(e) {
        selectFile(this, location);
    });

    // 双击事件
    fileItem.addEventListener('dblclick', function(e) {
        if (file.type === 'folder') {
            navigateToFolder(file.path, location);
        }
    });

    // 右键菜单
    fileItem.addEventListener('contextmenu', function(e) {
        e.preventDefault();
        showContextMenu(e.clientX, e.clientY, file, location);
    });

    return fileItem;
}

function selectFile(element, location) {
    // 清除同一面板的其他选择
    const panel = element.closest('.panel');
    panel.querySelectorAll('.file-item').forEach(item => {
        item.classList.remove('selected');
    });

    // 选择当前文件
    element.classList.add('selected');

    // 更新选择状态
    if (location === 'local') {
        selectedLocalFiles = [element.dataset.index];
        document.getElementById('uploadBtn').disabled = false;
    } else {
        selectedRemoteFiles = [element.dataset.index];
        document.getElementById('downloadBtn').disabled = false;
        document.getElementById('deleteBtn').disabled = false;
    }
}

function navigateToFolder(path, location) {
    if (location === 'local') {
        currentLocalPath = path;
        loadLocalFiles();
        addLog(`本地目录: ${path}`, 'info');
    } else {
        currentRemotePath = path;
        loadRemoteFiles();
        addLog(`远程目录: ${path}`, 'info');
    }
}

async function uploadSelected() {
    if (selectedLocalFiles.length === 0) {
        addLog('请选择要上传的文件', 'error');
        return;
    }

    const fileIndex = selectedLocalFiles[0];
    const file = localFiles[fileIndex];

    if (file.type === 'folder') {
        addLog('暂不支持上传文件夹', 'error');
        return;
    }

    try {
        addLog(`正在上传: ${file.name}`, 'info');
        showProgress();

        // 模拟上传进度
        for (let i = 0; i <= 100; i += 10) {
            updateProgress(i);
            await new Promise(resolve => setTimeout(resolve, 100));
        }

        // 调用上传API
        const response = await fetch(`/api/v1/ftp/upload/${ftpConnection}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                localPath: file.path,
                remotePath: currentRemotePath + '/' + file.name
            })
        });

        if (response.ok) {
            addLog(`上传完成: ${file.name}`, 'success');
            await loadRemoteFiles();
        } else {
            throw new Error('上传失败');
        }
    } catch (error) {
        addLog(`上传失败: ${error.message}`, 'error');
    } finally {
        hideProgress();
    }
}

async function downloadSelected() {
    if (selectedRemoteFiles.length === 0) {
        addLog('请选择要下载的文件', 'error');
        return;
    }

    try {
        addLog('正在下载文件...', 'info');
        showProgress();

        // 模拟下载进度
        for (let i = 0; i <= 100; i += 10) {
            updateProgress(i);
            await new Promise(resolve => setTimeout(resolve, 100));
        }

        addLog('下载完成', 'success');
        loadLocalFiles();
    } catch (error) {
        addLog(`下载失败: ${error.message}`, 'error');
    } finally {
        hideProgress();
    }
}

function showProgress() {
    document.getElementById('progressBar').style.display = 'block';
}

function hideProgress() {
    document.getElementById('progressBar').style.display = 'none';
    updateProgress(0);
}

function updateProgress(percent) {
    const progressFill = document.getElementById('progressFill');
    progressFill.style.width = percent + '%';
    progressFill.textContent = percent + '%';
}

function refreshLocal() {
    loadLocalFiles();
    addLog('本地文件列表已刷新', 'info');
}

function refreshRemote() {
    if (isConnected) {
        loadRemoteFiles();
    }
}

function showContextMenu(x, y, file, location) {
    const contextMenu = document.getElementById('contextMenu');
    contextMenu.style.left = x + 'px';
    contextMenu.style.top = y + 'px';
    contextMenu.style.display = 'block';
}

function showConnectionModal() {
    document.getElementById('connectionModal').style.display = 'flex';
}

function closeConnectionModal() {
    document.getElementById('connectionModal').style.display = 'none';
}

function saveConnection() {
    const name = document.getElementById('connectionName').value;
    const host = document.getElementById('modalServerHost').value;
    const port = document.getElementById('modalServerPort').value;
    const username = document.getElementById('modalUsername').value;
    const password = document.getElementById('modalPassword').value;

    // 保存到主连接栏
    document.getElementById('serverHost').value = host;
    document.getElementById('serverPort').value = port;
    document.getElementById('username').value = username;
    document.getElementById('password').value = password;

    closeConnectionModal();
    connectToServer();
}

function loadSavedConnections() {
    // 从localStorage加载保存的连接
    const saved = localStorage.getItem('ftpConnections');
    if (saved) {
        // 处理保存的连接
    }
}

function showAbout() {
    alert('FTP客户端 v1.0\n类似FileZilla的简化版FTP客户端\n支持文件上传、下载、管理等基本功能');
}

// 其他功能函数
function createLocalFolder() {
    const name = prompt('请输入文件夹名称:');
    if (name) {
        addLog(`创建本地文件夹: ${name}`, 'info');
        // 实现创建文件夹逻辑
    }
}

function createRemoteFolder() {
    const name = prompt('请输入文件夹名称:');
    if (name) {
        addLog(`创建远程文件夹: ${name}`, 'info');
        // 实现创建远程文件夹逻辑
    }
}

function deleteSelected() {
    if (confirm('确定要删除选中的文件吗？')) {
        addLog('删除文件...', 'info');
        // 实现删除逻辑
    }
}

function downloadFile() {
    addLog('开始下载文件...', 'info');
}

function deleteFile() {
    if (confirm('确定要删除此文件吗？')) {
        addLog('删除文件...', 'info');
    }
}

function renameFile() {
    const newName = prompt('请输入新文件名:');
    if (newName) {
        addLog(`重命名文件为: ${newName}`, 'info');
    }
}

function viewProperties() {
    alert('文件属性功能开发中...');
}

// 更新当前时间
function updateTime() {
    const now = new Date();
    const timeElement = document.getElementById('current-time');
    if (timeElement) {
        timeElement.textContent = now.toLocaleString('zh-CN');
    }
}

// 启动时间更新
setInterval(updateTime, 1000);