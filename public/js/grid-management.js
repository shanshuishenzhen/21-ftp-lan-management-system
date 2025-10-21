/**
 * 网格管理JavaScript
 * 实现客户机网格的前端交互功能
 */

class GridManager {
    constructor() {
        console.log('GridManager构造函数开始执行...');
        this.socket = null;
        this.gridData = null;
        this.config = {
            rows: 5,
            cols: 5,
            cellSize: 'medium',
            autoAssign: true,
            refreshInterval: 5
        };
        this.clients = new Map();
        this.isConnected = false;
        this.selectedClient = null;
        
        console.log('开始初始化GridManager...');
        this.init();
        console.log('GridManager构造函数执行完成');
    }

    /**
     * 初始化
     */
    init() {
        this.initializeElements();
        this.bindEvents();
        this.connectWebSocket();
        this.loadConfig();
        
        // 延迟加载数据，确保WebSocket有时间连接
        setTimeout(() => {
            if (!this.gridData) {
                console.log('WebSocket连接超时，使用API加载数据');
                this.loadDataFromAPI();
            }
        }, 3000);
    }

    /**
     * 初始化DOM元素
     */
    initializeElements() {
        console.log('初始化DOM元素...');
        
        // 主要元素
        this.gridContainer = document.getElementById('grid-container');
        this.gridContent = document.getElementById('grid-content');
        this.loadingOverlay = document.getElementById('loading-overlay');
        this.emptyState = document.getElementById('empty-state');
        
        // 状态显示
        this.onlineCount = document.getElementById('online-count');
        this.totalCount = document.getElementById('total-count');
        this.usageRate = document.getElementById('usage-rate');
        this.connectionStatus = document.getElementById('connection-status');
        this.statusIndicator = document.getElementById('status-indicator');
        this.statusText = document.getElementById('status-text');
        
        // 按钮
        this.refreshBtn = document.getElementById('refresh-btn');
        this.configBtn = document.getElementById('config-btn');
        this.cleanupBtn = document.getElementById('cleanup-btn');
        
        // 模态框
        this.configModal = document.getElementById('config-modal');
        this.clientModal = document.getElementById('client-modal');
        this.confirmModal = document.getElementById('confirm-modal');
        
        // 通知容器
        this.notificationContainer = document.getElementById('notification-container');
        
        // 检查关键元素是否存在
        const requiredElements = [
            'grid-container', 'grid-content', 'online-count', 'total-count', 
            'usage-rate', 'status-indicator', 'status-text'
        ];
        
        for (const elementId of requiredElements) {
            const element = document.getElementById(elementId);
            if (!element) {
                console.error(`关键元素未找到: ${elementId}`);
            } else {
                console.log(`元素已找到: ${elementId}`);
            }
        }
    }

