// 用户管理JavaScript
let selectedFile = null;
let importHistory = [];

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    setupDragAndDrop();
    refreshStats();
    loadImportHistory();
});

/**
 * 设置拖拽上传
 */
function setupDragAndDrop() {
    const uploadArea = document.getElementById('uploadArea');
    
    uploadArea.addEventListener('dragover', function(e) {
        e.preventDefault();
        uploadArea.classList.add('dragover');
    });
    
    uploadArea.addEventListener('dragleave', function(e) {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
    });
    
    uploadArea.addEventListener('drop', function(e) {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
        
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFile(files[0]);
        }
    });
}

/**
 * 处理文件选择
 */
function handleFileSelect(event) {
    const file = event.target.files[0];
    if (file) {
        handleFile(file);
    }
}

/**
 * 处理文件
 */
function handleFile(file) {
    // 验证文件类型
    const allowedTypes = [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel'
    ];
    
    if (!allowedTypes.includes(file.type)) {
        showAlert('请选择Excel文件 (.xlsx 或 .xls)', 'danger');
        return;
    }
    
    // 验证文件大小
    if (file.size > 10 * 1024 * 1024) {
        showAlert('文件大小不能超过10MB', 'danger');
        return;
    }
    
    selectedFile = file;
    
    // 更新UI
    const uploadArea = document.getElementById('uploadArea');
    uploadArea.innerHTML = `
        <div class="upload-icon">📄</div>
        <h3>已选择文件: ${file.name}</h3>
        <p>文件大小: ${formatFileSize(file.size)}</p>
        <p class="mt-2">点击"预览数据"查看文件内容，或直接"开始导入"</p>
    `;
    
    document.getElementById('importBtn').disabled = false;
    
    showAlert(`文件 "${file.name}" 已选择，可以进行预览或导入`, 'success');
}

/**
 * 格式化文件大小
 */
function formatFileSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

/**
 * 下载Excel模板
 */
async function downloadTemplate() {
    try {
        showProgress(0, '正在生成模板...');
        
        const response = await fetch('/api/v1/batch-users/template');
        
        if (!response.ok) {
            throw new Error('下载模板失败');
        }
        
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = '用户导入模板.xlsx';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        
        hideProgress();
        showAlert('Excel模板下载成功', 'success');
        
    } catch (error) {
        hideProgress();
        showAlert('下载模板失败: ' + error.message, 'danger');
    }
}

/**
 * 预览数据
 */
async function showPreviewModal() {
    if (!selectedFile) {
        showAlert('请先选择Excel文件', 'warning');
        return;
    }
    
    try {
        showProgress(0, '正在解析文件...');
        
        const formData = new FormData();
        formData.append('file', selectedFile);
        
        const response = await fetch('/api/v1/batch-users/preview', {
            method: 'POST',
            body: formData
        });
        
        const result = await response.json();
        hideProgress();
        
        if (!response.ok) {
            throw new Error(result.error?.message || '预览失败');
        }
        
        // 显示预览内容
        const previewContent = document.getElementById('previewContent');
        previewContent.innerHTML = generatePreviewHTML(result);
        
        document.getElementById('previewModal').style.display = 'block';
        
    } catch (error) {
        hideProgress();
        showAlert('预览失败: ' + error.message, 'danger');
    }
}

/**
 * 生成预览HTML
 */
function generatePreviewHTML(result) {
    let html = `
        <div class="alert alert-info">
            <strong>文件信息:</strong> 共 ${result.total} 条记录，预览前 ${result.preview.length} 条
            ${result.hasMore ? '（还有更多数据未显示）' : ''}
        </div>
        <div class="table-responsive">
            <table class="table">
                <thead>
                    <tr>
                        <th>行号</th>
                        <th>账号</th>
                        <th>姓名</th>
                        <th>身份证号码</th>
                        <th>角色</th>
                        <th>邮箱</th>
                        <th>状态</th>
                    </tr>
                </thead>
                <tbody>
    `;
    
    result.preview.forEach(item => {
        const statusBadge = item.valid 
            ? '<span class="badge badge-success">✓ 有效</span>'
            : '<span class="badge badge-danger">✗ 无效</span>';
            
        const errorInfo = item.errors.length > 0 
            ? `<br><small style="color: #e74c3c;">${item.errors.map(e => e.message).join(', ')}</small>`
            : '';
            
        html += `
            <tr>
                <td>${item.row}</td>
                <td>${item.data.账号 || '-'}</td>
                <td>${item.data.姓名 || '-'}</td>
                <td>${item.data.身份证号码 || '-'}</td>
                <td>${item.data.角色 || '-'}</td>
                <td>${item.data.邮箱 || '-'}</td>
                <td>${statusBadge}${errorInfo}</td>
            </tr>
        `;
    });
    
    html += `
                </tbody>
            </table>
        </div>
    `;
    
    return html;
}

/**
 * 验证文件
 */
