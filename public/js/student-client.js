// 学生机客户端管理类
class StudentClient {
    constructor() {
        this.socket = null;
        this.clientId = null;
        this.isConnected = false;
        this.isLocked = false;
        this.connectTime = null;
        this.heartbeatInterval = null;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.reconnectDelay = 3000;
        
        this.systemInfo = {
            os: navigator.platform,
            browser: this.getBrowserInfo(),
            screen: `${screen.width}x${screen.height}`,
            memory: this.getMemoryInfo(),
            cpu: 0
        };

        this.init();
    }

    // 初始化客户端
    init() {
        this.generateClientId();
        this.updateClientInfo();
        this.connectToServer();
        this.setupEventListeners();
        this.startSystemMonitoring();
        this.addLog('客户端初始化完成', 'success');
    }

    // 生成客户端ID
    generateClientId() {
        const stored = localStorage.getItem('student_client_id');
        if (stored) {
            this.clientId = stored;
        } else {
            this.clientId = `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            localStorage.setItem('student_client_id', this.clientId);
        }
    }

    // 连接到服务器
    connectToServer() {
        try {
            this.updateStatus('connecting', '正在连接服务器...');
            this.addLog('尝试连接到服务器...', 'info');

            this.socket = io({
                transports: ['websocket', 'polling'],
                timeout: 10000,
                reconnection: true,
                reconnectionAttempts: this.maxReconnectAttempts,
                reconnectionDelay: this.reconnectDelay
            });

            this.setupSocketListeners();

        } catch (error) {
            console.error('连接失败:', error);
            this.addLog(`连接失败: ${error.message}`, 'error');
            this.updateStatus('disconnected', '连接失败');
            this.scheduleReconnect();
        }
    }

    // 设置Socket事件监听
    setupSocketListeners() {
        // 连接成功
        this.socket.on('connect', () => {
            this.isConnected = true;
            this.connectTime = new Date();
            this.reconnectAttempts = 0;
            
            this.updateStatus('connected', '已连接到服务器');
            this.addLog('成功连接到服务器', 'success');
            
            // 注册客户端
            this.registerClient();
            
            // 开始心跳
            this.startHeartbeat();
        });

        // 连接断开
        this.socket.on('disconnect', (reason) => {
            this.isConnected = false;
            this.updateStatus('disconnected', '连接已断开');
            this.addLog(`连接断开: ${reason}`, 'warning');
            
            // 停止心跳
            this.stopHeartbeat();
            
            // 如果不是主动断开，尝试重连
            if (reason !== 'io client disconnect') {
                this.scheduleReconnect();
            }
        });

        // 连接错误
        this.socket.on('connect_error', (error) => {
            this.addLog(`连接错误: ${error.message}`, 'error');
            this.updateStatus('disconnected', '连接错误');
        });

        // 注册响应
        this.socket.on('client:registered', (data) => {
            this.addLog('客户端注册成功', 'success');
            this.updateServerStatus('已注册');
        });

        // 接收教师操作
        this.socket.on('teacher:operation', (data) => {
            this.handleTeacherOperation(data);
        });

        // 接收消息
        this.socket.on('message:broadcast', (data) => {
            this.handleMessage(data);
        });

        // 屏幕截图请求
        this.socket.on('client:screenshot_request', () => {
            this.takeScreenshot();
        });

        // 屏幕监控请求
        this.socket.on('client:start_monitoring', (data) => {
            this.startScreenMonitoring(data.interval || 5000);
        });

        // 停止屏幕监控
        this.socket.on('client:stop_monitoring', () => {
            this.stopScreenMonitoring();
        });

        // 文件传输请求
        this.socket.on('file:transfer_request', (data) => {
            this.handleFileTransfer(data);
        });

        // 重连成功
        this.socket.on('reconnect', (attemptNumber) => {
            this.addLog(`重连成功 (尝试 ${attemptNumber} 次)`, 'success');
        });

        // 重连失败
        this.socket.on('reconnect_failed', () => {
            this.addLog('重连失败，请检查网络连接', 'error');
            this.updateStatus('disconnected', '重连失败');
        });
    }

    // 注册客户端
    registerClient() {
        const clientData = {
            client_id: this.clientId,
            client_name: this.getClientName(),
            ip_address: this.getLocalIP(),
            system_info: JSON.stringify(this.systemInfo),
            screen_resolution: `${screen.width}x${screen.height}`,
            user_agent: navigator.userAgent
        };

        this.socket.emit('client:register', clientData);
        this.addLog('发送注册信息', 'info');
    }

    // 处理教师操作
    handleTeacherOperation(data) {
        this.addLog(`收到教师操作: ${data.operation_type}`, 'info');

        switch (data.operation_type) {
            case 'lock_screen':
                this.lockScreen(data.parameters?.message || '屏幕已被教师锁定');
                break;
            case 'unlock_screen':
                this.unlockScreen();
                break;
            case 'restart':
                this.handleRestart(data.parameters);
                break;
            case 'shutdown':
                this.handleShutdown(data.parameters);
                break;
            case 'take_screenshot':
                this.takeScreenshot();
                break;
            case 'toggle_screen_monitoring':
                this.toggleScreenMonitoring(data.parameters);
                break;
            default:
                this.addLog(`未知操作类型: ${data.operation_type}`, 'warning');
        }

        // 发送操作结果
        this.sendOperationResult(data.operation_id, true, '操作执行成功');
    }

    // 处理消息
    handleMessage(data) {
        try {
            const messageContent = JSON.parse(data.content);
            this.showMessage(
                messageContent.title || '教师消息',
                messageContent.content,
                messageContent.require_response || false,
                messageContent.modal || false
            );
            this.addLog(`收到消息: ${messageContent.title}`, 'info');
        } catch (error) {
            this.showMessage('教师消息', data.content, false, false);
            this.addLog(`收到消息: ${data.content}`, 'info');
        }
    }

    // 锁定屏幕
    lockScreen(message) {
        this.isLocked = true;
        const overlay = document.getElementById('screen-lock-overlay');
        const messageText = document.getElementById('lock-message-text');
        
        messageText.textContent = message;
        overlay.classList.add('active');
        
        this.updateStatus('locked', '屏幕已锁定');
        this.addLog('屏幕已锁定', 'warning');
    }

    // 解锁屏幕
    unlockScreen() {
        this.isLocked = false;
        const overlay = document.getElementById('screen-lock-overlay');
        overlay.classList.remove('active');
        
        this.updateStatus('connected', '已连接到服务器');
        this.addLog('屏幕已解锁', 'success');
    }

    // 处理重启
    handleRestart(parameters) {
        const delay = parameters?.delay || 5;
        const message = parameters?.message || `系统将在${delay}秒后重启`;
        
        this.showMessage('系统重启', message, false, true);
        this.addLog(`系统将在${delay}秒后重启`, 'warning');
        
        // 模拟重启倒计时
        let countdown = delay;
        const countdownInterval = setInterval(() => {
            countdown--;
            if (countdown <= 0) {
                clearInterval(countdownInterval);
                this.addLog('系统重启中...', 'warning');
                // 在实际环境中，这里会调用系统重启命令
                setTimeout(() => {
                    window.location.reload();
                }, 2000);
            } else {
                this.addLog(`重启倒计时: ${countdown}秒`, 'warning');
            }
        }, 1000);
    }

    // 处理关机
    handleShutdown(parameters) {
        const delay = parameters?.delay || 10;
        const message = parameters?.message || `系统将在${delay}秒后关机`;
        
        this.showMessage('系统关机', message, false, true);
        this.addLog(`系统将在${delay}秒后关机`, 'warning');
        
        // 模拟关机倒计时
        let countdown = delay;
        const countdownInterval = setInterval(() => {
            countdown--;
            if (countdown <= 0) {
                clearInterval(countdownInterval);
                this.addLog('系统关机中...', 'error');
                // 在实际环境中，这里会调用系统关机命令
                setTimeout(() => {
                    document.body.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100vh;background:#000;color:#fff;font-size:24px;">系统已关机</div>';
                }, 2000);
            } else {
                this.addLog(`关机倒计时: ${countdown}秒`, 'warning');
            }
        }, 1000);
    }

    // 截取屏幕
    async takeScreenshot() {
        try {
            // 在实际环境中，这里会调用屏幕截图API
            // 这里使用canvas模拟截图
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            
            // 模拟截图数据
            const screenshotData = canvas.toDataURL('image/jpeg', 0.8);
            
            this.socket.emit('client:screenshot', {
                client_id: this.clientId,
                screenshot_data: screenshotData.split(',')[1], // 移除data:image/jpeg;base64,前缀
                timestamp: Date.now()
            });
            
            this.addLog('屏幕截图已发送', 'success');
        } catch (error) {
            this.addLog(`截图失败: ${error.message}`, 'error');
        }
    }

    // 开始屏幕监控
    startScreenMonitoring(interval = 5000) {
        this.stopScreenMonitoring(); // 先停止现有监控
        
        this.screenMonitoringInterval = setInterval(() => {
            this.takeScreenshot();
        }, interval);
        
        this.addLog(`开始屏幕监控 (间隔: ${interval}ms)`, 'info');
    }

    // 停止屏幕监控
    stopScreenMonitoring() {
        if (this.screenMonitoringInterval) {
            clearInterval(this.screenMonitoringInterval);
            this.screenMonitoringInterval = null;
            this.addLog('停止屏幕监控', 'info');
        }
    }

    // 切换屏幕监控
    toggleScreenMonitoring(parameters) {
        if (this.screenMonitoringInterval) {
            this.stopScreenMonitoring();
        } else {
            this.startScreenMonitoring(parameters?.interval || 5000);
        }
    }

    // 处理文件传输
    handleFileTransfer(data) {
        this.addLog(`收到文件传输请求: ${data.filename}`, 'info');
        
        // 在实际环境中，这里会处理文件下载和保存
        // 模拟文件传输进度
        let progress = 0;
        const progressInterval = setInterval(() => {
            progress += Math.random() * 20;
            if (progress >= 100) {
                progress = 100;
                clearInterval(progressInterval);
                this.addLog(`文件传输完成: ${data.filename}`, 'success');
                
                // 发送传输完成通知
                this.socket.emit('file:transfer_progress', {
                    task_id: data.task_id,
                    client_id: this.clientId,
                    progress: 100,
                    status: 'completed'
                });
            } else {
                // 发送传输进度
                this.socket.emit('file:transfer_progress', {
                    task_id: data.task_id,
                    client_id: this.clientId,
                    progress: Math.floor(progress),
                    status: 'transferring'
                });
            }
        }, 500);
    }

    // 显示消息
    showMessage(title, content, requireResponse = false, modal = false) {
        const messageDisplay = document.getElementById('message-display');
        const messageTitle = document.getElementById('message-title');
        const messageContent = document.getElementById('message-content');
        const messageActions = document.getElementById('message-actions');

        messageTitle.textContent = title;
        messageContent.textContent = content;
        
        // 清空操作按钮
        messageActions.innerHTML = '';
        
        if (requireResponse) {
            const confirmBtn = document.createElement('button');
            confirmBtn.className = 'btn btn-primary';
            confirmBtn.textContent = '确认';
            confirmBtn.onclick = () => {
                this.hideMessage();
                this.sendMessageResponse(true);
            };
            messageActions.appendChild(confirmBtn);
            
            const cancelBtn = document.createElement('button');
            cancelBtn.className = 'btn btn-secondary';
            cancelBtn.textContent = '取消';
            cancelBtn.onclick = () => {
                this.hideMessage();
                this.sendMessageResponse(false);
            };
            messageActions.appendChild(cancelBtn);
        } else {
            const okBtn = document.createElement('button');
            okBtn.className = 'btn btn-primary';
            okBtn.textContent = '确定';
            okBtn.onclick = () => this.hideMessage();
            messageActions.appendChild(okBtn);
        }

        messageDisplay.classList.add('show');
        
        // 如果不是模态消息，5秒后自动隐藏
        if (!modal && !requireResponse) {
            setTimeout(() => {
                this.hideMessage();
            }, 5000);
        }
    }

    // 隐藏消息
    hideMessage() {
        const messageDisplay = document.getElementById('message-display');
        messageDisplay.classList.remove('show');
    }

    // 发送消息响应
    sendMessageResponse(confirmed) {
        this.socket.emit('message:response', {
            client_id: this.clientId,
            confirmed: confirmed,
            timestamp: Date.now()
        });
    }

    // 发送操作结果
    sendOperationResult(operationId, success, message) {
        this.socket.emit('operation:result', {
            operation_id: operationId,
            client_id: this.clientId,
            success: success,
            message: message,
            timestamp: Date.now()
        });
    }

    // 开始心跳
    startHeartbeat() {
        this.heartbeatInterval = setInterval(() => {
            if (this.socket && this.socket.connected) {
                this.socket.emit('client:heartbeat', {
                    client_id: this.clientId,
                    timestamp: Date.now(),
                    system_info: JSON.stringify(this.systemInfo)
                });
            }
        }, 30000); // 30秒心跳
    }

    // 停止心跳
    stopHeartbeat() {
        if (this.heartbeatInterval) {
            clearInterval(this.heartbeatInterval);
            this.heartbeatInterval = null;
        }
    }

    // 计划重连
    scheduleReconnect() {
        if (this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnectAttempts++;
            const delay = this.reconnectDelay * this.reconnectAttempts;
            
            this.addLog(`${delay/1000}秒后尝试重连 (第${this.reconnectAttempts}次)`, 'warning');
            
            setTimeout(() => {
                this.connectToServer();
            }, delay);
        } else {
            this.addLog('重连次数已达上限，请手动刷新页面', 'error');
        }
    }

    // 设置事件监听器
    setupEventListeners() {
        // 页面卸载时断开连接
        window.addEventListener('beforeunload', () => {
            if (this.socket) {
                this.socket.emit('client:disconnect', {
                    client_id: this.clientId
                });
                this.socket.disconnect();
            }
        });

        // 页面可见性变化
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.addLog('页面隐藏', 'info');
            } else {
                this.addLog('页面显示', 'info');
                // 页面重新显示时检查连接状态
                if (!this.isConnected && this.socket) {
                    this.connectToServer();
                }
            }
        });

        // 网络状态变化
        window.addEventListener('online', () => {
            this.addLog('网络已连接', 'success');
            if (!this.isConnected) {
                this.connectToServer();
            }
        });

        window.addEventListener('offline', () => {
            this.addLog('网络已断开', 'error');
            this.updateStatus('disconnected', '网络断开');
        });
    }

    // 开始系统监控
    startSystemMonitoring() {
        // 更新系统信息
        setInterval(() => {
            this.updateSystemInfo();
        }, 5000);

        // 更新连接时间
        setInterval(() => {
            this.updateConnectTime();
        }, 1000);
    }

    // 更新系统信息
    updateSystemInfo() {
        // 更新内存信息
        if (navigator.deviceMemory) {
            this.systemInfo.memory = `${navigator.deviceMemory}GB`;
        }

        // 模拟CPU使用率
        this.systemInfo.cpu = Math.floor(Math.random() * 30) + 10;

        // 更新显示
        document.getElementById('system-info').textContent = 
            `${this.systemInfo.os} | ${this.systemInfo.browser}`;
        document.getElementById('memory-info').textContent = this.systemInfo.memory;
        document.getElementById('cpu-info').textContent = `${this.systemInfo.cpu}%`;
        document.getElementById('network-info').textContent = 
            this.isConnected ? '已连接' : '未连接';
    }

    // 更新连接时间
    updateConnectTime() {
        if (this.connectTime) {
            const now = new Date();
            const diff = now - this.connectTime;
            const hours = Math.floor(diff / 3600000);
            const minutes = Math.floor((diff % 3600000) / 60000);
            const seconds = Math.floor((diff % 60000) / 1000);
            
            document.getElementById('connect-time').textContent = 
                `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        }
    }

