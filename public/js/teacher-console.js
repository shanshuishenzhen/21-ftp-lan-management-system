// 教师控制台JavaScript逻辑

class TeacherConsole {
    constructor() {
        this.socket = null;
        this.gridConfig = { rows: 6, cols: 8 };
        this.clients = new Map();
        this.selectedClients = new Set();
        this.isConnected = false;
        this.currentOperation = null;
        this.transferTasks = new Map();
        
        this.init();
    }

    init() {
        this.initSocket();
        this.initGrid();
        this.updateTime();
        this.bindEvents();
        
        // 初始化文件传输管理器
        this.fileTransferManager = new FileTransferManager();
        this.fileTransferManager.setSocket(this.socket);
        
        // 初始化课堂管理工具
        this.classroomTools = new ClassroomTools();
        this.classroomTools.setSocket(this.socket);
        
        // 绑定到全局对象
        window.fileTransferManager = this.fileTransferManager;
        window.classroomTools = this.classroomTools;
        
        // 每秒更新时间
        setInterval(() => this.updateTime(), 1000);
        
        // 每30秒刷新网格数据
        setInterval(() => this.refreshGrid(), 30000);
    }

    initSocket() {
        this.socket = io();
        
        this.socket.on('connect', () => {
            console.log('已连接到服务器');
            this.isConnected = true;
            this.updateConnectionStatus(true);
            
            // 注册为教师控制台
            this.socket.emit('teacher:register', {
                teacher_id: 'teacher_001',
                console_type: 'main'
            });
        });

        this.socket.on('disconnect', () => {
            console.log('与服务器断开连接');
            this.isConnected = false;
            this.updateConnectionStatus(false);
        });

        // 监听网格更新事件
        this.socket.on('grid:update', (data) => {
            this.updateGrid(data);
        });

        // 监听客户机状态更新
        this.socket.on('client:status_update', (data) => {
            this.updateClientStatus(data);
        });

        // 监听操作结果
        this.socket.on('operation:result', (data) => {
            this.handleOperationResult(data);
        });

        // 监听文件传输进度
        this.socket.on('file:transfer_progress', (data) => {
            this.updateTransferProgress(data);
        });

        // 监听文件传输完成
        this.socket.on('file:transfer_complete', (data) => {
            this.handleTransferComplete(data);
        });
    }

    initGrid() {
        const gridContainer = document.getElementById('classroom-grid');
        gridContainer.innerHTML = '';
        
        // 创建网格单元格
        for (let row = 0; row < this.gridConfig.rows; row++) {
            for (let col = 0; col < this.gridConfig.cols; col++) {
                const cell = this.createGridCell(row, col);
                gridContainer.appendChild(cell);
            }
        }
        
        // 初始加载网格数据
        this.loadGridData();
    }

    createGridCell(row, col) {
        const cell = document.createElement('div');
        cell.className = 'grid-cell offline';
        cell.dataset.row = row;
        cell.dataset.col = col;
        cell.dataset.position = `${row}-${col}`;
        
        // 检查是否是教师位置 (假设第一行中间是教师位置)
        if (row === 0 && col === Math.floor(this.gridConfig.cols / 2)) {
            cell.classList.add('teacher-position');
            cell.innerHTML = `
                <div class="client-name">教师机</div>
                <div class="client-ip">控制台</div>
            `;
        } else {
            cell.innerHTML = `
                <div class="client-name">空位</div>
                <div class="client-ip">---.---.---.---</div>
                <div class="client-status-icon status-icon offline"></div>
            `;
        }
        
        // 添加点击事件
        cell.addEventListener('click', (e) => {
            if (!cell.classList.contains('teacher-position')) {
                this.toggleClientSelection(cell);
            }
        });
        
        return cell;
    }