async function showValidationModal() {
    if (!selectedFile) {
        showAlert('请先选择Excel文件', 'warning');
        return;
    }
    
    try {
        showProgress(0, '正在验证文件...');
        
        const formData = new FormData();
        formData.append('file', selectedFile);
        
        const response = await fetch('/api/v1/batch-users/validate', {
            method: 'POST',
            body: formData
        });
        
        const result = await response.json();
        hideProgress();
        
        if (!response.ok) {
            throw new Error(result.error?.message || '验证失败');
        }
        
        // 显示验证内容
        const validationContent = document.getElementById('validationContent');
        validationContent.innerHTML = generateValidationHTML(result);
        
        document.getElementById('validationModal').style.display = 'block';
        
    } catch (error) {
        hideProgress();
        showAlert('验证失败: ' + error.message, 'danger');
    }
}

/**
 * 生成验证HTML
 */
function generateValidationHTML(result) {
    let html = `
        <div class="alert ${result.invalid === 0 ? 'alert-success' : 'alert-warning'}">
            <h4>验证结果</h4>
            <p><strong>总记录数:</strong> ${result.total}</p>
            <p><strong>有效记录:</strong> ${result.valid}</p>
            <p><strong>无效记录:</strong> ${result.invalid}</p>
        </div>
    `;
    
    if (result.invalid > 0) {
        html += `
            <h4>错误详情:</h4>
            <div class="table-responsive">
                <table class="table">
                    <thead>
                        <tr>
                            <th>行号</th>
                            <th>账号</th>
                            <th>姓名</th>
                            <th>错误信息</th>
                        </tr>
                    </thead>
                    <tbody>
        `;
        
        result.errors.forEach(error => {
            html += `
                <tr>
                    <td>${error.row}</td>
                    <td>${error.data.账号 || '-'}</td>
                    <td>${error.data.姓名 || '-'}</td>
                    <td style="color: #e74c3c;">${error.errors.map(e => e.message).join('; ')}</td>
                </tr>
            `;
        });
        
        html += `
                    </tbody>
                </table>
            </div>
        `;
    }
    
    return html;
}

/**
 * 导入用户
 */
async function importUsers() {
    if (!selectedFile) {
        showAlert('请先选择Excel文件', 'warning');
        return;
    }
    
    if (!confirm('确定要导入用户数据吗？此操作不可撤销。')) {
        return;
    }
    
    try {
        showProgress(0, '正在导入用户...');
        
        const formData = new FormData();
        formData.append('file', selectedFile);
        
        const response = await fetch('/api/v1/batch-users/import', {
            method: 'POST',
            body: formData
        });
        
        const result = await response.json();
        hideProgress();
        
        if (!response.ok) {
            throw new Error(result.error?.message || '导入失败');
        }
        
        // 显示导入结果
        showImportResult(result.result);
        
        // 刷新统计信息
        refreshStats();
        
        // 添加到导入历史
        addToImportHistory({
            time: new Date().toLocaleString('zh-CN'),
            filename: selectedFile.name,
            total: result.result.total,
            imported: result.result.imported,
            failed: result.result.failed,
            success: result.result.success
        });
        
        // 清除文件选择
        clearFile();
        
    } catch (error) {
        hideProgress();
        showAlert('导入失败: ' + error.message, 'danger');
    }
}

/**
 * 显示导入结果
 */
function showImportResult(result) {
    const resultContent = document.getElementById('resultContent');
    
    let html = `
        <div class="alert ${result.success ? 'alert-success' : 'alert-warning'}">
            <h4>导入完成</h4>
            <p><strong>总记录数:</strong> ${result.total}</p>
            <p><strong>成功导入:</strong> ${result.imported}</p>
            <p><strong>导入失败:</strong> ${result.failed}</p>
        </div>
    `;
    
    // 显示错误详情
    if (result.errors.length > 0) {
        html += `
            <h4>错误详情:</h4>
            <div class="table-responsive">
                <table class="table">
                    <thead>
                        <tr>
                            <th>行号</th>
                            <th>账号</th>
                            <th>姓名</th>
                            <th>错误信息</th>
                        </tr>
                    </thead>
                    <tbody>
        `;
        
        result.errors.forEach(error => {
            html += `
                <tr>
                    <td>${error.row}</td>
                    <td>${error.data.账号 || '-'}</td>
                    <td>${error.data.姓名 || '-'}</td>
                    <td style="color: #e74c3c;">${error.error}</td>
                </tr>
            `;
        });
        
        html += `
                    </tbody>
                </table>
            </div>
        `;
    }
    
    // 显示重复数据
    if (result.duplicates.length > 0) {
        html += `
            <h4>重复数据:</h4>
            <div class="table-responsive">
                <table class="table">
                    <thead>
                        <tr>
                            <th>行号</th>
                            <th>账号</th>
                            <th>原因</th>
                        </tr>
                    </thead>
                    <tbody>
        `;
        
        result.duplicates.forEach(duplicate => {
            html += `
                <tr>
                    <td>${duplicate.row}</td>
                    <td>${duplicate.username}</td>
                    <td style="color: #f39c12;">${duplicate.reason}</td>
                </tr>
            `;
        });
        
        html += `
                    </tbody>
                </table>
            </div>
        `;
    }
    
    resultContent.innerHTML = html;
    document.getElementById('resultModal').style.display = 'block';
}

