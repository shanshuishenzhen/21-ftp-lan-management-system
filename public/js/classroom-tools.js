// 课堂管理工具模块
class ClassroomTools {
    constructor() {
        this.socket = null;
        this.selectedClients = new Set();
        this.operationHistory = [];
        
        this.initializeEventListeners();
    }

    // 设置Socket连接
    setSocket(socket) {
        this.socket = socket;
        this.setupSocketListeners();
    }

    // 初始化事件监听器
    initializeEventListeners() {
        // 屏幕控制按钮
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('lock-screen-btn')) {
                this.lockScreen();
            } else if (e.target.classList.contains('unlock-screen-btn')) {
                this.unlockScreen();
            } else if (e.target.classList.contains('restart-btn')) {
                this.restartClients();
            } else if (e.target.classList.contains('shutdown-btn')) {
                this.shutdownClients();
            } else if (e.target.classList.contains('send-message-btn')) {
                this.showMessageDialog();
            } else if (e.target.classList.contains('take-screenshot-btn')) {
                this.takeScreenshot();
            } else if (e.target.classList.contains('remote-control-btn')) {
                this.startRemoteControl();
            } else if (e.target.classList.contains('monitor-screen-btn')) {
                this.toggleScreenMonitoring();
            }
        });

        // 快捷键支持
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey) {
                switch (e.key) {
                    case 'l':
                        e.preventDefault();
                        this.lockScreen();
                        break;
                    case 'u':
                        e.preventDefault();
                        this.unlockScreen();
                        break;
                    case 'm':
                        e.preventDefault();
                        this.showMessageDialog();
                        break;
                    case 'a':
                        e.preventDefault();
                        this.selectAllClients();
                        break;
                }
            }
        });
    }

    // 设置Socket事件监听
    setupSocketListeners() {
        if (!this.socket) return;

        // 操作结果
        this.socket.on('operation:result', (data) => {
            this.handleOperationResult(data);
        });

        // 操作错误
        this.socket.on('operation:error', (data) => {
            this.handleOperationError(data);
        });

        // 屏幕截图更新
        this.socket.on('client:screen_update', (data) => {
            this.handleScreenUpdate(data);
        });

        // 消息发送结果
        this.socket.on('message:sent', (data) => {
            this.handleMessageSent(data);
        });

        // 消息发送错误
        this.socket.on('message:error', (data) => {
            this.handleMessageError(data);
        });
    }

    // 锁定屏幕
    async lockScreen() {
        const selectedClients = this.getSelectedClients();
        if (selectedClients.length === 0) {
            this.showNotification('请先选择要锁定的客户机', 'warning');
            return;
        }

        const operation = {
            operation_type: 'lock_screen',
            target_clients: selectedClients,
            parameters: {
                message: '屏幕已被教师锁定',
                allow_unlock: false
            }
        };

        await this.executeOperation(operation);
    }

    // 解锁屏幕
    async unlockScreen() {
        const selectedClients = this.getSelectedClients();
        if (selectedClients.length === 0) {
            this.showNotification('请先选择要解锁的客户机', 'warning');
            return;
        }

        const operation = {
            operation_type: 'unlock_screen',
            target_clients: selectedClients,
            parameters: {}
        };

        await this.executeOperation(operation);
    }

    // 重启客户机
    async restartClients() {
        const selectedClients = this.getSelectedClients();
        if (selectedClients.length === 0) {
            this.showNotification('请先选择要重启的客户机', 'warning');
            return;
        }

        const confirmed = await this.showConfirmDialog(
            '确认重启',
            `确定要重启选中的 ${selectedClients.length} 台客户机吗？`
        );

        if (!confirmed) return;

        const operation = {
            operation_type: 'restart',
            target_clients: selectedClients,
            parameters: {
                delay: 5, // 5秒延迟
                message: '系统将在5秒后重启'
            }
        };

        await this.executeOperation(operation);
    }

    // 关机客户机
    async shutdownClients() {
        const selectedClients = this.getSelectedClients();
        if (selectedClients.length === 0) {
            this.showNotification('请先选择要关机的客户机', 'warning');
            return;
        }

        const confirmed = await this.showConfirmDialog(
            '确认关机',
            `确定要关闭选中的 ${selectedClients.length} 台客户机吗？`
        );

        if (!confirmed) return;

        const operation = {
            operation_type: 'shutdown',
            target_clients: selectedClients,
            parameters: {
                delay: 10, // 10秒延迟
                message: '系统将在10秒后关机'
            }
        };

        await this.executeOperation(operation);
    }

    // 显示消息对话框
    showMessageDialog() {
        const selectedClients = this.getSelectedClients();
        if (selectedClients.length === 0) {
            this.showNotification('请先选择要发送消息的客户机', 'warning');
            return;
        }

        const dialog = document.createElement('div');
        dialog.className = 'message-dialog';
        dialog.innerHTML = `
            <div class="dialog-overlay">
                <div class="dialog-content">
                    <div class="dialog-header">
                        <h3>发送消息</h3>
                        <button class="close-dialog">&times;</button>
                    </div>
                    <div class="dialog-body">
                        <div class="target-info">
                            <p>目标客户机: ${selectedClients.length} 台</p>
                        </div>
                        <div class="message-settings">
                            <div class="setting-group">
                                <label for="message-type">消息类型:</label>
                                <select id="message-type">
                                    <option value="info">信息</option>
                                    <option value="warning">警告</option>
                                    <option value="error">错误</option>
                                    <option value="success">成功</option>
                                </select>
                            </div>
                            <div class="setting-group">
                                <label for="message-title">消息标题:</label>
                                <input type="text" id="message-title" placeholder="请输入消息标题">
                            </div>
                            <div class="setting-group">
                                <label for="message-content">消息内容:</label>
                                <textarea id="message-content" rows="4" placeholder="请输入消息内容"></textarea>
                            </div>
                            <div class="setting-group">
                                <label>
                                    <input type="checkbox" id="require-response"> 需要学生确认
                                </label>
                            </div>
                            <div class="setting-group">
                                <label>
                                    <input type="checkbox" id="modal-message"> 模态显示（阻止其他操作）
                                </label>
                            </div>
                        </div>
                    </div>
                    <div class="dialog-footer">
                        <button class="btn btn-secondary cancel-message">取消</button>
                        <button class="btn btn-primary send-message">发送消息</button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(dialog);

        // 绑定事件
        dialog.querySelector('.close-dialog').addEventListener('click', () => {
            document.body.removeChild(dialog);
        });

        dialog.querySelector('.cancel-message').addEventListener('click', () => {
            document.body.removeChild(dialog);
        });

        dialog.querySelector('.send-message').addEventListener('click', () => {
            const messageType = dialog.querySelector('#message-type').value;
            const title = dialog.querySelector('#message-title').value;
            const content = dialog.querySelector('#message-content').value;
            const requireResponse = dialog.querySelector('#require-response').checked;
            const modalMessage = dialog.querySelector('#modal-message').checked;

            if (!content.trim()) {
                this.showNotification('请输入消息内容', 'warning');
                return;
            }

            this.sendMessage({
                type: messageType,
                title: title || '教师消息',
                content: content,
                require_response: requireResponse,
                modal: modalMessage,
                target_clients: selectedClients
            });

            document.body.removeChild(dialog);
        });

        // 点击遮罩关闭
        dialog.querySelector('.dialog-overlay').addEventListener('click', (e) => {
            if (e.target === dialog.querySelector('.dialog-overlay')) {
                document.body.removeChild(dialog);
            }
        });

        // 聚焦到内容输入框
        dialog.querySelector('#message-content').focus();
    }

    // 发送消息
    async sendMessage(messageData) {
        try {
            if (this.socket) {
                this.socket.emit('message:broadcast', {
                    from_user_id: localStorage.getItem('userId') || 'teacher',
                    content: JSON.stringify({
                        title: messageData.title,
                        content: messageData.content,
                        require_response: messageData.require_response,
                        modal: messageData.modal
                    }),
                    message_type: messageData.type,
                    target_clients: messageData.target_clients
                });
            }
        } catch (error) {
            console.error('发送消息失败:', error);
            this.showNotification('发送消息失败', 'error');
        }
    }

    // 截取屏幕
    async takeScreenshot() {
        const selectedClients = this.getSelectedClients();
        if (selectedClients.length === 0) {
            this.showNotification('请先选择要截屏的客户机', 'warning');
            return;
        }

        const operation = {
            operation_type: 'take_screenshot',
            target_clients: selectedClients,
            parameters: {
                quality: 80,
                format: 'jpeg'
            }
        };

        await this.executeOperation(operation);
    }

    // 开始远程控制
    async startRemoteControl() {
        const selectedClients = this.getSelectedClients();
        if (selectedClients.length !== 1) {
            this.showNotification('远程控制只能选择一台客户机', 'warning');
            return;
        }

        const clientId = selectedClients[0];
        
        // 打开远程控制窗口
        const remoteWindow = window.open(
            `/remote-control.html?client=${clientId}`,
            'remote-control',
            'width=1024,height=768,resizable=yes,scrollbars=yes'
        );

        if (remoteWindow) {
            this.showNotification('远程控制窗口已打开', 'success');
        } else {
            this.showNotification('无法打开远程控制窗口，请检查浏览器弹窗设置', 'error');
        }
    }

    // 切换屏幕监控
    async toggleScreenMonitoring() {
        const selectedClients = this.getSelectedClients();
        if (selectedClients.length === 0) {
            this.showNotification('请先选择要监控的客户机', 'warning');
            return;
        }

        const operation = {
            operation_type: 'toggle_screen_monitoring',
            target_clients: selectedClients,
            parameters: {
                interval: 5000, // 5秒更新一次
                quality: 60
            }
        };

        await this.executeOperation(operation);
    }

    // 执行操作
    async executeOperation(operation) {
        try {
            if (this.socket) {
                this.socket.emit('teacher:operation', operation);
                
                // 添加到操作历史
                this.operationHistory.push({
                    ...operation,
                    timestamp: Date.now(),
                    status: 'pending'
                });

                this.showNotification(`正在执行操作: ${this.getOperationName(operation.operation_type)}`, 'info');
            }
        } catch (error) {
            console.error('执行操作失败:', error);
            this.showNotification('执行操作失败', 'error');
        }
    }

    // 处理操作结果
    handleOperationResult(data) {
        const operationName = this.getOperationName(data.operation_type);
        
        if (data.success) {
            this.showNotification(`${operationName} 执行成功: ${data.message}`, 'success');
        } else {
            this.showNotification(`${operationName} 执行失败: ${data.message}`, 'error');
        }

        // 更新操作历史
        const historyItem = this.operationHistory.find(item => item.operation_id === data.operation_id);
        if (historyItem) {
            historyItem.status = data.success ? 'completed' : 'failed';
            historyItem.result = data.message;
        }
    }

    // 处理操作错误
    handleOperationError(data) {
        this.showNotification(`操作失败: ${data.error}`, 'error');
    }

    // 处理屏幕更新
    handleScreenUpdate(data) {
        const gridCell = document.querySelector(`[data-client-id="${data.client_id}"]`);
        if (gridCell) {
            // 更新屏幕缩略图
            let thumbnail = gridCell.querySelector('.screen-thumbnail');
            if (!thumbnail) {
                thumbnail = document.createElement('div');
                thumbnail.className = 'screen-thumbnail';
                gridCell.appendChild(thumbnail);
            }
            
            if (data.thumbnail_data) {
                thumbnail.style.backgroundImage = `url(data:image/jpeg;base64,${data.thumbnail_data})`;
                thumbnail.style.backgroundSize = 'cover';
                thumbnail.style.backgroundPosition = 'center';
            }
        }
    }

    // 处理消息发送结果
    handleMessageSent(data) {
        if (data.success) {
            this.showNotification('消息发送成功', 'success');
        }
    }

    // 处理消息发送错误
    handleMessageError(data) {
        this.showNotification(`消息发送失败: ${data.error}`, 'error');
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

    // 选择所有客户机
    selectAllClients() {
        const checkboxes = document.querySelectorAll('.client-checkbox');
        const allSelected = Array.from(checkboxes).every(cb => cb.checked);
        
        checkboxes.forEach(checkbox => {
            checkbox.checked = !allSelected;
        });

        this.updateSelectedCount();
    }

    // 更新选中数量显示
    updateSelectedCount() {
        const selectedCount = document.querySelectorAll('.client-checkbox:checked').length;
        const countElement = document.getElementById('selected-count');
        if (countElement) {
            countElement.textContent = selectedCount;
        }
    }

    // 获取操作名称
    getOperationName(operationType) {
        const operationNames = {
            'lock_screen': '锁定屏幕',
            'unlock_screen': '解锁屏幕',
            'restart': '重启',
            'shutdown': '关机',
            'take_screenshot': '截屏',
            'toggle_screen_monitoring': '屏幕监控',
            'send_message': '发送消息'
        };
        return operationNames[operationType] || operationType;
    }

    // 显示确认对话框
    showConfirmDialog(title, message) {
        return new Promise((resolve) => {
            const dialog = document.createElement('div');
            dialog.className = 'confirm-dialog';
            dialog.innerHTML = `
                <div class="dialog-overlay">
                    <div class="dialog-content">
                        <div class="dialog-header">
                            <h3>${title}</h3>
                        </div>
                        <div class="dialog-body">
                            <p>${message}</p>
                        </div>
                        <div class="dialog-footer">
                            <button class="btn btn-secondary cancel-confirm">取消</button>
                            <button class="btn btn-danger confirm-action">确认</button>
                        </div>
                    </div>
                </div>
            `;

            document.body.appendChild(dialog);

            dialog.querySelector('.cancel-confirm').addEventListener('click', () => {
                document.body.removeChild(dialog);
                resolve(false);
            });

            dialog.querySelector('.confirm-action').addEventListener('click', () => {
                document.body.removeChild(dialog);
                resolve(true);
            });

            dialog.querySelector('.dialog-overlay').addEventListener('click', (e) => {
                if (e.target === dialog.querySelector('.dialog-overlay')) {
                    document.body.removeChild(dialog);
                    resolve(false);
                }
            });
        });
    }

    // 显示通知
    showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <span class="notification-message">${message}</span>
            <button class="notification-close">&times;</button>
        `;

        document.body.appendChild(notification);

        notification.querySelector('.notification-close').addEventListener('click', () => {
            document.body.removeChild(notification);
        });

        setTimeout(() => {
            if (document.body.contains(notification)) {
                document.body.removeChild(notification);
            }
        }, 5000);
    }

    // 获取操作历史
    getOperationHistory() {
        return this.operationHistory;
    }

    // 清理操作历史
    clearOperationHistory() {
        this.operationHistory = [];
    }
}

// 导出课堂管理工具
window.ClassroomTools = ClassroomTools;