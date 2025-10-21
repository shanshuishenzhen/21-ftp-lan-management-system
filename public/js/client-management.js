// 客户机管理JavaScript
let clients = [];
let selectedClients = new Set();
let transfers = [];
let refreshInterval;

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    initializePage();
    setupEventListeners();
    startAutoRefresh();
});

/**
 * 初始化页面
 */
function initializePage() {
    loadClients();
    loadStats();
    loadTransfers();
}

/**
 * 设置事件监听器
 */
function setupEventListeners() {
    // 软件管理表单
    document.getElementById('softwareForm').addEventListener('submit', handleSoftwareCommand);
    
    // 文件操作表单
    document.getElementById('fileForm').addEventListener('submit', handleFileCommand);
    
    // 批量传输表单
    document.getElementById('transferForm').addEventListener('submit', handleBatchTransfer);
    
    // 速率控制表单
    document.getElementById('rateLimitForm').addEventListener('submit', handleRateLimit);
    
    // 模态框外部点击关闭
    window.onclick = function(event) {
        const modals = document.querySelectorAll('.modal');
        modals.forEach(modal => {
            if (event.target === modal) {
                modal.style.display = 'none';
            }
        });
    };
}

/**
 * 开始自动刷新
 */
function startAutoRefresh() {
    refreshInterval = setInterval(() => {
        loadStats();
        loadTransfers();
        updateClientStatus();
    }, 5000); // 每5秒刷新一次
}

/**
 * 加载客户机列表
 */
async function loadClients() {
    try {
        showLoading(true);
        
        const response = await fetch('/api/v1/client-management/list');
        const result = await response.json();
        
        if (result.success) {
            clients = result.clients;
            renderClients();
        } else {
            showAlert('加载客户机列表失败', 'danger');
        }
    } catch (error) {
        console.error('加载客户机列表失败:', error);
        showAlert('加载客户机列表失败: ' + error.message, 'danger');
    } finally {
        showLoading(false);
    }
}

/**
 * 渲染客户机列表
 */
function renderClients() {
    const clientGrid = document.getElementById('clientGrid');
    
    if (clients.length === 0) {
        clientGrid.innerHTML = '<div class="alert alert-info">暂无客户机</div>';
        return;
    }
    
    let html = '';
    clients.forEach(client => {
        const isSelected = selectedClients.has(client.id);
        const statusClass = `status-${client.status}`;
        
        html += `
            <div class="client-card ${isSelected ? 'selected' : ''}" onclick="toggleClientSelection('${client.id}')">
                <div class="client-header">
                    <div class="client-name">${client.hostname}</div>
                    <div class="client-status ${statusClass}">${getStatusText(client.status)}</div>
                </div>
                
                <div class="client-info">
                    <div class="info-item">
                        <span class="info-label">IP地址:</span>
                        <span class="info-value">${client.ipAddress}</span>
                    </div>
                    <div class="info-item">
                        <span class="info-label">最后活跃:</span>
                        <span class="info-value">${formatTime(client.lastSeen)}</span>
                    </div>
                </div>
                
                <div class="client-info">
                    <div class="info-item">
                        <span class="info-label">CPU使用率:</span>
                        <span class="info-value">${client.cpuUsage.toFixed(1)}%</span>
                    </div>
                    <div class="progress-bar">
                        <div class="progress-fill progress-cpu" style="width: ${client.cpuUsage}%"></div>
                    </div>
                    
                    <div class="info-item">
                        <span class="info-label">内存使用率:</span>
                        <span class="info-value">${client.memoryUsage.toFixed(1)}%</span>
                    </div>
                    <div class="progress-bar">
                        <div class="progress-fill progress-memory" style="width: ${client.memoryUsage}%"></div>
                    </div>
                    
                    <div class="info-item">
                        <span class="info-label">磁盘使用率:</span>
                        <span class="info-value">${client.diskUsage.toFixed(1)}%</span>
                    </div>
                    <div class="progress-bar">
                        <div class="progress-fill progress-disk" style="width: ${client.diskUsage}%"></div>
                    </div>
                </div>
                
                <div class="client-info">
                    <div class="info-item">
                        <span class="info-label">传输速率:</span>
                        <span class="info-value">${client.transferRate} KB/s</span>
                    </div>
                    <div class="info-item">
                        <span class="info-label">活跃传输:</span>
                        <span class="info-value">${client.activeTransfers}</span>
                    </div>
                </div>
                
                <div class="client-actions">
                    <button class="action-btn btn-primary" onclick="viewClientDetails('${client.id}'); event.stopPropagation();">详情</button>
                    <button class="action-btn btn-success" onclick="remoteControl('${client.id}'); event.stopPropagation();">远控</button>
                    <button class="action-btn btn-warning" onclick="viewTransfers('${client.id}'); event.stopPropagation();">传输</button>
                </div>
            </div>
        `;
    });
    
    clientGrid.innerHTML = html;
    updateSelectedCount();
}