    toggleClientSelection(cell) {
        const position = cell.dataset.position;
        const clientId = cell.dataset.clientId;
        
        if (!clientId) return; // 空位不能选择
        
        if (this.selectedClients.has(clientId)) {
            this.selectedClients.delete(clientId);
            cell.classList.remove('selected');
        } else {
            this.selectedClients.add(clientId);
            cell.classList.add('selected');
        }
        
        this.updateSelectedClientsDisplay();
    }

    updateSelectedClientsDisplay() {
        const count = this.selectedClients.size;
        document.getElementById('selected-count').textContent = count;
        document.getElementById('selected-count-text').textContent = count;
        
        const listContainer = document.getElementById('selected-clients-list');
        listContainer.innerHTML = '';
        
        this.selectedClients.forEach(clientId => {
            const client = this.clients.get(clientId);
            if (client) {
                const item = document.createElement('div');
                item.className = 'selected-client-item';
                item.innerHTML = `
                    <span>${client.client_name} (${client.ip_address})</span>
                    <button class="remove-client" onclick="teacherConsole.removeClientFromSelection('${clientId}')">×</button>
                `;
                listContainer.appendChild(item);
            }
        });
    }

    removeClientFromSelection(clientId) {
        this.selectedClients.delete(clientId);
        
        // 更新网格显示
        const cell = document.querySelector(`[data-client-id="${clientId}"]`);
        if (cell) {
            cell.classList.remove('selected');
        }
        
        this.updateSelectedClientsDisplay();
    }

    async loadGridData() {
        try {
            const response = await fetch('/api/v1/classroom/grid');
            const data = await response.json();
            
            if (data.success) {
                this.updateGrid(data.data);
            }
        } catch (error) {
            console.error('加载网格数据失败:', error);
        }
    }

    updateGrid(data) {
        if (data.config) {
            this.gridConfig = data.config;
        }
        
        if (data.clients) {
            // 更新客户机数据
            this.clients.clear();
            data.clients.forEach(client => {
                this.clients.set(client.id, client);
            });
            
            // 更新网格显示
            this.updateGridDisplay();
            this.updateStats();
        }
    }

    updateGridDisplay() {
        const cells = document.querySelectorAll('.grid-cell:not(.teacher-position)');
        
        // 先清空所有非教师位置的单元格
        cells.forEach(cell => {
            cell.className = 'grid-cell offline';
            cell.innerHTML = `
                <div class="client-name">空位</div>
                <div class="client-ip">---.---.---.---</div>
                <div class="client-status-icon status-icon offline"></div>
            `;
            cell.removeAttribute('data-client-id');
        });
        
        // 填充客户机数据
        this.clients.forEach(client => {
            if (client.position) {
                const position = JSON.parse(client.position);
                const cell = document.querySelector(`[data-row="${position.row}"][data-col="${position.col}"]`);
                
                if (cell && !cell.classList.contains('teacher-position')) {
                    cell.className = `grid-cell ${client.status}`;
                    cell.dataset.clientId = client.id;
                    
                    if (this.selectedClients.has(client.id)) {
                        cell.classList.add('selected');
                    }
                    
                    cell.innerHTML = `
                        <div class="client-name">${client.client_name}</div>
                        <div class="client-ip">${client.ip_address}</div>
                        <div class="client-status-icon status-icon ${client.status}"></div>
                    `;
                }
            }
        });
    }

    updateClientStatus(data) {
        const client = this.clients.get(data.client_id);
        if (client) {
            client.status = data.status;
            if (data.system_info) {
                client.system_info = data.system_info;
            }
            if (data.screen_thumbnail) {
                client.screen_thumbnail = data.screen_thumbnail;
            }
            
            this.updateGridDisplay();
            this.updateStats();
        }
    }

    updateStats() {
        let total = 0, online = 0, offline = 0, busy = 0, transferring = 0;
        
        this.clients.forEach(client => {
            total++;
            switch (client.status) {
                case 'online': online++; break;
                case 'offline': offline++; break;
                case 'busy': busy++; break;
                case 'transferring': transferring++; break;
            }
        });
        
        document.getElementById('total-clients').textContent = total;
        document.getElementById('online-clients').textContent = online;
        document.getElementById('offline-clients').textContent = offline;
    }