/**
 * 清除文件
 */
function clearFile() {
    selectedFile = null;
    document.getElementById('fileInput').value = '';
    document.getElementById('importBtn').disabled = true;
    
    const uploadArea = document.getElementById('uploadArea');
    uploadArea.innerHTML = `
        <div class="upload-icon">📁</div>
        <h3>点击选择Excel文件或拖拽文件到此处</h3>
        <p>支持 .xlsx 和 .xls 格式，最大10MB</p>
        <p class="mt-2">
            <strong>必填字段：</strong>账号、密码、姓名、身份证号码、角色<br>
            <strong>可选字段：</strong>邮箱
        </p>
    `;
    
    hideProgress();
    clearAlert();
}

/**
 * 刷新统计信息
 */
async function refreshStats() {
    try {
        const response = await fetch('/api/v1/batch-users/stats');
        const result = await response.json();
        
        if (response.ok && result.success) {
            const stats = result.stats;
            
            document.getElementById('totalUsers').textContent = stats.totalUsers;
            document.getElementById('activeUsers').textContent = stats.activeUsers;
            document.getElementById('adminUsers').textContent = stats.roleDistribution.admin || 0;
            document.getElementById('regularUsers').textContent = stats.roleDistribution.user || 0;
        }
    } catch (error) {
        console.error('刷新统计信息失败:', error);
    }
}

/**
 * 显示进度条
 */
function showProgress(percent, message) {
    const progressBar = document.getElementById('progressBar');
    const progressFill = document.getElementById('progressFill');
    
    progressBar.style.display = 'block';
    progressFill.style.width = percent + '%';
    progressFill.textContent = message || (percent + '%');
}

/**
 * 隐藏进度条
 */
function hideProgress() {
    const progressBar = document.getElementById('progressBar');
    progressBar.style.display = 'none';
}

/**
 * 显示提示信息
 */
function showAlert(message, type = 'info') {
    const uploadResult = document.getElementById('uploadResult');
    uploadResult.innerHTML = `
        <div class="alert alert-${type}">
            ${message}
        </div>
    `;
    
    // 3秒后自动隐藏
    setTimeout(() => {
        clearAlert();
    }, 3000);
}

/**
 * 清除提示信息
 */
function clearAlert() {
    const uploadResult = document.getElementById('uploadResult');
    uploadResult.innerHTML = '';
}

/**
 * 关闭模态框
 */
function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

/**
 * 加载导入历史
 */
function loadImportHistory() {
    // 从localStorage加载历史记录
    const history = localStorage.getItem('importHistory');
    if (history) {
        importHistory = JSON.parse(history);
        updateImportHistoryTable();
    }
}

/**
 * 添加到导入历史
 */
function addToImportHistory(record) {
    importHistory.unshift(record);
    
    // 只保留最近10条记录
    if (importHistory.length > 10) {
        importHistory = importHistory.slice(0, 10);
    }
    
    // 保存到localStorage
    localStorage.setItem('importHistory', JSON.stringify(importHistory));
    
    updateImportHistoryTable();
}

/**
 * 更新导入历史表格
 */
function updateImportHistoryTable() {
    const tbody = document.querySelector('#importHistoryTable tbody');
    
    if (importHistory.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center">暂无导入记录</td></tr>';
        return;
    }
    
    let html = '';
    importHistory.forEach((record, index) => {
        const statusBadge = record.success 
            ? '<span class="badge badge-success">成功</span>'
            : '<span class="badge badge-warning">部分失败</span>';
            
        html += `
            <tr>
                <td>${record.time}</td>
                <td>${record.filename}</td>
                <td>${record.total}</td>
                <td>${record.imported}</td>
                <td>${record.failed}</td>
                <td>${statusBadge}</td>
                <td>
                    <button class="btn btn-danger btn-sm" onclick="removeHistoryRecord(${index})">删除</button>
                </td>
            </tr>
        `;
    });
    
    tbody.innerHTML = html;
}

/**
 * 删除历史记录
 */
function removeHistoryRecord(index) {
    if (confirm('确定要删除这条记录吗？')) {
        importHistory.splice(index, 1);
        localStorage.setItem('importHistory', JSON.stringify(importHistory));
        updateImportHistoryTable();
    }
}

// 点击模态框外部关闭
window.onclick = function(event) {
    const modals = document.querySelectorAll('.modal');
    modals.forEach(modal => {
        if (event.target === modal) {
            modal.style.display = 'none';
        }
    });
}