/**
 * 加载统计信息
 */
async function loadStats() {
    try {
        const response = await fetch('/api/v1/client-management/stats');
        const result = await response.json();
        
        if (result.success) {
            const stats = result.stats;
            document.getElementById('totalClients').textContent = stats.totalClients;
            document.getElementById('onlineClients').textContent = stats.onlineClients;
            document.getElementById('activeTransfers').textContent = stats.activeTransfers;
            document.getElementById('totalSpeed').textContent = formatSpeed(stats.totalTransferSpeed);
            document.getElementById('runningCommands').textContent = stats.runningCommands;
        }
    } catch (error) {
        console.error('加载统计信息失败:', error);
    }
}

/**
 * 加载传输任务
 */
async function loadTransfers() {
    // 这里应该从服务器获取所有传输任务
    // 暂时使用模拟数据
    renderTransfers();
}

/**
 * 渲染传输任务
 */
function renderTransfers() {
    const transferList = document.getElementById('transferList');
    
    if (transfers.length === 0) {
        transferList.innerHTML = '<div class="alert alert-info">暂无传输任务</div>';
        return;
    }
    
    let html = '';
    transfers.forEach(transfer => {
        const progressPercent = transfer.progress || 0;
        const statusText = getTransferStatusText(transfer.status);
        
        html += `
            <div class="transfer-item">
                <div class="transfer-info">
                    <div class="transfer-name">${transfer.type === 'upload' ? '上传' : '下载'}: ${transfer.sourcePath}</div>
                    <div class="transfer-details">
                        客户机: ${getClientName(transfer.clientId)} | 
                        速度: ${formatSpeed(transfer.speed)} | 
                        状态: ${statusText}
                    </div>
                </div>
                
                <div class="transfer-progress">
                    <div class="progress-bar">
                        <div class="progress-fill progress-cpu" style="width: ${progressPercent}%"></div>
                    </div>
                    <div style="text-align: center; font-size: 0.8rem;">${progressPercent.toFixed(1)}%</div>
                </div>
                
                <div class="transfer-actions">
                    ${transfer.status === 'transferring' ? 
                        `<button class="btn btn-warning btn-sm" onclick="pauseTransfer('${transfer.id}')">暂停</button>` :
                        transfer.status === 'paused' ?
                        `<button class="btn btn-success btn-sm" onclick="resumeTransfer('${transfer.id}')">恢复</button>` :
                        ''
                    }
                    <button class="btn btn-danger btn-sm" onclick="cancelTransfer('${transfer.id}')">取消</button>
                </div>
            </div>
        `;
    });
    
    transferList.innerHTML = html;
}

/**
 * 切换客户机选择状态
 */
function toggleClientSelection(clientId) {
    if (selectedClients.has(clientId)) {
        selectedClients.delete(clientId);
    } else {
        selectedClients.add(clientId);
    }
    
    renderClients();
}

/**
 * 全选客户机
 */
function selectAll() {
    selectedClients.clear();
    clients.forEach(client => {
        if (client.status === 'online') {
            selectedClients.add(client.id);
        }
    });
    renderClients();
}