    updateConnectionStatus(connected) {
        const statusElement = document.getElementById('connection-status');
        if (connected) {
            statusElement.textContent = '已连接';
            statusElement.className = 'status-badge status-online';
        } else {
            statusElement.textContent = '连接断开';
            statusElement.className = 'status-badge status-offline';
        }
    }

    updateTime() {
        const now = new Date();
        const timeString = now.toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
        document.getElementById('current-time').textContent = timeString;
    }

    bindEvents() {
        // 文件拖拽事件
        const fileInput = document.querySelector('.file-input');
        
        fileInput.addEventListener('dragover', (e) => {
            e.preventDefault();
            fileInput.style.borderColor = '#3498db';
            fileInput.style.background = '#f8f9fa';
        });
        
        fileInput.addEventListener('dragleave', (e) => {
            e.preventDefault();
            fileInput.style.borderColor = '#bdc3c7';
            fileInput.style.background = '';
        });
        
        fileInput.addEventListener('drop', (e) => {
            e.preventDefault();
            fileInput.style.borderColor = '#bdc3c7';
            fileInput.style.background = '';
            
            const files = Array.from(e.dataTransfer.files);
            this.handleFileSelect({ target: { files } });
        });
        
        // 绑定文件拖拽事件
        this.bindFileDragEvents();
        
        // 绑定全局函数
        window.sendQuickMessage = this.sendQuickMessage.bind(this);
        window.selectAllClients = this.selectAllClients.bind(this);
        window.clearSelection = this.clearSelection.bind(this);
        window.selectOnlineClients = this.selectOnlineClients.bind(this);
        window.refreshGrid = this.refreshGrid.bind(this);
    }

