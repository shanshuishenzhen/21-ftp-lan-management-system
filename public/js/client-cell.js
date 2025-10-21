/**
 * 客户机单元格组件
 * 提供客户机信息显示和状态可视化功能
 */

class ClientCell {
    constructor(client, position, config = {}) {
        this.client = client;
        this.position = position;
        this.config = {
            size: 'medium',
            showTooltip: true,
            showStatusIndicator: true,
            showTransferProgress: true,
            animateStatusChanges: true,
            ...config
        };
        this.element = null;
        this.tooltip = null;
        this.progressBar = null;
        this.statusChangeTimer = null;
        
        this.createElement();
        this.bindEvents();
    }

    /**
     * 创建单元格元素
     */
    createElement() {
        this.element = document.createElement('div');
        this.element.className = this.getCellClasses();
        this.element.dataset.clientId = this.client.id;
        this.element.dataset.row = this.position.row;
        this.element.dataset.col = this.position.col;
        
        this.render();
    }

    /**
     * 获取单元格CSS类
     */
    getCellClasses() {
        const classes = ['client-cell'];
        
        if (this.client) {
            classes.push(`status-${this.client.status}`);
            
            // 添加特殊状态类
            if (this.client.status === 'transferring') {
                classes.push('transferring-active');
            }
            
            if (this.isRecentlyConnected()) {
                classes.push('recently-connected');
            }
            
            if (this.hasHighActivity()) {
                classes.push('high-activity');
            }
        } else {
            classes.push('empty');
        }
        
        classes.push(`size-${this.config.size}`);
        
        return classes.join(' ');
    }

    /**
     * 渲染单元格内容
     */
    render() {
        if (!this.client) {
            this.renderEmptyCell();
        } else {
            this.renderClientCell();
        }
        
        if (this.config.showTooltip) {
            this.createTooltip();
        }
    }

    /**
     * 渲染空单元格
     */
    renderEmptyCell() {
        this.element.innerHTML = `
            <div class="empty-cell-content">
                <div class="empty-cell-icon">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="10"/>
                        <line x1="12" y1="8" x2="12" y2="16"/>
                        <line x1="8" y1="12" x2="16" y2="12"/>
                    </svg>
                </div>
                <div class="empty-cell-text">空闲</div>
            </div>
        `;
    }

    /**
     * 渲染客户机单元格
     */
    renderClientCell() {
        const statusIcon = this.getStatusIcon(this.client.status);
        const statusText = this.getStatusText(this.client.status);
        const activityLevel = this.getActivityLevel();
        
        this.element.innerHTML = `
            ${this.config.showStatusIndicator ? `
                <div class="status-indicator-dot ${this.client.status}">
                    ${statusIcon}
                </div>
            ` : ''}
            
            <div class="client-content">
                <div class="client-header">
                    <div class="client-ip" title="${this.client.ipAddress}">
                        ${this.formatIPAddress(this.client.ipAddress)}
                    </div>
                    ${this.client.userId ? `
                        <div class="client-user" title="${this.client.userId}">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
                            </svg>
                            ${this.truncateText(this.client.userId, 8)}
                        </div>
                    ` : ''}
                </div>
                
                <div class="client-status">
                    <span class="status-text">${statusText}</span>
                    ${activityLevel > 0 ? `
                        <div class="activity-indicator level-${activityLevel}">
                            <div class="activity-bar"></div>
                            <div class="activity-bar"></div>
                            <div class="activity-bar"></div>
                        </div>
                    ` : ''}
                </div>
                
                ${this.client.status === 'transferring' && this.config.showTransferProgress ? `
                    <div class="transfer-progress">
                        <div class="progress-bar">
                            <div class="progress-fill" style="width: ${this.getTransferProgress()}%"></div>
                        </div>
                        <div class="transfer-info">
                            <span class="transfer-speed">${this.getTransferSpeed()}</span>
                        </div>
                    </div>
                ` : ''}
                
                <div class="client-stats">
                    <div class="stat-item">
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M7 14l5-5 5 5z"/>
                        </svg>
                        <span>${this.formatBytes(this.client.transferStats.uploadBytes)}</span>
                    </div>
                    <div class="stat-item">
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M7 10l5 5 5-5z"/>
                        </svg>
                        <span>${this.formatBytes(this.client.transferStats.downloadBytes)}</span>
                    </div>
                </div>
            </div>
            
            ${this.getConnectionQualityIndicator()}
        `;
    }