/**
 * 取消全选
 */
function selectNone() {
    selectedClients.clear();
    renderClients();
}

/**
 * 更新选择计数
 */
function updateSelectedCount() {
    document.getElementById('selectedCount').textContent = `已选择 ${selectedClients.size} 台客户机`;
}

/**
 * 显示软件管理模态框
 */
function showSoftwareModal() {
    if (selectedClients.size === 0) {
        showAlert('请先选择要操作的客户机', 'warning');
        return;
    }
    document.getElementById('softwareModal').style.display = 'block';
}

/**
 * 显示文件操作模态框
 */
function showFileModal() {
    if (selectedClients.size === 0) {
        showAlert('请先选择要操作的客户机', 'warning');
        return;
    }
    document.getElementById('fileModal').style.display = 'block';
}

/**
 * 显示批量传输模态框
 */
function showTransferModal() {
    if (selectedClients.size === 0) {
        showAlert('请先选择要操作的客户机', 'warning');
        return;
    }
    document.getElementById('transferModal').style.display = 'block';
}

/**
 * 显示速率控制模态框
 */
function showRateLimitModal() {
    if (selectedClients.size === 0) {
        showAlert('请先选择要操作的客户机', 'warning');
        return;
    }
    document.getElementById('rateLimitModal').style.display = 'block';
}

/**
 * 处理软件命令
 */
async function handleSoftwareCommand(event) {
    event.preventDefault();
    
    const action = document.getElementById('softwareAction').value;
    const softwareName = document.getElementById('softwareName').value;
    const parameters = document.getElementById('softwareParams').value.split(' ').filter(p => p);
    
    if (!action) {
        showAlert('请选择操作类型', 'warning');
        return;
    }
    
    try {
        const response = await fetch('/api/v1/client-management/software/execute', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                clientIds: Array.from(selectedClients),
                action,
                softwareName,
                parameters
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            showAlert(result.message, 'success');
            closeModal('softwareModal');
            document.getElementById('softwareForm').reset();
        } else {
            showAlert(result.error?.message || '执行失败', 'danger');
        }
    } catch (error) {
        console.error('执行软件命令失败:', error);
        showAlert('执行软件命令失败: ' + error.message, 'danger');
    }
}

/**
 * 处理文件命令
 */
async function handleFileCommand(event) {
    event.preventDefault();
    
    const action = document.getElementById('fileAction').value;
    const targetPath = document.getElementById('targetPath').value;
    const recursive = document.getElementById('recursive').checked;
    
    if (!action || !targetPath) {
        showAlert('请填写完整信息', 'warning');
        return;
    }
    
    try {
        const response = await fetch('/api/v1/client-management/file/execute', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                clientIds: Array.from(selectedClients),
                action,
                targetPath,
                recursive
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            showAlert(result.message, 'success');
            closeModal('fileModal');
            document.getElementById('fileForm').reset();
        } else {
            showAlert(result.error?.message || '执行失败', 'danger');
        }
    } catch (error) {
        console.error('执行文件命令失败:', error);
        showAlert('执行文件命令失败: ' + error.message, 'danger');
    }
}

/**
 * 处理批量传输
 */
async function handleBatchTransfer(event) {
    event.preventDefault();
    
    const type = document.getElementById('transferType').value;
    const sourcePath = document.getElementById('sourcePath').value;
    const targetPath = document.getElementById('targetPath2').value;
    
    if (!type || !sourcePath || !targetPath) {
        showAlert('请填写完整信息', 'warning');
        return;
    }
    
    try {
        const response = await fetch('/api/v1/client-management/transfer/batch', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                clientIds: Array.from(selectedClients),
                type,
                sourcePath,
                targetPath
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            showAlert(result.message, 'success');
            closeModal('transferModal');
            document.getElementById('transferForm').reset();
            
            // 添加到传输列表
            result.tasks.forEach(task => {
                transfers.push({
                    id: task.id,
                    clientId: task.clientId,
                    type: task.type,
                    sourcePath: sourcePath,
                    targetPath: targetPath,
                    progress: 0,
                    speed: 0,
                    status: 'pending'
                });
            });
            
            renderTransfers();
        } else {
            showAlert(result.error?.message || '传输失败', 'danger');
        }
    } catch (error) {
        console.error('批量传输失败:', error);
        showAlert('批量传输失败: ' + error.message, 'danger');
    }
}