    // 绑定文件拖拽事件
    bindFileDragEvents() {
        const dropZone = document.getElementById('classroom-grid');
        
        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.classList.add('drag-over');
        });

        dropZone.addEventListener('dragleave', (e) => {
            e.preventDefault();
            dropZone.classList.remove('drag-over');
        });

        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('drag-over');
            
            const files = Array.from(e.dataTransfer.files);
            if (files.length > 0) {
                this.handleFileTransfer(files);
            }
        });
    }

    // 发送快速消息
    sendQuickMessage(message) {
        const selectedClients = this.getSelectedClients();
        if (selectedClients.length === 0) {
            this.showNotification('请先选择要发送消息的客户机', 'warning');
            return;
        }

        if (this.classroomTools) {
            this.classroomTools.sendMessage({
                type: 'info',
                title: '教师消息',
                content: message,
                require_response: false,
                modal: false,
                target_clients: selectedClients
            });
        }
    }

    // 获取选中的客户机
    getSelectedClients() {
        const selectedClients = [];
        const checkboxes = document.querySelectorAll('.client-checkbox:checked');
        
        checkboxes.forEach(checkbox => {
            selectedClients.push(checkbox.value);
        });

        return selectedClients;
    }

    // 显示通知
    showNotification(message, type = 'info') {
        if (this.classroomTools) {
            this.classroomTools.showNotification(message, type);
        }
    }

    // 选择所有客户机
    selectAllClients() {
        const checkboxes = document.querySelectorAll('.client-checkbox');
        checkboxes.forEach(checkbox => {
            checkbox.checked = true;
        });
        this.updateSelectedCount();
    }

    // 清空选择
    clearSelection() {
        const checkboxes = document.querySelectorAll('.client-checkbox');
        checkboxes.forEach(checkbox => {
            checkbox.checked = false;
        });
        this.updateSelectedCount();
    }

    // 选择在线客户机
    selectOnlineClients() {
        const checkboxes = document.querySelectorAll('.client-checkbox');
        checkboxes.forEach(checkbox => {
            const gridCell = checkbox.closest('.grid-cell');
            if (gridCell && gridCell.classList.contains('online')) {
                checkbox.checked = true;
            } else {
                checkbox.checked = false;
            }
        });
        this.updateSelectedCount();
    }

    // 刷新网格
    refreshGrid() {
        this.loadGridData();
    }

    // 更新选中数量显示
    updateSelectedCount() {
        const selectedCount = document.querySelectorAll('.client-checkbox:checked').length;
        const countElement = document.getElementById('selected-count');
        const countTextElement = document.getElementById('selected-count-text');
        
        if (countElement) {
            countElement.textContent = selectedCount;
        }
        if (countTextElement) {
            countTextElement.textContent = selectedCount;
        }
    }

    // 控制操作方法
    async executeOperation(operationType, parameters = {}) {
        if (this.selectedClients.size === 0) {
            alert('请先选择要操作的客户机');
            return;
        }
        
        this.showOperationStatus(`正在执行${this.getOperationName(operationType)}...`);
        
        const targetClients = Array.from(this.selectedClients);
        
        try {
            const response = await fetch('/api/v1/classroom/operation', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    operation_type: operationType,
                    target_clients: targetClients,
                    parameters
                })
            });
            
            const result = await response.json();
            
            if (result.success) {
                this.showOperationStatus(`${this.getOperationName(operationType)}操作已发送`, 'success');
            } else {
                this.showOperationStatus(`操作失败: ${result.message}`, 'error');
            }
        } catch (error) {
            console.error('执行操作失败:', error);
            this.showOperationStatus('操作失败: 网络错误', 'error');
        }
        
        setTimeout(() => this.hideOperationStatus(), 3000);
    }

    getOperationName(operationType) {
        const names = {
            'lock_screen': '锁定屏幕',
            'unlock_screen': '解锁屏幕',
            'restart': '重启',
            'shutdown': '关机',
            'send_message': '发送消息',
            'transfer_file': '文件传输'
        };
        return names[operationType] || operationType;
    }

    showOperationStatus(message, type = 'info') {
        const statusElement = document.getElementById('operation-status');
        const textElement = document.getElementById('status-text');
        
        statusElement.style.display = 'block';
        textElement.textContent = message;
        
        statusElement.className = 'operation-status';
        if (type === 'success') {
            statusElement.style.borderLeftColor = '#27ae60';
            statusElement.style.background = '#e8f5e8';
        } else if (type === 'error') {
            statusElement.style.borderLeftColor = '#e74c3c';
            statusElement.style.background = '#ffeaea';
        }
    }

    hideOperationStatus() {
        document.getElementById('operation-status').style.display = 'none';
    }

    handleOperationResult(data) {
        const message = data.success ? 
            `操作完成: ${data.message}` : 
            `操作失败: ${data.error}`;
        
        this.showOperationStatus(message, data.success ? 'success' : 'error');
        setTimeout(() => this.hideOperationStatus(), 3000);
    }

    // 文件处理方法
    handleFileSelect(event) {
        const files = Array.from(event.target.files);
        const container = document.getElementById('selected-files');
        
        container.innerHTML = '';
        
        files.forEach((file, index) => {
            const fileItem = document.createElement('div');
            fileItem.className = 'selected-client-item';
            fileItem.innerHTML = `
                <span>${file.name} (${this.formatFileSize(file.size)})</span>
                <button class="remove-client" onclick="this.parentElement.remove()">×</button>
            `;
            container.appendChild(fileItem);
        });
        
        // 存储文件引用
        this.selectedFiles = files;
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    async distributeFiles() {
        if (!this.selectedFiles || this.selectedFiles.length === 0) {
            alert('请先选择要分发的文件');
            return;
        }
        
        if (this.selectedClients.size === 0) {
            alert('请先选择目标客户机');
            return;
        }
        
        const formData = new FormData();
        this.selectedFiles.forEach(file => {
            formData.append('files', file);
        });
        
        formData.append('target_clients', JSON.stringify(Array.from(this.selectedClients)));
        
        try {
            this.showTransferProgress(0);
            
            const response = await fetch('/api/v1/classroom/distribute-files', {
                method: 'POST',
                body: formData
            });
            
            const result = await response.json();
            
            if (result.success) {
                this.showOperationStatus('文件分发任务已创建', 'success');
            } else {
                this.showOperationStatus(`文件分发失败: ${result.message}`, 'error');
                this.hideTransferProgress();
            }
        } catch (error) {
            console.error('文件分发失败:', error);
            this.showOperationStatus('文件分发失败: 网络错误', 'error');
            this.hideTransferProgress();
        }
    }

    showTransferProgress(progress) {
        const progressContainer = document.getElementById('transfer-progress');
        const progressBar = document.getElementById('progress-bar');
        
        progressContainer.style.display = 'block';
        progressBar.style.width = `${progress}%`;
    }

    hideTransferProgress() {
        document.getElementById('transfer-progress').style.display = 'none';
    }

    updateTransferProgress(data) {
        const progress = (data.transferred_bytes / data.total_bytes) * 100;
        this.showTransferProgress(progress);
        
        const statusElement = document.getElementById('transfer-status');
        statusElement.textContent = `传输进度: ${progress.toFixed(1)}% (${this.formatFileSize(data.transferred_bytes)}/${this.formatFileSize(data.total_bytes)})`;
    }

    handleTransferComplete(data) {
        this.hideTransferProgress();
        
        const message = data.status === 'completed' ? 
            '文件分发完成' : 
            `文件分发失败: ${data.error_message}`;
        
        this.showOperationStatus(message, data.status === 'completed' ? 'success' : 'error');
        
        // 清空文件选择
        document.getElementById('selected-files').innerHTML = '';
        document.getElementById('file-upload').value = '';
        this.selectedFiles = [];
    }
}

