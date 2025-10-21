// 文件传输管理模块
class FileTransferManager {
    constructor() {
        this.socket = null;
        this.activeTransfers = new Map();
        this.transferQueue = [];
        this.maxConcurrentTransfers = 3;
        this.currentTransfers = 0;
        
        this.initializeEventListeners();
    }

    // 初始化事件监听器
    initializeEventListeners() {
        // 文件拖拽事件
        document.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.stopPropagation();
        });

        document.addEventListener('drop', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.handleFileDrop(e);
        });

        // 文件选择事件
        const fileInput = document.getElementById('file-input');
        if (fileInput) {
            fileInput.addEventListener('change', (e) => {
                this.handleFileSelect(e.target.files);
            });
        }

        // 传输控制按钮事件
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('cancel-transfer')) {
                const taskId = e.target.dataset.taskId;
                this.cancelTransfer(taskId);
            } else if (e.target.classList.contains('retry-transfer')) {
                const taskId = e.target.dataset.taskId;
                this.retryTransfer(taskId);
            }
        });
    }

    // 设置Socket连接
    setSocket(socket) {
        this.socket = socket;
        this.setupSocketListeners();
    }

    // 设置Socket事件监听
    setupSocketListeners() {
        if (!this.socket) return;

        // 文件传输开始
        this.socket.on('file:transfer_start', (data) => {
            this.handleTransferStart(data);
        });

        // 文件传输进度
        this.socket.on('file:transfer_progress', (data) => {
            this.handleTransferProgress(data);
        });

        // 文件传输完成
        this.socket.on('file:transfer_complete', (data) => {
            this.handleTransferComplete(data);
        });

        // 文件传输错误
        this.socket.on('file:transfer_error', (data) => {
            this.handleTransferError(data);
        });
    }

    // 处理文件拖拽
    handleFileDrop(event) {
        const files = Array.from(event.dataTransfer.files);
        this.handleFileSelect(files);
    }

    // 处理文件选择
    handleFileSelect(files) {
        if (!files || files.length === 0) return;

        const selectedClients = this.getSelectedClients();
        if (selectedClients.length === 0) {
            this.showNotification('请先选择目标客户机', 'warning');
            return;
        }

        // 显示文件传输对话框
        this.showFileTransferDialog(files, selectedClients);
    }

    // 获取选中的客户机
    getSelectedClients() {
        const selectedClients = [];
        const checkboxes = document.querySelectorAll('.client-checkbox:checked');
        
        checkboxes.forEach(checkbox => {
            selectedClients.push({
                id: checkbox.value,
                name: checkbox.dataset.clientName,
                ip: checkbox.dataset.clientIp
            });
        });

        return selectedClients;
    }

    // 显示文件传输对话框
    showFileTransferDialog(files, targetClients) {
        const dialog = document.createElement('div');
        dialog.className = 'file-transfer-dialog';
        dialog.innerHTML = `
            <div class="dialog-overlay">
                <div class="dialog-content">
                    <div class="dialog-header">
                        <h3>文件传输设置</h3>
                        <button class="close-dialog">&times;</button>
                    </div>
                    <div class="dialog-body">
                        <div class="transfer-info">
                            <h4>传输文件 (${files.length} 个)</h4>
                            <div class="file-list">
                                ${Array.from(files).map(file => `
                                    <div class="file-item">
                                        <span class="file-name">${file.name}</span>
                                        <span class="file-size">${this.formatFileSize(file.size)}</span>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                        <div class="target-info">
                            <h4>目标客户机 (${targetClients.length} 个)</h4>
                            <div class="client-list">
                                ${targetClients.map(client => `
                                    <div class="client-item">
                                        <span class="client-name">${client.name}</span>
                                        <span class="client-ip">${client.ip}</span>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                        <div class="transfer-settings">
                            <div class="setting-group">
                                <label for="target-path">目标路径:</label>
                                <input type="text" id="target-path" value="/downloads" placeholder="目标保存路径">
                            </div>
                            <div class="setting-group">
                                <label for="transfer-description">传输描述:</label>
                                <input type="text" id="transfer-description" placeholder="可选的传输描述">
                            </div>
                        </div>
                    </div>
                    <div class="dialog-footer">
                        <button class="btn btn-secondary cancel-transfer-dialog">取消</button>
                        <button class="btn btn-primary start-transfer">开始传输</button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(dialog);

        // 绑定对话框事件
        dialog.querySelector('.close-dialog').addEventListener('click', () => {
            document.body.removeChild(dialog);
        });

        dialog.querySelector('.cancel-transfer-dialog').addEventListener('click', () => {
            document.body.removeChild(dialog);
        });

        dialog.querySelector('.start-transfer').addEventListener('click', () => {
            const targetPath = dialog.querySelector('#target-path').value;
            const description = dialog.querySelector('#transfer-description').value;
            
            this.startFileTransfer(files, targetClients, targetPath, description);
            document.body.removeChild(dialog);
        });

        // 点击遮罩关闭对话框
        dialog.querySelector('.dialog-overlay').addEventListener('click', (e) => {
            if (e.target === dialog.querySelector('.dialog-overlay')) {
                document.body.removeChild(dialog);
            }
        });
    }

    // 开始文件传输
    async startFileTransfer(files, targetClients, targetPath, description) {
        try {
            const fileData = await Promise.all(
                Array.from(files).map(async (file) => ({
                    file_name: file.name,
                    file_size: file.size,
                    file_path: await this.uploadFileToServer(file)
                }))
            );

            const transferData = {
                files: fileData,
                target_clients: targetClients.map(client => client.id),
                target_path: targetPath || '/downloads',
                description: description || ''
            };

            // 发送传输请求到服务器
            const response = await fetch('/api/v1/classroom/file-transfer', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify(transferData)
            });

            const result = await response.json();

            if (result.success) {
                this.showNotification('文件传输任务已创建', 'success');
                this.addTransferToQueue(result.data);
            } else {
                this.showNotification(`传输失败: ${result.error}`, 'error');
            }
        } catch (error) {
            console.error('文件传输失败:', error);
            this.showNotification('文件传输失败', 'error');
        }
    }

    // 上传文件到服务器
    async uploadFileToServer(file) {
        return new Promise((resolve, reject) => {
            const formData = new FormData();
            formData.append('file', file);

            const xhr = new XMLHttpRequest();
            
            xhr.upload.addEventListener('progress', (e) => {
                if (e.lengthComputable) {
                    const percentComplete = (e.loaded / e.total) * 100;
                    console.log(`上传进度: ${percentComplete.toFixed(2)}%`);
                }
            });

            xhr.addEventListener('load', () => {
                if (xhr.status === 200) {
                    const response = JSON.parse(xhr.responseText);
                    resolve(response.file_path);
                } else {
                    reject(new Error('文件上传失败'));
                }
            });

            xhr.addEventListener('error', () => {
                reject(new Error('文件上传失败'));
            });

            xhr.open('POST', '/api/v1/files/upload');
            xhr.setRequestHeader('Authorization', `Bearer ${localStorage.getItem('token')}`);
            xhr.send(formData);
        });
    }

    // 添加传输到队列
    addTransferToQueue(transferTasks) {
        if (Array.isArray(transferTasks)) {
            transferTasks.forEach(task => {
                this.transferQueue.push(task);
                this.activeTransfers.set(task.id, {
                    ...task,
                    progress: 0,
                    status: 'pending',
                    startTime: Date.now()
                });
            });
        } else {
            this.transferQueue.push(transferTasks);
            this.activeTransfers.set(transferTasks.id, {
                ...transferTasks,
                progress: 0,
                status: 'pending',
                startTime: Date.now()
            });
        }

        this.updateTransferDisplay();
        this.processTransferQueue();
    }

    // 处理传输队列
    processTransferQueue() {
        while (this.currentTransfers < this.maxConcurrentTransfers && this.transferQueue.length > 0) {
            const task = this.transferQueue.shift();
            this.startTransferTask(task);
        }
    }

    // 开始传输任务
    startTransferTask(task) {
        this.currentTransfers++;
        
        const transfer = this.activeTransfers.get(task.id);
        if (transfer) {
            transfer.status = 'in_progress';
            transfer.startTime = Date.now();
        }

        // 通过Socket发送传输开始信号
        if (this.socket) {
            this.socket.emit('file:transfer_start', {
                task_id: task.id,
                file_path: task.file_path,
                target_path: task.target_path,
                file_size: task.file_size
            });
        }

        this.updateTransferDisplay();
    }

    // 处理传输开始
    handleTransferStart(data) {
        const transfer = this.activeTransfers.get(data.task_id);
        if (transfer) {
            transfer.status = 'in_progress';
            transfer.startTime = Date.now();
            this.updateTransferDisplay();
        }
    }

    // 处理传输进度
    handleTransferProgress(data) {
        const transfer = this.activeTransfers.get(data.task_id);
        if (transfer) {
            transfer.transferred_bytes = data.transferred_bytes;
            transfer.transfer_speed = data.transfer_speed;
            transfer.progress = Math.round((data.transferred_bytes / transfer.file_size) * 100);
            this.updateTransferDisplay();
        }
    }

    // 处理传输完成
    handleTransferComplete(data) {
        const transfer = this.activeTransfers.get(data.task_id);
        if (transfer) {
            transfer.status = data.status;
            transfer.progress = data.status === 'completed' ? 100 : transfer.progress;
            transfer.error_message = data.error_message;
            transfer.endTime = Date.now();
            
            this.currentTransfers--;
            this.updateTransferDisplay();
            this.processTransferQueue();

            if (data.status === 'completed') {
                this.showNotification(`文件传输完成: ${transfer.file_name}`, 'success');
            } else {
                this.showNotification(`文件传输失败: ${transfer.file_name}`, 'error');
            }
        }
    }

    // 处理传输错误
    handleTransferError(data) {
        const transfer = this.activeTransfers.get(data.task_id);
        if (transfer) {
            transfer.status = 'failed';
            transfer.error_message = data.error_message;
            transfer.endTime = Date.now();
            
            this.currentTransfers--;
            this.updateTransferDisplay();
            this.processTransferQueue();

            this.showNotification(`文件传输失败: ${transfer.file_name}`, 'error');
        }
    }

    // 取消传输
    async cancelTransfer(taskId) {
        try {
            const response = await fetch(`/api/v1/classroom/file-transfer/${taskId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
            });

            const result = await response.json();

            if (result.success) {
                const transfer = this.activeTransfers.get(taskId);
                if (transfer) {
                    transfer.status = 'cancelled';
                    this.currentTransfers--;
                    this.updateTransferDisplay();
                    this.processTransferQueue();
                }
                this.showNotification('传输已取消', 'info');
            } else {
                this.showNotification(`取消失败: ${result.error}`, 'error');
            }
        } catch (error) {
            console.error('取消传输失败:', error);
            this.showNotification('取消传输失败', 'error');
        }
    }

    // 重试传输
    async retryTransfer(taskId) {
        const transfer = this.activeTransfers.get(taskId);
        if (transfer && transfer.status === 'failed') {
            transfer.status = 'pending';
            transfer.progress = 0;
            transfer.error_message = null;
            
            this.transferQueue.unshift(transfer);
            this.updateTransferDisplay();
            this.processTransferQueue();
        }
    }

    // 更新传输显示
    updateTransferDisplay() {
        const transferPanel = document.getElementById('transfer-panel');
        if (!transferPanel) return;

        const transfers = Array.from(this.activeTransfers.values());
        
        transferPanel.innerHTML = `
            <div class="transfer-header">
                <h3>文件传输 (${transfers.length})</h3>
                <div class="transfer-stats">
                    <span class="stat">进行中: ${transfers.filter(t => t.status === 'in_progress').length}</span>
                    <span class="stat">等待中: ${transfers.filter(t => t.status === 'pending').length}</span>
                    <span class="stat">已完成: ${transfers.filter(t => t.status === 'completed').length}</span>
                    <span class="stat">失败: ${transfers.filter(t => t.status === 'failed').length}</span>
                </div>
            </div>
            <div class="transfer-list">
                ${transfers.map(transfer => this.renderTransferItem(transfer)).join('')}
            </div>
        `;
    }

    // 渲染传输项
    renderTransferItem(transfer) {
        const statusClass = `status-${transfer.status}`;
        const progressWidth = transfer.progress || 0;
        const speed = transfer.transfer_speed ? this.formatSpeed(transfer.transfer_speed) : '';
        const elapsed = transfer.startTime ? this.formatDuration(Date.now() - transfer.startTime) : '';

        return `
            <div class="transfer-item ${statusClass}">
                <div class="transfer-info">
                    <div class="file-info">
                        <span class="file-name">${transfer.file_name}</span>
                        <span class="file-size">${this.formatFileSize(transfer.file_size)}</span>
                    </div>
                    <div class="transfer-details">
                        <span class="status">${this.getStatusText(transfer.status)}</span>
                        ${speed ? `<span class="speed">${speed}</span>` : ''}
                        ${elapsed ? `<span class="elapsed">${elapsed}</span>` : ''}
                    </div>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${progressWidth}%"></div>
                    <span class="progress-text">${progressWidth}%</span>
                </div>
                <div class="transfer-actions">
                    ${transfer.status === 'in_progress' ? 
                        `<button class="btn btn-sm cancel-transfer" data-task-id="${transfer.id}">取消</button>` : 
                        transfer.status === 'failed' ? 
                        `<button class="btn btn-sm retry-transfer" data-task-id="${transfer.id}">重试</button>` : 
                        ''
                    }
                </div>
                ${transfer.error_message ? 
                    `<div class="error-message">${transfer.error_message}</div>` : 
                    ''
                }
            </div>
        `;
    }

    // 获取状态文本
    getStatusText(status) {
        const statusMap = {
            'pending': '等待中',
            'in_progress': '传输中',
            'completed': '已完成',
            'failed': '失败',
            'cancelled': '已取消'
        };
        return statusMap[status] || status;
    }

    // 格式化文件大小
    formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    // 格式化传输速度
    formatSpeed(bytesPerSecond) {
        return this.formatFileSize(bytesPerSecond) + '/s';
    }

    // 格式化持续时间
    formatDuration(milliseconds) {
        const seconds = Math.floor(milliseconds / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);

        if (hours > 0) {
            return `${hours}:${(minutes % 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
        } else if (minutes > 0) {
            return `${minutes}:${(seconds % 60).toString().padStart(2, '0')}`;
        } else {
            return `${seconds}s`;
        }
    }

    // 显示通知
    showNotification(message, type = 'info') {
        // 创建通知元素
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <span class="notification-message">${message}</span>
            <button class="notification-close">&times;</button>
        `;

        // 添加到页面
        document.body.appendChild(notification);

        // 绑定关闭事件
        notification.querySelector('.notification-close').addEventListener('click', () => {
            document.body.removeChild(notification);
        });

        // 自动关闭
        setTimeout(() => {
            if (document.body.contains(notification)) {
                document.body.removeChild(notification);
            }
        }, 5000);
    }

    // 清理已完成的传输
    clearCompletedTransfers() {
        const completedIds = [];
        this.activeTransfers.forEach((transfer, id) => {
            if (transfer.status === 'completed' || transfer.status === 'cancelled') {
                completedIds.push(id);
            }
        });

        completedIds.forEach(id => {
            this.activeTransfers.delete(id);
        });

        this.updateTransferDisplay();
    }

    // 获取传输统计
    getTransferStats() {
        const transfers = Array.from(this.activeTransfers.values());
        return {
            total: transfers.length,
            pending: transfers.filter(t => t.status === 'pending').length,
            in_progress: transfers.filter(t => t.status === 'in_progress').length,
            completed: transfers.filter(t => t.status === 'completed').length,
            failed: transfers.filter(t => t.status === 'failed').length,
            cancelled: transfers.filter(t => t.status === 'cancelled').length
        };
    }
}

// 导出文件传输管理器
window.FileTransferManager = FileTransferManager;