/**
 * 处理速率限制
 */
async function handleRateLimit(event) {
    event.preventDefault();
    
    const rateLimit = parseInt(document.getElementById('rateLimit').value);
    
    if (isNaN(rateLimit) || rateLimit < 0) {
        showAlert('请输入有效的速率限制值', 'warning');
        return;
    }
    
    try {
        const response = await fetch('/api/v1/client-management/transfer/rate-limit', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                clientIds: Array.from(selectedClients),
                rateLimit
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            showAlert(result.message, 'success');
            closeModal('rateLimitModal');
            document.getElementById('rateLimitForm').reset();
            
            // 更新客户机信息
            selectedClients.forEach(clientId => {
                const client = clients.find(c => c.id === clientId);
                if (client) {
                    client.transferRate = rateLimit;
                }
            });
            
            renderClients();
        } else {
            showAlert(result.error?.message || '设置失败', 'danger');
        }
    } catch (error) {
        console.error('设置速率限制失败:', error);
        showAlert('设置速率限制失败: ' + error.message, 'danger');
    }
}

/**
 * 批量关机
 */
async function shutdownSelected() {
    if (selectedClients.size === 0) {
        showAlert('请先选择要关机的客户机', 'warning');
        return;
    }
    
    if (!confirm(`确定要关闭 ${selectedClients.size} 台客户机吗？`)) {
        return;
    }
    
    try {
        const response = await fetch('/api/v1/client-management/software/execute', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                clientIds: Array.from(selectedClients),
                action: 'shutdown'
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            showAlert(result.message, 'success');
        } else {
            showAlert(result.error?.message || '关机失败', 'danger');
        }
    } catch (error) {
        console.error('批量关机失败:', error);
        showAlert('批量关机失败: ' + error.message, 'danger');
    }
}

/**
 * 暂停传输
 */
async function pauseTransfer(taskId) {
    try {
        const response = await fetch(`/api/v1/client-management/transfer/${taskId}/pause`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ pause: true })
        });
        
        const result = await response.json();
        
        if (result.success) {
            const transfer = transfers.find(t => t.id === taskId);
            if (transfer) {
                transfer.status = 'paused';
                renderTransfers();
            }
        }
    } catch (error) {
        console.error('暂停传输失败:', error);
    }
}

/**
 * 恢复传输
 */
async function resumeTransfer(taskId) {
    try {
        const response = await fetch(`/api/v1/client-management/transfer/${taskId}/pause`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ pause: false })
        });
        
        const result = await response.json();
        
        if (result.success) {
            const transfer = transfers.find(t => t.id === taskId);
            if (transfer) {
                transfer.status = 'transferring';
                renderTransfers();
            }
        }
    } catch (error) {
        console.error('恢复传输失败:', error);
    }
}

/**
 * 取消传输
 */