// 全局函数
let teacherConsole;

document.addEventListener('DOMContentLoaded', () => {
    teacherConsole = new TeacherConsole();
});

// 网格控制函数
function selectAllClients() {
    teacherConsole.clients.forEach((client, clientId) => {
        if (client.status !== 'offline') {
            teacherConsole.selectedClients.add(clientId);
        }
    });
    
    teacherConsole.updateGridDisplay();
    teacherConsole.updateSelectedClientsDisplay();
}

function clearSelection() {
    teacherConsole.selectedClients.clear();
    teacherConsole.updateGridDisplay();
    teacherConsole.updateSelectedClientsDisplay();
}

function selectOnlineClients() {
    teacherConsole.selectedClients.clear();
    
    teacherConsole.clients.forEach((client, clientId) => {
        if (client.status === 'online') {
            teacherConsole.selectedClients.add(clientId);
        }
    });
    
    teacherConsole.updateGridDisplay();
    teacherConsole.updateSelectedClientsDisplay();
}

function refreshGrid() {
    teacherConsole.loadGridData();
}

// 控制操作函数
function lockScreens() {
    teacherConsole.executeOperation('lock_screen');
}

function unlockScreens() {
    teacherConsole.executeOperation('unlock_screen');
}

function restartClients() {
    if (confirm('确定要重启选中的客户机吗？')) {
        teacherConsole.executeOperation('restart');
    }
}

function shutdownClients() {
    if (confirm('确定要关闭选中的客户机吗？')) {
        teacherConsole.executeOperation('shutdown');
    }
}

function broadcastMessage() {
    const messageInput = document.getElementById('broadcast-message');
    const message = messageInput.value.trim();
    
    if (!message) {
        alert('请输入要发送的消息');
        return;
    }
    
    teacherConsole.executeOperation('send_message', { content: message });
    messageInput.value = '';
}

function handleFileSelect(event) {
    teacherConsole.handleFileSelect(event);
}

function distributeFiles() {
    teacherConsole.distributeFiles();
}