    // 更新客户端信息
    updateClientInfo() {
        document.getElementById('client-name').textContent = this.getClientName();
        document.getElementById('client-ip').textContent = this.getLocalIP();
    }

    // 更新状态
    updateStatus(status, text) {
        const statusElement = document.getElementById('connection-status');
        const statusText = document.getElementById('status-text');
        
        statusElement.className = `status-indicator status-${status}`;
        statusText.textContent = text;
    }

    // 更新服务器状态
    updateServerStatus(status) {
        document.getElementById('server-status').textContent = status;
    }

    // 添加日志
    addLog(message, type = 'info') {
        const log = document.getElementById('connection-log');
        const entry = document.createElement('div');
        entry.className = `log-entry ${type}`;
        
        const timestamp = new Date().toLocaleTimeString();
        entry.textContent = `[${timestamp}] ${message}`;
        
        log.appendChild(entry);
        log.scrollTop = log.scrollHeight;

        // 限制日志条数
        const entries = log.querySelectorAll('.log-entry');
        if (entries.length > 100) {
            entries[0].remove();
        }

        console.log(`[${type.toUpperCase()}] ${message}`);
    }

    // 获取客户端名称
    getClientName() {
        return localStorage.getItem('client_name') || `学生机-${this.clientId.slice(-6)}`;
    }

    // 获取本地IP（模拟）
    getLocalIP() {
        // 在实际环境中，这里会获取真实的本地IP
        return '192.168.1.' + (Math.floor(Math.random() * 200) + 10);
    }

    // 获取浏览器信息
    getBrowserInfo() {
        const ua = navigator.userAgent;
        if (ua.includes('Chrome')) return 'Chrome';
        if (ua.includes('Firefox')) return 'Firefox';
        if (ua.includes('Safari')) return 'Safari';
        if (ua.includes('Edge')) return 'Edge';
        return 'Unknown';
    }

    // 获取内存信息
    getMemoryInfo() {
        if (navigator.deviceMemory) {
            return `${navigator.deviceMemory}GB`;
        }
        return '未知';
    }
}

// 切换连接日志显示
function toggleConnectionLog() {
    const log = document.getElementById('connection-log');
    const button = document.querySelector('.toggle-log');
    
    if (log.classList.contains('show')) {
        log.classList.remove('show');
        button.textContent = '显示连接日志';
    } else {
        log.classList.add('show');
        button.textContent = '隐藏连接日志';
    }
}

// 初始化客户端
document.addEventListener('DOMContentLoaded', () => {
    window.studentClient = new StudentClient();
});