async function cancelTransfer(taskId) {
    if (!confirm('确定要取消此传输任务吗？')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/v1/client-management/transfer/${taskId}/cancel`, {
            method: 'POST'
        });
        
        const result = await response.json();
        
        if (result.success) {
            transfers = transfers.filter(t => t.id !== taskId);
            renderTransfers();
        }
    } catch (error) {
        console.error('取消传输失败:', error);
    }
}

/**
 * 查看客户机详情
 */
function viewClientDetails(clientId) {
    const client = clients.find(c => c.id === clientId);
    if (client) {
        alert(`客户机详情:\n\n主机名: ${client.hostname}\nIP地址: ${client.ipAddress}\n状态: ${getStatusText(client.status)}\nCPU使用率: ${client.cpuUsage.toFixed(1)}%\n内存使用率: ${client.memoryUsage.toFixed(1)}%\n磁盘使用率: ${client.diskUsage.toFixed(1)}%`);
    }
}

/**
 * 远程控制
 */
function remoteControl(clientId) {
    showAlert('远程控制功能开发中...', 'info');
}

/**
 * 查看传输任务
 */
function viewTransfers(clientId) {
    const clientTransfers = transfers.filter(t => t.clientId === clientId);
    if (clientTransfers.length === 0) {
        showAlert('该客户机暂无传输任务', 'info');
    } else {
        alert(`传输任务:\n\n${clientTransfers.map(t => `${t.type}: ${t.sourcePath} (${t.progress.toFixed(1)}%)`).join('\n')}`);
    }
}

/**
 * 更新客户机状态
 */
function updateClientStatus() {
    // 模拟状态更新
    clients.forEach(client => {
        client.cpuUsage = Math.max(0, Math.min(100, client.cpuUsage + (Math.random() - 0.5) * 10));
        client.memoryUsage = Math.max(0, Math.min(100, client.memoryUsage + (Math.random() - 0.5) * 5));
        client.diskUsage = Math.max(0, Math.min(100, client.diskUsage + (Math.random() - 0.5) * 2));
    });
    
    // 模拟传输进度更新
    transfers.forEach(transfer => {
        if (transfer.status === 'transferring') {
            transfer.progress = Math.min(100, transfer.progress + Math.random() * 5);
            transfer.speed = 500 + Math.random() * 1000;
            
            if (transfer.progress >= 100) {
                transfer.status = 'completed';
            }
        }
    });
    
    renderClients();
    renderTransfers();
}

/**
 * 刷新所有数据
 */
function refreshAll() {
    loadClients();
    loadStats();
    loadTransfers();
}

/**
 * 显示加载状态
 */
function showLoading(show) {
    const loading = document.querySelector('.loading');
    if (loading) {
        loading.style.display = show ? 'block' : 'none';
    }
}

/**
 * 显示提示信息
 */
function showAlert(message, type = 'info') {
    // 创建提示框
    const alert = document.createElement('div');
    alert.className = `alert alert-${type}`;
    alert.textContent = message;
    alert.style.position = 'fixed';
    alert.style.top = '20px';
    alert.style.right = '20px';
    alert.style.zIndex = '2000';
    alert.style.minWidth = '300px';
    
    document.body.appendChild(alert);
    
    // 3秒后自动移除
    setTimeout(() => {
        if (alert.parentNode) {
            alert.parentNode.removeChild(alert);
        }
    }, 3000);
}

/**
 * 关闭模态框
 */
function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

/**
 * 获取状态文本
 */
function getStatusText(status) {
    const statusMap = {
        'online': '在线',
        'offline': '离线',
        'busy': '忙碌'
    };
    return statusMap[status] || status;
}

/**
 * 获取传输状态文本
 */
function getTransferStatusText(status) {
    const statusMap = {
        'pending': '等待中',
        'transferring': '传输中',
        'paused': '已暂停',
        'completed': '已完成',
        'failed': '失败',
        'cancelled': '已取消'
    };
    return statusMap[status] || status;
}

/**
 * 格式化速度
 */
function formatSpeed(speed) {
    if (speed < 1024) {
        return speed.toFixed(1) + ' KB/s';
    } else {
        return (speed / 1024).toFixed(1) + ' MB/s';
    }
}

/**
 * 格式化时间
 */
function formatTime(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    
    if (diff < 60000) {
        return '刚刚';
    } else if (diff < 3600000) {
        return Math.floor(diff / 60000) + '分钟前';
    } else if (diff < 86400000) {
        return Math.floor(diff / 3600000) + '小时前';
    } else {
        return date.toLocaleDateString();
    }
}

/**
 * 获取客户机名称
 */
function getClientName(clientId) {
    const client = clients.find(c => c.id === clientId);
    return client ? client.hostname : clientId;
}