    /**
     * 获取状态图标
     */
    getStatusIcon(status) {
        const icons = {
            'online': '<svg width="8" height="8" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="10"/></svg>',
            'offline': '<svg width="8" height="8" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="10"/></svg>',
            'connecting': '<svg width="8" height="8" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="10"/></svg>',
            'idle': '<svg width="8" height="8" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="10"/></svg>',
            'transferring': '<svg width="8" height="8" viewBox="0 0 24 24" fill="currentColor"><path d="M7 14l5-5 5 5z"/><path d="M7 10l5 5 5-5z"/></svg>'
        };
        return icons[status] || icons['offline'];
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
     * 获取活动级别
     */
    getActivityLevel() {
        if (!this.client.transferStats) return 0;
        
        const totalBytes = this.client.transferStats.uploadBytes + this.client.transferStats.downloadBytes;
        const fileCount = this.client.transferStats.fileCount;
        
        if (totalBytes > 100 * 1024 * 1024 || fileCount > 50) return 3; // 高活动
        if (totalBytes > 10 * 1024 * 1024 || fileCount > 10) return 2;  // 中等活动
        if (totalBytes > 1024 * 1024 || fileCount > 1) return 1;        // 低活动
        
        return 0; // 无活动
    }

    /**
     * 获取传输进度
     */
    getTransferProgress() {
        // 这里应该从实际的传输数据中获取进度
        // 暂时返回一个模拟值
        return Math.random() * 100;
    }

    /**
     * 获取传输速度
     */
    getTransferSpeed() {
        // 这里应该计算实际的传输速度
        // 暂时返回一个模拟值
        const speeds = ['1.2 MB/s', '856 KB/s', '2.1 MB/s', '445 KB/s'];
        return speeds[Math.floor(Math.random() * speeds.length)];
    }

    /**
     * 获取连接质量指示器
     */
    getConnectionQualityIndicator() {
        const quality = this.getConnectionQuality();
        const bars = [];
        
        for (let i = 0; i < 4; i++) {
            const isActive = i < quality;
            bars.push(`<div class="signal-bar ${isActive ? 'active' : ''}"></div>`);
        }
        
        return `
            <div class="connection-quality" title="连接质量: ${quality}/4">
                <div class="signal-bars">
                    ${bars.join('')}
                </div>
            </div>
        `;
    }

    /**
     * 获取连接质量
     */
    getConnectionQuality() {
        // 基于最后活动时间和传输统计计算连接质量
        const now = new Date();
        const lastSeen = new Date(this.client.lastSeen);
        const timeDiff = (now - lastSeen) / 1000; // 秒
        
        if (timeDiff < 30) return 4;      // 优秀
        if (timeDiff < 120) return 3;     // 良好
        if (timeDiff < 300) return 2;     // 一般
        if (timeDiff < 600) return 1;     // 较差
        return 0;                         // 很差
    }

    /**
     * 创建工具提示
     */
    createTooltip() {
        this.tooltip = document.createElement('div');
        this.tooltip.className = 'client-tooltip';
        this.tooltip.innerHTML = this.getTooltipContent();
        
        this.element.classList.add('has-tooltip');
        this.element.appendChild(this.tooltip);
    }

    /**
     * 获取工具提示内容
     */
    getTooltipContent() {
        if (!this.client) {
            return `
                <div class="tooltip-header">空闲位置</div>
                <div class="tooltip-body">
                    <div class="tooltip-row">
                        <span>位置:</span>
                        <span>行${this.position.row + 1}, 列${this.position.col + 1}</span>
                    </div>
                </div>
            `;
        }
        
        const connectionTime = this.formatDuration(new Date() - new Date(this.client.connectedAt));
        const lastActivity = this.formatDuration(new Date() - new Date(this.client.lastSeen));
        
        return `
            <div class="tooltip-header">
                <div class="tooltip-ip">${this.client.ipAddress}</div>
                <div class="tooltip-status status-${this.client.status}">${this.getStatusText(this.client.status)}</div>
            </div>
            <div class="tooltip-body">
                ${this.client.userId ? `
                    <div class="tooltip-row">
                        <span>用户:</span>
                        <span>${this.client.userId}</span>
                    </div>
                ` : ''}
                ${this.client.hostname ? `
                    <div class="tooltip-row">
                        <span>主机:</span>
                        <span>${this.client.hostname}</span>
                    </div>
                ` : ''}
                <div class="tooltip-row">
                    <span>连接时长:</span>
                    <span>${connectionTime}</span>
                </div>
                <div class="tooltip-row">
                    <span>最后活动:</span>
                    <span>${lastActivity}前</span>
                </div>
                <div class="tooltip-row">
                    <span>上传:</span>
                    <span>${this.formatBytes(this.client.transferStats.uploadBytes)}</span>
                </div>
                <div class="tooltip-row">
                    <span>下载:</span>
                    <span>${this.formatBytes(this.client.transferStats.downloadBytes)}</span>
                </div>
                <div class="tooltip-row">
                    <span>文件数:</span>
                    <span>${this.client.transferStats.fileCount}</span>
                </div>
                <div class="tooltip-row">
                    <span>位置:</span>
                    <span>行${this.position.row + 1}, 列${this.position.col + 1}</span>
                </div>
            </div>
        `;
    }

    /**
     * 绑定事件
     */
    bindEvents() {
        // 点击事件
        this.element.addEventListener('click', (e) => {
            e.stopPropagation();
            this.handleClick();
        });

        // 双击事件
        this.element.addEventListener('dblclick', (e) => {
            e.stopPropagation();
            this.handleDoubleClick();
        });

        // 右键菜单
        this.element.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            this.showContextMenu(e);
        });