    /**
     * 绑定事件
     */
    bindEvents() {
        console.log('绑定事件...');
        
        // 工具栏按钮
        if (this.refreshBtn) {
            this.refreshBtn.addEventListener('click', () => this.refreshGrid());
            console.log('刷新按钮事件已绑定');
        }
        if (this.configBtn) {
            this.configBtn.addEventListener('click', () => this.showConfigModal());
            console.log('配置按钮事件已绑定');
        }
        if (this.cleanupBtn) {
            this.cleanupBtn.addEventListener('click', () => this.cleanupOfflineClients());
            console.log('清理按钮事件已绑定');
        }
        
        // 配置模态框
        document.getElementById('config-modal-close').addEventListener('click', () => this.hideConfigModal());
        document.getElementById('config-cancel').addEventListener('click', () => this.hideConfigModal());
        document.getElementById('config-save').addEventListener('click', () => this.saveConfig());
        
        // 客户机详情模态框
        document.getElementById('client-modal-close').addEventListener('click', () => this.hideClientModal());
        document.getElementById('client-close').addEventListener('click', () => this.hideClientModal());
        document.getElementById('client-disconnect').addEventListener('click', () => this.disconnectClient());
        
        // 确认对话框
        document.getElementById('confirm-modal-close').addEventListener('click', () => this.hideConfirmModal());
        document.getElementById('confirm-cancel').addEventListener('click', () => this.hideConfirmModal());
        document.getElementById('confirm-ok').addEventListener('click', () => this.confirmAction());
        
        // 点击模态框背景关闭
        [this.configModal, this.clientModal, this.confirmModal].forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    this.hideModal(modal);
                }
            });
        });
        
        // 键盘事件
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.hideAllModals();
            }
        });
    }

    /**
     * 连接WebSocket
     */
    connectWebSocket() {
        try {
            this.updateConnectionStatus('connecting', '连接中...');
            
            this.socket = io('/grid', {
                transports: ['websocket', 'polling']
            });

            this.socket.on('connect', () => {
                console.log('WebSocket连接成功');
                this.isConnected = true;
                this.updateConnectionStatus('connected', '已连接');
                this.socket.emit('grid:subscribe');
                this.requestInitialData();
            });

            this.socket.on('disconnect', (reason) => {
                console.log('WebSocket断开连接:', reason);
                this.isConnected = false;
                this.updateConnectionStatus('disconnected', '连接断开');
            });

            this.socket.on('connect_error', (error) => {
                console.error('WebSocket连接错误:', error);
                this.updateConnectionStatus('disconnected', '连接失败');
                this.showNotification('连接失败', '无法连接到服务器', 'error');
            });

            // 网格事件
            this.socket.on('grid:config', (data) => {
                console.log('收到grid:config事件:', data);
                this.handleConfigUpdate(data);
            });

            this.socket.on('grid:data', (data) => {
                console.log('收到grid:data事件:', data);
                this.handleGridDataUpdate(data);
            });

            this.socket.on('grid:stats', (data) => {
                console.log('收到grid:stats事件:', data);
                this.handleStatsUpdate(data);
            });

            this.socket.on('client:connected', (data) => {
                this.handleClientConnected(data);
            });

            this.socket.on('client:disconnected', (data) => {
                this.handleClientDisconnected(data);
            });

            this.socket.on('client:status-changed', (data) => {
                this.handleClientStatusChanged(data);
            });

            this.socket.on('grid:updated', (data) => {
                this.handleGridUpdate(data);
            });

        } catch (error) {
            console.error('WebSocket初始化失败:', error);
            this.updateConnectionStatus('disconnected', '初始化失败');
        }
    }

    /**
     * 请求初始数据
     */
    requestInitialData() {
        console.log('requestInitialData调用，socket:', !!this.socket, 'isConnected:', this.isConnected);
        if (this.socket && this.isConnected) {
            console.log('发送grid:request-data事件');
            this.socket.emit('grid:request-data');
        } else {
            console.log('WebSocket不可用，使用API获取数据');
            this.loadDataFromAPI();
        }
    }

    /**
     * 从API加载数据（备用方法）
     */
    async loadDataFromAPI() {
        try {
            console.log('开始从API加载数据...');
            this.showLoading();
            
            const response = await fetch('/api/v1/grid/data');
            const result = await response.json();
            
            if (result.success) {
                console.log('API数据加载成功:', result.data);
                this.handleGridDataUpdate({ data: result.data, type: 'initial' });
                
                // 同时获取统计数据
                const statsResponse = await fetch('/api/v1/grid/stats');
                const statsResult = await statsResponse.json();
                if (statsResult.success) {
                    this.handleStatsUpdate({ data: statsResult.data, type: 'initial' });
                }
            } else {
                console.error('API返回错误:', result.error);
                this.showNotification('加载失败', result.error || '无法获取网格数据', 'error');
                this.hideLoading();
            }
        } catch (error) {
            console.error('API请求失败:', error);
            this.showNotification('连接失败', '无法连接到服务器', 'error');
            this.hideLoading();
        }
    }

    /**
     * 处理配置更新
     */
    handleConfigUpdate(data) {
        if (data.type === 'initial' || data.type === 'update') {
            this.config = { ...this.config, ...data.data };
            this.applyConfig();
        }
    }

    /**
     * 处理网格数据更新
     */
    handleGridDataUpdate(data) {
        console.log('handleGridDataUpdate调用，数据:', data);
        
        // 处理不同的数据格式
        let gridData = null;
        if (data && data.data) {
            gridData = data.data;
        } else if (data && data.config && data.cells) {
            gridData = data;
        } else {
            console.error('无效的网格数据格式:', data);
            return;
        }
        
        this.gridData = gridData;
        console.log('设置网格数据:', this.gridData);
        this.renderGrid();
        this.hideLoading();
    }

    /**
     * 处理统计信息更新
     */
    handleStatsUpdate(data) {
        if (data.type === 'initial' || data.type === 'update') {
            this.updateStats(data.data);
        }
    }

    /**
     * 处理客户机连接
     */
    handleClientConnected(data) {
        const client = data.data;
        this.clients.set(client.id, client);
        this.showNotification('客户机连接', `${client.ipAddress} 已连接`, 'success');
        this.refreshGrid();
    }

    /**
     * 处理客户机断开连接
     */
    handleClientDisconnected(data) {
        const clientId = data.data.clientId;
        const client = this.clients.get(clientId);
        if (client) {
            this.showNotification('客户机断开', `${client.ipAddress} 已断开连接`, 'warning');
            this.clients.delete(clientId);
        }
        this.refreshGrid();
    }

    /**
     * 处理客户机状态变化
     */
    handleClientStatusChanged(data) {
        const { clientId, status } = data.data;
        const client = this.clients.get(clientId);
        if (client) {
            client.status = status;
            this.updateClientCell(clientId, client);
        }
    }

    /**
     * 处理网格更新
     */
    handleGridUpdate(data) {
        this.gridData = data.data;
        this.renderGrid();
    }

    /**
     * 应用配置
     */
    applyConfig() {
        // 更新网格尺寸
        this.gridContent.className = `grid-content size-${this.config.cellSize}`;
        
        // 设置网格模板
        const { rows, cols } = this.config;
        this.gridContent.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
        this.gridContent.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
        
        // 重新渲染网格
        this.renderGrid();
    }

    /**
     * 渲染网格
     */
    renderGrid() {
        console.log('renderGrid调用，gridData:', this.gridData);
        
        if (!this.gridData) {
            console.log('没有网格数据，显示加载状态');
            this.showLoading();
            return;
        }
        
        if (!this.gridData.config) {
            console.error('网格数据缺少config:', this.gridData);
            this.showNotification('数据错误', '网格配置数据缺失', 'error');
            return;
        }
        
        if (!this.gridData.cells) {
            console.error('网格数据缺少cells:', this.gridData);
            this.showNotification('数据错误', '网格单元格数据缺失', 'error');
            return;
        }

        const { config, cells } = this.gridData;
        console.log('网格配置:', config);
        console.log('网格单元格数据:', cells);
        
        this.gridContent.innerHTML = '';

        // 创建网格单元格
        let cellCount = 0;
        for (let row = 0; row < config.rows; row++) {
            for (let col = 0; col < config.cols; col++) {
                const cell = cells[row] && cells[row][col];
                const cellElement = this.createCellElement(cell, row, col);
                this.gridContent.appendChild(cellElement);
                cellCount++;
            }
        }
        
        console.log(`创建了${cellCount}个单元格`);

        // 检查是否有客户机占用单元格
        let hasClients = false;
        if (cells && cells.length > 0) {
            for (let row = 0; row < cells.length; row++) {
                for (let col = 0; col < cells[row].length; col++) {
                    const cell = cells[row][col];
                    if (cell && !cell.isEmpty && cell.clientData) {
                        hasClients = true;
                        break;
                    }
                }
                if (hasClients) break;
            }
        }
        
        console.log('检查单元格中是否有客户机:', hasClients);
        this.emptyState.style.display = hasClients ? 'none' : 'block';
    }

    /**
     * 创建单元格元素
     */
    createCellElement(cell, row, col) {
        try {
            console.log(`创建单元格 [${row},${col}]:`, cell);
            
            const cellDiv = document.createElement('div');
            cellDiv.className = 'client-cell';
            cellDiv.dataset.row = row;
            cellDiv.dataset.col = col;

            if (!cell || cell.isEmpty) {
                // 空单元格
                cellDiv.classList.add('empty');
                cellDiv.innerHTML = `
                    <div class="empty-cell-content">
                        <div class="empty-cell-icon">+</div>
                    </div>
                `;
                console.log(`创建空单元格 [${row},${col}]`);
            } else {
                // 有客户机的单元格
                const client = cell.clientData;
                console.log(`创建客户机单元格 [${row},${col}]:`, client);
                
                if (!client) {
                    console.error(`单元格 [${row},${col}] 没有客户机数据`);
                    // 回退到空单元格
                    cellDiv.classList.add('empty');
                    cellDiv.innerHTML = `
                        <div class="empty-cell-content">
                            <div class="empty-cell-icon">?</div>
                        </div>
                    `;
                    return cellDiv;
                }
                
                cellDiv.classList.add(`status-${client.status || 'unknown'}`);
                cellDiv.dataset.clientId = client.id;
                
                cellDiv.innerHTML = `
                    <div class="status-indicator-dot ${client.status || 'unknown'}"></div>
                    <div class="client-info">
                        <div class="client-ip">${client.ipAddress || 'Unknown'}</div>
                        <div class="client-status">${this.getStatusText(client.status || 'unknown')}</div>
                        ${client.userId ? `<div class="client-user">${client.userId}</div>` : ''}
                    </div>
                `;

                // 添加点击事件
                cellDiv.addEventListener('click', () => {
                    try {
                        console.log('单元格被点击，客户机:', client);
                        this.showClientDetails(client);
                    } catch (error) {
                        console.error('点击事件处理出错:', error);
                    }
                });

                // 添加工具提示
                this.addTooltip(cellDiv, client);
            }

            return cellDiv;
        } catch (error) {
            console.error(`创建单元格 [${row},${col}] 时出错:`, error);
            // 创建错误单元格
            const errorDiv = document.createElement('div');
            errorDiv.className = 'client-cell error';
            errorDiv.innerHTML = `
                <div class="error-cell-content">
                    <div class="error-cell-icon">!</div>
                    <div class="error-cell-text">错误</div>
                </div>
            `;
            return errorDiv;
        }
    }

    /**
     * 更新客户机单元格
     */
    updateClientCell(clientId, client) {
        const cellElement = this.gridContent.querySelector(`[data-client-id="${clientId}"]`);
        if (cellElement) {
            // 更新状态类
            cellElement.className = `client-cell status-${client.status}`;
            
            // 更新状态指示器
            const statusDot = cellElement.querySelector('.status-indicator-dot');
            if (statusDot) {
                statusDot.className = `status-indicator-dot ${client.status}`;
            }
            
            // 更新状态文本
            const statusText = cellElement.querySelector('.client-status');
            if (statusText) {
                statusText.textContent = this.getStatusText(client.status);
            }
        }
    }

    /**
     * 获取状态文本
     */
    getStatusText(status) {
        const statusMap = {
            'online': '在线',
            'offline': '离线',
            'connecting': '连接中',
            'idle': '空闲',
            'transferring': '传输中'
        };
        return statusMap[status] || status;
    }

    /**
     * 添加工具提示
     */
    addTooltip(element, client) {
        try {
            const tooltip = document.createElement('div');
            tooltip.className = 'tooltiptext';
            
            const connectedAt = client.connectedAt ? new Date(client.connectedAt).toLocaleString() : '未知';
            const lastSeen = client.lastSeen ? new Date(client.lastSeen).toLocaleString() : '未知';
            
            tooltip.innerHTML = `
                <strong>${client.ipAddress || '未知IP'}</strong><br>
                状态: ${this.getStatusText(client.status || 'unknown')}<br>
                ${client.userId ? `用户: ${client.userId}<br>` : ''}
                ${client.hostname ? `主机: ${client.hostname}<br>` : ''}
                连接时间: ${connectedAt}<br>
                最后活动: ${lastSeen}
            `;
            
            element.classList.add('tooltip');
            element.appendChild(tooltip);
        } catch (error) {
            console.error('添加工具提示时出错:', error);
        }
    }

    /**
     * 更新统计信息
     */
    updateStats(stats) {
        this.onlineCount.textContent = stats.clientsByStatus?.online || 0;
        this.totalCount.textContent = stats.totalClients || 0;
        this.usageRate.textContent = `${Math.round(stats.occupancyRate || 0)}%`;
    }

    /**
     * 更新连接状态
     */
    updateConnectionStatus(status, text) {
        console.log(`更新连接状态: ${status} - ${text}`);
        if (this.statusIndicator) {
            this.statusIndicator.className = `status-indicator ${status}`;
        }
        if (this.statusText) {
            this.statusText.textContent = text;
        }
    }

    /**
     * 显示加载状态
     */
    showLoading() {
        this.loadingOverlay.style.display = 'flex';
    }

    /**
     * 隐藏加载状态
     */
    hideLoading() {
        this.loadingOverlay.style.display = 'none';
    }

    /**
     * 刷新网格
     */
    refreshGrid() {
        this.showLoading();
        this.requestInitialData();
    }

    /**
     * 显示配置模态框
     */
    showConfigModal() {
        // 填充当前配置
        document.getElementById('grid-rows').value = this.config.rows;
        document.getElementById('grid-cols').value = this.config.cols;
        document.getElementById('cell-size').value = this.config.cellSize;
        document.getElementById('auto-assign').checked = this.config.autoAssign;
        document.getElementById('refresh-interval').value = this.config.refreshInterval;
        
        this.showModal(this.configModal);
    }

    /**
     * 隐藏配置模态框
     */
    hideConfigModal() {
        this.hideModal(this.configModal);
    }

    /**
     * 保存配置
     */
    saveConfig() {
        const formData = new FormData(document.getElementById('config-form'));
        const newConfig = {
            rows: parseInt(formData.get('rows')),
            cols: parseInt(formData.get('cols')),
            cellSize: formData.get('cellSize'),
            autoAssign: formData.has('autoAssign'),
            refreshInterval: parseInt(formData.get('refreshInterval'))
        };

        // 验证配置
        if (newConfig.rows < 1 || newConfig.rows > 20 || 
            newConfig.cols < 1 || newConfig.cols > 20) {
            this.showNotification('配置错误', '行数和列数必须在1-20之间', 'error');
            return;
        }

        if (newConfig.refreshInterval < 1 || newConfig.refreshInterval > 60) {
            this.showNotification('配置错误', '刷新间隔必须在1-60秒之间', 'error');
            return;
        }

        // 发送配置更新
        if (this.socket && this.isConnected) {
            this.socket.emit('config:update', {
                requestId: Date.now(),
                config: newConfig
            });
        }

        this.config = newConfig;
        this.applyConfig();
        this.hideConfigModal();
        this.showNotification('配置已保存', '网格配置已成功更新', 'success');
    }

    /**
     * 显示客户机详情
     */
    showClientDetails(client) {
        this.selectedClient = client;
        
        const detailsContainer = document.getElementById('client-details');
        detailsContainer.innerHTML = `
            <div class="detail-section">
                <h4>基本信息</h4>
                <div class="detail-row">
                    <span class="detail-label">IP地址:</span>
                    <span class="detail-value">${client.ipAddress}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">状态:</span>
                    <span class="detail-value">${this.getStatusText(client.status)}</span>
                </div>
                ${client.userId ? `
                <div class="detail-row">
                    <span class="detail-label">用户:</span>
                    <span class="detail-value">${client.userId}</span>
                </div>
                ` : ''}
                ${client.hostname ? `
                <div class="detail-row">
                    <span class="detail-label">主机名:</span>
                    <span class="detail-value">${client.hostname}</span>
                </div>
                ` : ''}
                ${client.macAddress ? `
                <div class="detail-row">
                    <span class="detail-label">MAC地址:</span>
                    <span class="detail-value">${client.macAddress}</span>
                </div>
                ` : ''}
            </div>
            
            <div class="detail-section">
                <h4>连接信息</h4>
                <div class="detail-row">
                    <span class="detail-label">连接时间:</span>
                    <span class="detail-value">${new Date(client.connectedAt).toLocaleString()}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">最后活动:</span>
                    <span class="detail-value">${new Date(client.lastSeen).toLocaleString()}</span>
                </div>
                ${client.gridPosition ? `
                <div class="detail-row">
                    <span class="detail-label">网格位置:</span>
                    <span class="detail-value">行${client.gridPosition.row + 1}, 列${client.gridPosition.col + 1}</span>
                </div>
                ` : ''}
            </div>
            
            <div class="detail-section">
                <h4>传输统计</h4>
                <div class="detail-row">
                    <span class="detail-label">上传:</span>
                    <span class="detail-value">${this.formatBytes(client.transferStats.uploadBytes)}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">下载:</span>
                    <span class="detail-value">${this.formatBytes(client.transferStats.downloadBytes)}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">文件数:</span>
                    <span class="detail-value">${client.transferStats.fileCount}</span>
                </div>
            </div>
        `;
        
        this.showModal(this.clientModal);
    }

    /**
     * 隐藏客户机详情模态框
     */
    hideClientModal() {
        this.hideModal(this.clientModal);
        this.selectedClient = null;
    }

    /**
     * 断开客户机连接
     */
    disconnectClient() {
        if (!this.selectedClient) return;
        
        this.showConfirmDialog(
            '断开连接',
            `确定要断开客户机 ${this.selectedClient.ipAddress} 的连接吗？`,
            () => {
                if (this.socket && this.isConnected) {
                    this.socket.emit('client:operation', {
                        requestId: Date.now(),
                        clientId: this.selectedClient.id,
                        operation: 'DISCONNECT'
                    });
                }
                this.hideClientModal();
            }
        );
    }

    /**
     * 清理离线客户机
     */
    cleanupOfflineClients() {
        this.showConfirmDialog(
            '清理离线客户机',
            '确定要清理所有离线超过30分钟的客户机吗？',
            () => {
                if (this.socket && this.isConnected) {
                    this.socket.emit('client:operation', {
                        requestId: Date.now(),
                        operation: 'CLEANUP',
                        parameters: { olderThanMinutes: 30 }
                    });
                }
            }
        );
    }

    /**
     * 显示确认对话框
     */
    showConfirmDialog(title, message, onConfirm) {
        document.getElementById('confirm-title').textContent = title;
        document.getElementById('confirm-message').textContent = message;
        this.confirmCallback = onConfirm;
        this.showModal(this.confirmModal);
    }

    /**
     * 隐藏确认对话框
     */
    hideConfirmModal() {
        this.hideModal(this.confirmModal);
        this.confirmCallback = null;
    }

    /**
     * 确认操作
     */
    confirmAction() {
        if (this.confirmCallback) {
            this.confirmCallback();
        }
        this.hideConfirmModal();
    }

    /**
     * 显示模态框
     */
    showModal(modal) {
        modal.classList.add('show');
        document.body.style.overflow = 'hidden';
    }

    /**
     * 隐藏模态框
     */
    hideModal(modal) {
        modal.classList.remove('show');
        document.body.style.overflow = '';
    }

    /**
     * 隐藏所有模态框
     */
    hideAllModals() {
        [this.configModal, this.clientModal, this.confirmModal].forEach(modal => {
            this.hideModal(modal);
        });
    }

    /**
     * 显示通知
     */
    showNotification(title, message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `
            <div class="notification-title">${title}</div>
            <div class="notification-message">${message}</div>
        `;
        
        this.notificationContainer.appendChild(notification);
        
        // 自动移除通知
        setTimeout(() => {
            notification.style.animation = 'slideOutRight 0.3s ease';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 5000);
    }

    /**
     * 格式化字节数
     */
    formatBytes(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    /**
     * 加载配置
     */
    loadConfig() {
        const savedConfig = localStorage.getItem('gridConfig');
        if (savedConfig) {
            try {
                this.config = { ...this.config, ...JSON.parse(savedConfig) };
                this.applyConfig();
            } catch (error) {
                console.error('加载配置失败:', error);
            }
        }
    }

    /**
     * 保存配置到本地存储
     */
    saveConfigToLocal() {
        localStorage.setItem('gridConfig', JSON.stringify(this.config));
    }
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM内容加载完成，开始初始化GridManager...');
    try {
        window.gridManager = new GridManager();
        console.log('GridManager初始化成功');
    } catch (error) {
        console.error('GridManager初始化失败:', error);
    }
});

// 添加全局错误处理
window.addEventListener('error', (event) => {
    console.error('全局JavaScript错误:', event.error);
});

// 添加未处理的Promise拒绝处理
window.addEventListener('unhandledrejection', (event) => {
    console.error('未处理的Promise拒绝:', event.reason);
});