        // 鼠标悬停事件
        this.element.addEventListener('mouseenter', () => {
            this.handleMouseEnter();
        });

        this.element.addEventListener('mouseleave', () => {
            this.handleMouseLeave();
        });

        // 键盘事件（当元素获得焦点时）
        this.element.addEventListener('keydown', (e) => {
            this.handleKeyDown(e);
        });
    }

    /**
     * 处理点击事件
     */
    handleClick() {
        if (this.client) {
            this.dispatchEvent('clientClick', {
                client: this.client,
                position: this.position,
                element: this.element
            });
        } else {
            this.dispatchEvent('emptyCellClick', {
                position: this.position,
                element: this.element
            });
        }
    }

    /**
     * 处理双击事件
     */
    handleDoubleClick() {
        if (this.client) {
            this.dispatchEvent('clientDoubleClick', {
                client: this.client,
                position: this.position,
                element: this.element
            });
        }
    }

    /**
     * 显示右键菜单
     */
    showContextMenu(event) {
        const menuItems = this.getContextMenuItems();
        if (menuItems.length === 0) return;

        this.dispatchEvent('showContextMenu', {
            client: this.client,
            position: this.position,
            element: this.element,
            menuItems,
            x: event.clientX,
            y: event.clientY
        });
    }

    /**
     * 获取右键菜单项
     */
    getContextMenuItems() {
        if (!this.client) {
            return [
                { label: '分配客户机', action: 'assign', icon: '👤' }
            ];
        }

        const items = [
            { label: '查看详情', action: 'details', icon: '📋' },
            { label: '传输历史', action: 'history', icon: '📊' },
            { separator: true },
            { label: '重新分配位置', action: 'reassign', icon: '🔄' }
        ];

        if (this.client.status === 'online' || this.client.status === 'idle') {
            items.push({ label: '断开连接', action: 'disconnect', icon: '🔌', danger: true });
        }

        return items;
    }

    /**
     * 处理鼠标进入
     */
    handleMouseEnter() {
        this.element.classList.add('hovered');
        
        if (this.config.showTooltip && this.tooltip) {
            this.showTooltip();
        }
    }

    /**
     * 处理鼠标离开
     */
    handleMouseLeave() {
        this.element.classList.remove('hovered');
        
        if (this.tooltip) {
            this.hideTooltip();
        }
    }

    /**
     * 处理键盘事件
     */
    handleKeyDown(event) {
        switch (event.key) {
            case 'Enter':
            case ' ':
                event.preventDefault();
                this.handleClick();
                break;
            case 'Delete':
                if (this.client) {
                    this.dispatchEvent('clientDelete', {
                        client: this.client,
                        position: this.position
                    });
                }
                break;
        }
    }

    /**
     * 显示工具提示
     */
    showTooltip() {
        if (!this.tooltip) return;
        
        this.tooltip.style.visibility = 'visible';
        this.tooltip.style.opacity = '1';
        
        // 更新工具提示内容
        this.tooltip.innerHTML = this.getTooltipContent();
        
        // 调整位置以避免超出屏幕
        this.adjustTooltipPosition();
    }

    /**
     * 隐藏工具提示
     */
    hideTooltip() {
        if (!this.tooltip) return;
        
        this.tooltip.style.visibility = 'hidden';
        this.tooltip.style.opacity = '0';
    }

    /**
     * 调整工具提示位置
     */
    adjustTooltipPosition() {
        if (!this.tooltip) return;
        
        const rect = this.element.getBoundingClientRect();
        const tooltipRect = this.tooltip.getBoundingClientRect();
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        
        // 重置位置
        this.tooltip.style.left = '';
        this.tooltip.style.right = '';
        this.tooltip.style.top = '';
        this.tooltip.style.bottom = '';
        
        // 水平位置调整
        if (rect.left + tooltipRect.width > viewportWidth) {
            this.tooltip.style.right = '0';
        } else {
            this.tooltip.style.left = '0';
        }
        
        // 垂直位置调整
        if (rect.top - tooltipRect.height < 0) {
            this.tooltip.style.top = '100%';
        } else {
            this.tooltip.style.bottom = '100%';
        }
    }

    /**
     * 更新客户机数据
     */
    updateClient(client) {
        const oldStatus = this.client ? this.client.status : null;
        this.client = client;
        
        // 更新CSS类
        this.element.className = this.getCellClasses();
        
        // 重新渲染
        this.render();
        
        // 状态变化动画
        if (this.config.animateStatusChanges && oldStatus && oldStatus !== client.status) {
            this.animateStatusChange(oldStatus, client.status);
        }
    }

    /**
     * 状态变化动画
     */
    animateStatusChange(oldStatus, newStatus) {
        this.element.classList.add('status-changing');
        
        if (this.statusChangeTimer) {
            clearTimeout(this.statusChangeTimer);
        }
        
        this.statusChangeTimer = setTimeout(() => {
            this.element.classList.remove('status-changing');
        }, 1000);
    }

    /**
     * 更新位置
     */
    updatePosition(position) {
        this.position = position;
        this.element.dataset.row = position.row;
        this.element.dataset.col = position.col;
        
        if (this.tooltip) {
            this.tooltip.innerHTML = this.getTooltipContent();
        }
    }

    /**
     * 设置选中状态
     */
    setSelected(selected) {
        if (selected) {
            this.element.classList.add('selected');
            this.element.setAttribute('tabindex', '0');
            this.element.focus();
        } else {
            this.element.classList.remove('selected');
            this.element.removeAttribute('tabindex');
        }
    }

    /**
     * 设置高亮状态
     */
    setHighlighted(highlighted) {
        if (highlighted) {
            this.element.classList.add('highlighted');
        } else {
            this.element.classList.remove('highlighted');
        }
    }

    /**
     * 分发自定义事件
     */
    dispatchEvent(eventName, detail) {
        const event = new CustomEvent(eventName, {
            detail,
            bubbles: true,
            cancelable: true
        });
        this.element.dispatchEvent(event);
    }

    /**
     * 工具方法：格式化IP地址
     */
    formatIPAddress(ip) {
        // 如果IP太长，显示省略版本
        if (ip.length > 15) {
            const parts = ip.split('.');
            if (parts.length === 4) {
                return `${parts[0]}.${parts[1]}.*.${parts[3]}`;
            }
        }
        return ip;
    }

    /**
     * 工具方法：截断文本
     */
    truncateText(text, maxLength) {
        if (text.length <= maxLength) return text;
        return text.substring(0, maxLength - 1) + '…';
    }

    /**
     * 工具方法：格式化字节数
     */
    formatBytes(bytes) {
        if (bytes === 0) return '0B';
        const k = 1024;
        const sizes = ['B', 'K', 'M', 'G'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        const size = parseFloat((bytes / Math.pow(k, i)).toFixed(1));
        return size + sizes[i];
    }

    /**
     * 工具方法：格式化持续时间
     */
    formatDuration(ms) {
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);
        
        if (days > 0) return `${days}天`;
        if (hours > 0) return `${hours}小时`;
        if (minutes > 0) return `${minutes}分钟`;
        return `${seconds}秒`;
    }

    /**
     * 检查是否最近连接
     */
    isRecentlyConnected() {
        if (!this.client) return false;
        const connectedTime = new Date(this.client.connectedAt);
        const now = new Date();
        return (now - connectedTime) < 60000; // 1分钟内
    }

    /**
     * 检查是否高活动
     */
    hasHighActivity() {
        return this.getActivityLevel() >= 3;
    }

    /**
     * 销毁组件
     */
    destroy() {
        if (this.statusChangeTimer) {
            clearTimeout(this.statusChangeTimer);
        }
        
        if (this.element && this.element.parentNode) {
            this.element.parentNode.removeChild(this.element);
        }
        
        this.element = null;
        this.tooltip = null;
        this.client = null;
    }
}

// 导出类
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ClientCell;
} else {
    window.ClientCell = ClientCell;
}