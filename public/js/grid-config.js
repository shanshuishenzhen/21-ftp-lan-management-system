/**
 * 网格配置组件
 * 提供网格配置的管理和实时预览功能
 */

class GridConfig {
    constructor(container, options = {}) {
        this.container = typeof container === 'string' ? document.getElementById(container) : container;
        this.options = {
            showPreview: true,
            enableAdvanced: true,
            autoSave: true,
            validateOnChange: true,
            ...options
        };
        
        this.config = {
            rows: 5,
            cols: 5,
            cellSize: 'medium',
            autoAssign: true,
            refreshInterval: 5,
            maxClients: 25,
            showEmptyCells: true,
            enableAnimations: true,
            theme: 'default',
            gridGap: 12,
            borderRadius: 8,
            showTooltips: true,
            showStatusIndicators: true,
            compactMode: false
        };
        
        this.previewGrid = null;
        this.validators = new Map();
        this.changeListeners = new Set();
        this.isInitialized = false;
        
        this.init();
    }

    /**
     * 初始化配置组件
     */
    init() {
        this.createConfigInterface();
        this.setupValidators();
        this.bindEvents();
        this.loadConfig();
        this.updatePreview();
        this.isInitialized = true;
    }

    /**
     * 创建配置界面
     */
    createConfigInterface() {
        this.container.innerHTML = `
            <div class="grid-config-container">
                <div class="config-header">
                    <h3>网格配置</h3>
                    <div class="config-actions">
                        <button type="button" class="btn btn-secondary" id="reset-config">
                            <i class="icon-reset"></i>
                            重置
                        </button>
                        <button type="button" class="btn btn-secondary" id="import-config">
                            <i class="icon-import"></i>
                            导入
                        </button>
                        <button type="button" class="btn btn-secondary" id="export-config">
                            <i class="icon-export"></i>
                            导出
                        </button>
                    </div>
                </div>
                
                <div class="config-content">
                    <div class="config-sections">
                        <!-- 基础配置 -->
                        <div class="config-section" data-section="basic">
                            <div class="section-header">
                                <h4>基础设置</h4>
                                <div class="section-toggle">
                                    <input type="checkbox" id="section-basic" checked>
                                    <label for="section-basic"></label>
                                </div>
                            </div>
                            <div class="section-content">
                                <div class="form-row">
                                    <div class="form-group">
                                        <label for="config-rows">行数</label>
                                        <div class="input-with-slider">
                                            <input type="number" id="config-rows" name="rows" min="1" max="20" value="5">
                                            <input type="range" id="config-rows-slider" min="1" max="20" value="5">
                                        </div>
                                        <span class="form-help">网格的行数 (1-20)</span>
                                    </div>
                                    <div class="form-group">
                                        <label for="config-cols">列数</label>
                                        <div class="input-with-slider">
                                            <input type="number" id="config-cols" name="cols" min="1" max="20" value="5">
                                            <input type="range" id="config-cols-slider" min="1" max="20" value="5">
                                        </div>
                                        <span class="form-help">网格的列数 (1-20)</span>
                                    </div>
                                </div>
                                
                                <div class="form-row">
                                    <div class="form-group">
                                        <label for="config-cell-size">单元格大小</label>
                                        <select id="config-cell-size" name="cellSize">
                                            <option value="small">小 (80px)</option>
                                            <option value="medium" selected>中 (120px)</option>
                                            <option value="large">大 (160px)</option>
                                            <option value="xlarge">超大 (200px)</option>
                                        </select>
                                    </div>
                                    <div class="form-group">
                                        <label for="config-grid-gap">网格间距</label>
                                        <div class="input-with-slider">
                                            <input type="number" id="config-grid-gap" name="gridGap" min="4" max="24" value="12">
                                            <input type="range" id="config-grid-gap-slider" min="4" max="24" value="12">
                                        </div>
                                        <span class="form-help">单元格之间的间距 (4-24px)</span>
                                    </div>
                                </div>
                                
                                <div class="form-row">
                                    <div class="form-group">
                                        <label for="config-refresh-interval">刷新间隔 (秒)</label>
                                        <div class="input-with-slider">
                                            <input type="number" id="config-refresh-interval" name="refreshInterval" min="1" max="60" value="5">
                                            <input type="range" id="config-refresh-interval-slider" min="1" max="60" value="5">
                                        </div>
                                        <span class="form-help">网格数据自动刷新间隔</span>
                                    </div>
                                    <div class="form-group">
                                        <label for="config-max-clients">最大客户机数</label>
                                        <input type="number" id="config-max-clients" name="maxClients" min="1" max="400" value="25">
                                        <span class="form-help">网格支持的最大客户机数量</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        <!-- 显示配置 -->
                        <div class="config-section" data-section="display">
                            <div class="section-header">
                                <h4>显示设置</h4>
                                <div class="section-toggle">
                                    <input type="checkbox" id="section-display" checked>
                                    <label for="section-display"></label>
                                </div>
                            </div>
                            <div class="section-content">
                                <div class="form-row">
                                    <div class="form-group checkbox-group">
                                        <label class="checkbox-label">
                                            <input type="checkbox" id="config-auto-assign" name="autoAssign" checked>
                                            <span class="checkmark"></span>
                                            自动分配位置
                                        </label>
                                        <span class="form-help">新连接的客户机自动分配到空闲位置</span>
                                    </div>
                                    <div class="form-group checkbox-group">
                                        <label class="checkbox-label">
                                            <input type="checkbox" id="config-show-empty" name="showEmptyCells" checked>
                                            <span class="checkmark"></span>
                                            显示空单元格
                                        </label>
                                        <span class="form-help">显示网格中的空闲位置</span>
                                    </div>
                                </div>
                                
                                <div class="form-row">
                                    <div class="form-group checkbox-group">
                                        <label class="checkbox-label">
                                            <input type="checkbox" id="config-show-tooltips" name="showTooltips" checked>
                                            <span class="checkmark"></span>
                                            显示工具提示
                                        </label>
                                        <span class="form-help">鼠标悬停时显示详细信息</span>
                                    </div>
                                    <div class="form-group checkbox-group">
                                        <label class="checkbox-label">
                                            <input type="checkbox" id="config-show-indicators" name="showStatusIndicators" checked>
                                            <span class="checkmark"></span>
                                            显示状态指示器
                                        </label>
                                        <span class="form-help">显示客户机状态指示器</span>
                                    </div>
                                </div>
                                
                                <div class="form-row">
                                    <div class="form-group checkbox-group">
                                        <label class="checkbox-label">
                                            <input type="checkbox" id="config-animations" name="enableAnimations" checked>
                                            <span class="checkmark"></span>
                                            启用动画效果
                                        </label>
                                        <span class="form-help">启用状态变化和交互动画</span>
                                    </div>
                                    <div class="form-group checkbox-group">
                                        <label class="checkbox-label">
                                            <input type="checkbox" id="config-compact-mode" name="compactMode">
                                            <span class="checkmark"></span>
                                            紧凑模式
                                        </label>
                                        <span class="form-help">减少间距和字体大小</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        <!-- 主题配置 -->
                        <div class="config-section" data-section="theme">
                            <div class="section-header">
                                <h4>主题设置</h4>
                                <div class="section-toggle">
                                    <input type="checkbox" id="section-theme" checked>
                                    <label for="section-theme"></label>
                                </div>
                            </div>
                            <div class="section-content">
                                <div class="form-group">
                                    <label>主题选择</label>
                                    <div class="theme-selector">
                                        <div class="theme-option" data-theme="default">
                                            <div class="theme-preview default-theme"></div>
                                            <span>默认</span>
                                        </div>
                                        <div class="theme-option" data-theme="dark">
                                            <div class="theme-preview dark-theme"></div>
                                            <span>深色</span>
                                        </div>
                                        <div class="theme-option" data-theme="blue">
                                            <div class="theme-preview blue-theme"></div>
                                            <span>蓝色</span>
                                        </div>
                                        <div class="theme-option" data-theme="green">
                                            <div class="theme-preview green-theme"></div>
                                            <span>绿色</span>
                                        </div>
                                    </div>
                                </div>
                                
                                <div class="form-group">
                                    <label for="config-border-radius">圆角大小</label>
                                    <div class="input-with-slider">
                                        <input type="number" id="config-border-radius" name="borderRadius" min="0" max="20" value="8">
                                        <input type="range" id="config-border-radius-slider" min="0" max="20" value="8">
                                    </div>
                                    <span class="form-help">单元格圆角大小 (0-20px)</span>
                                </div>
                            </div>
                        </div>
                        
                        <!-- 高级配置 -->
                        ${this.options.enableAdvanced ? `
                        <div class="config-section" data-section="advanced">
                            <div class="section-header">
                                <h4>高级设置</h4>
                                <div class="section-toggle">
                                    <input type="checkbox" id="section-advanced">
                                    <label for="section-advanced"></label>
                                </div>
                            </div>
                            <div class="section-content">
                                <div class="form-group">
                                    <label for="config-json">JSON配置</label>
                                    <textarea id="config-json" name="jsonConfig" rows="8" placeholder="在此输入JSON格式的配置..."></textarea>
                                    <span class="form-help">直接编辑JSON格式的配置</span>
                                </div>
                                <div class="form-actions">
                                    <button type="button" class="btn btn-secondary" id="validate-json">验证JSON</button>
                                    <button type="button" class="btn btn-primary" id="apply-json">应用JSON</button>
                                </div>
                            </div>
                        </div>
                        ` : ''}
                    </div>
                    
                    <!-- 预览区域 -->
                    ${this.options.showPreview ? `
                    <div class="config-preview">
                        <div class="preview-header">
                            <h4>实时预览</h4>
                            <div class="preview-info">
                                <span class="preview-size" id="preview-size">5×5</span>
                                <span class="preview-capacity" id="preview-capacity">25个位置</span>
                            </div>
                        </div>
                        <div class="preview-content">
                            <div class="preview-grid" id="preview-grid">
                                <!-- 预览网格将在这里生成 -->
                            </div>
                        </div>
                    </div>
                    ` : ''}
                </div>
                
                <div class="config-footer">
                    <div class="config-status">
                        <span class="status-indicator" id="config-status"></span>
                        <span class="status-text" id="config-status-text">配置有效</span>
                    </div>
                    <div class="config-actions">
                        <button type="button" class="btn btn-secondary" id="cancel-config">取消</button>
                        <button type="button" class="btn btn-primary" id="save-config">保存配置</button>
                    </div>
                </div>
            </div>
        `;
        
        this.cacheElements();
    }

    /**
     * 缓存DOM元素
     */
    cacheElements() {
        // 输入元素
        this.inputs = {
            rows: document.getElementById('config-rows'),
            cols: document.getElementById('config-cols'),
            cellSize: document.getElementById('config-cell-size'),
            gridGap: document.getElementById('config-grid-gap'),
            refreshInterval: document.getElementById('config-refresh-interval'),
            maxClients: document.getElementById('config-max-clients'),
            autoAssign: document.getElementById('config-auto-assign'),
            showEmptyCells: document.getElementById('config-show-empty'),
            showTooltips: document.getElementById('config-show-tooltips'),
            showStatusIndicators: document.getElementById('config-show-indicators'),
            enableAnimations: document.getElementById('config-animations'),
            compactMode: document.getElementById('config-compact-mode'),
            borderRadius: document.getElementById('config-border-radius'),
            jsonConfig: document.getElementById('config-json')
        };
        
        // 滑块元素
        this.sliders = {
            rows: document.getElementById('config-rows-slider'),
            cols: document.getElementById('config-cols-slider'),
            gridGap: document.getElementById('config-grid-gap-slider'),
            refreshInterval: document.getElementById('config-refresh-interval-slider'),
            borderRadius: document.getElementById('config-border-radius-slider')
        };
        
        // 其他元素
        this.previewGrid = document.getElementById('preview-grid');
        this.previewSize = document.getElementById('preview-size');
        this.previewCapacity = document.getElementById('preview-capacity');
        this.statusIndicator = document.getElementById('config-status');
        this.statusText = document.getElementById('config-status-text');
        this.themeSelector = document.querySelector('.theme-selector');
    }

    /**
     * 设置验证器
     */
    setupValidators() {
        // 行数验证
        this.validators.set('rows', (value) => {
            const num = parseInt(value);
            if (isNaN(num) || num < 1 || num > 20) {
                return { valid: false, message: '行数必须在1-20之间' };
            }
            return { valid: true };
        });
        
        // 列数验证
        this.validators.set('cols', (value) => {
            const num = parseInt(value);
            if (isNaN(num) || num < 1 || num > 20) {
                return { valid: false, message: '列数必须在1-20之间' };
            }
            return { valid: true };
        });
        
        // 刷新间隔验证
        this.validators.set('refreshInterval', (value) => {
            const num = parseInt(value);
            if (isNaN(num) || num < 1 || num > 60) {
                return { valid: false, message: '刷新间隔必须在1-60秒之间' };
            }
            return { valid: true };
        });
        
        // 最大客户机数验证
        this.validators.set('maxClients', (value) => {
            const num = parseInt(value);
            const maxPossible = this.config.rows * this.config.cols;
            if (isNaN(num) || num < 1) {
                return { valid: false, message: '最大客户机数必须大于0' };
            }
            if (num > maxPossible) {
                return { valid: false, message: `最大客户机数不能超过网格容量 (${maxPossible})` };
            }
            return { valid: true };
        });
        
        // JSON配置验证
        this.validators.set('jsonConfig', (value) => {
            if (!value.trim()) return { valid: true };
            
            try {
                const config = JSON.parse(value);
                // 验证配置结构
                const requiredFields = ['rows', 'cols', 'cellSize'];
                for (const field of requiredFields) {
                    if (!(field in config)) {
                        return { valid: false, message: `缺少必需字段: ${field}` };
                    }
                }
                return { valid: true };
            } catch (error) {
                return { valid: false, message: `JSON格式错误: ${error.message}` };
            }
        });
    }

    /**
     * 绑定事件
     */
    bindEvents() {
        // 输入框和滑块同步
        Object.keys(this.sliders).forEach(key => {
            const input = this.inputs[key];
            const slider = this.sliders[key];
            
            if (input && slider) {
                input.addEventListener('input', (e) => {
                    slider.value = e.target.value;
                    this.handleConfigChange(key, e.target.value);
                });
                
                slider.addEventListener('input', (e) => {
                    input.value = e.target.value;
                    this.handleConfigChange(key, e.target.value);
                });
            }
        });
        
        // 其他输入元素
        Object.keys(this.inputs).forEach(key => {
            const input = this.inputs[key];
            if (input && !this.sliders[key]) {
                if (input.type === 'checkbox') {
                    input.addEventListener('change', (e) => {
                        this.handleConfigChange(key, e.target.checked);
                    });
                } else {
                    input.addEventListener('input', (e) => {
                        this.handleConfigChange(key, e.target.value);
                    });
                }
            }
        });
        
        // 主题选择
        if (this.themeSelector) {
            this.themeSelector.addEventListener('click', (e) => {
                const themeOption = e.target.closest('.theme-option');
                if (themeOption) {
                    const theme = themeOption.dataset.theme;
                    this.selectTheme(theme);
                }
            });
        }
        
        // 节区折叠
        document.querySelectorAll('.section-toggle input').forEach(toggle => {
            toggle.addEventListener('change', (e) => {
                const section = e.target.closest('.config-section');
                const content = section.querySelector('.section-content');
                if (e.target.checked) {
                    content.style.display = 'block';
                } else {
                    content.style.display = 'none';
                }
            });
        });
        
        // 按钮事件
        document.getElementById('reset-config')?.addEventListener('click', () => this.resetConfig());
        document.getElementById('import-config')?.addEventListener('click', () => this.importConfig());
        document.getElementById('export-config')?.addEventListener('click', () => this.exportConfig());
        document.getElementById('validate-json')?.addEventListener('click', () => this.validateJSON());
        document.getElementById('apply-json')?.addEventListener('click', () => this.applyJSON());
        document.getElementById('cancel-config')?.addEventListener('click', () => this.cancel());
        document.getElementById('save-config')?.addEventListener('click', () => this.save());
    }

    /**
     * 处理配置变化
     */
    handleConfigChange(key, value) {
        // 更新配置
        if (typeof value === 'string' && !isNaN(value)) {
            this.config[key] = parseInt(value);
        } else {
            this.config[key] = value;
        }
        
        // 验证配置
        if (this.options.validateOnChange) {
            this.validateConfig();
        }
        
        // 更新预览
        if (this.options.showPreview) {
            this.updatePreview();
        }
        
        // 自动保存
        if (this.options.autoSave) {
            this.saveToLocal();
        }
        
        // 通知监听器
        this.notifyChange(key, value);
    }

    /**
     * 选择主题
     */
    selectTheme(theme) {
        // 更新选中状态
        document.querySelectorAll('.theme-option').forEach(option => {
            option.classList.remove('selected');
        });
        document.querySelector(`[data-theme="${theme}"]`).classList.add('selected');
        
        // 更新配置
        this.config.theme = theme;
        this.handleConfigChange('theme', theme);
    }

    /**
     * 更新预览
     */
    updatePreview() {
        if (!this.previewGrid) return;
        
        const { rows, cols, cellSize, gridGap, borderRadius } = this.config;
        
        // 更新预览信息
        this.previewSize.textContent = `${rows}×${cols}`;
        this.previewCapacity.textContent = `${rows * cols}个位置`;
        
        // 清空预览网格
        this.previewGrid.innerHTML = '';
        
        // 设置网格样式
        const cellSizeMap = {
            small: 20,
            medium: 30,
            large: 40,
            xlarge: 50
        };
        
        const cellPx = cellSizeMap[cellSize] || 30;
        
        this.previewGrid.style.display = 'grid';
        this.previewGrid.style.gridTemplateColumns = `repeat(${cols}, ${cellPx}px)`;
        this.previewGrid.style.gridTemplateRows = `repeat(${rows}, ${cellPx}px)`;
        this.previewGrid.style.gap = `${Math.max(2, gridGap / 4)}px`;
        
        // 创建预览单元格
        const totalCells = rows * cols;
        const sampleClients = Math.min(Math.floor(totalCells * 0.3), 8); // 30%的单元格有客户机
        
        for (let i = 0; i < totalCells; i++) {
            const cell = document.createElement('div');
            cell.className = 'preview-cell';
            cell.style.borderRadius = `${borderRadius / 2}px`;
            
            if (i < sampleClients) {
                // 有客户机的单元格
                const statuses = ['online', 'offline', 'connecting', 'transferring'];
                const status = statuses[i % statuses.length];
                cell.classList.add(`status-${status}`);
                
                const dot = document.createElement('div');
                dot.className = 'preview-status-dot';
                cell.appendChild(dot);
            } else {
                // 空单元格
                cell.classList.add('empty');
            }
            
            this.previewGrid.appendChild(cell);
        }
    }

    /**
     * 验证配置
     */
    validateConfig() {
        const errors = [];
        
        // 验证各个字段
        Object.keys(this.validators).forEach(key => {
            const validator = this.validators.get(key);
            const value = key === 'jsonConfig' ? this.inputs[key]?.value : this.config[key];
            
            if (value !== undefined && value !== null) {
                const result = validator(value);
                if (!result.valid) {
                    errors.push(`${key}: ${result.message}`);
                }
            }
        });
        
        // 更新状态显示
        if (errors.length === 0) {
            this.setStatus('valid', '配置有效');
        } else {
            this.setStatus('invalid', errors[0]); // 显示第一个错误
        }
        
        return errors.length === 0;
    }

    /**
     * 设置状态
     */
    setStatus(type, message) {
        if (this.statusIndicator) {
            this.statusIndicator.className = `status-indicator ${type}`;
        }
        if (this.statusText) {
            this.statusText.textContent = message;
        }
    }

    /**
     * 加载配置
     */
    loadConfig(config = null) {
        const configToLoad = config || this.loadFromLocal() || this.config;
        
        // 更新内部配置
        this.config = { ...this.config, ...configToLoad };
        
        // 更新界面
        this.updateInterface();
        
        // 更新预览
        if (this.options.showPreview) {
            this.updatePreview();
        }
    }

    /**
     * 更新界面
     */
    updateInterface() {
        // 更新输入框
        Object.keys(this.inputs).forEach(key => {
            const input = this.inputs[key];
            const value = this.config[key];
            
            if (input && value !== undefined) {
                if (input.type === 'checkbox') {
                    input.checked = value;
                } else {
                    input.value = value;
                }
            }
        });
        
        // 更新滑块
        Object.keys(this.sliders).forEach(key => {
            const slider = this.sliders[key];
            const value = this.config[key];
            
            if (slider && value !== undefined) {
                slider.value = value;
            }
        });
        
        // 更新主题选择
        if (this.themeSelector) {
            document.querySelectorAll('.theme-option').forEach(option => {
                option.classList.remove('selected');
            });
            const selectedTheme = document.querySelector(`[data-theme="${this.config.theme}"]`);
            if (selectedTheme) {
                selectedTheme.classList.add('selected');
            }
        }
        
        // 更新JSON配置
        if (this.inputs.jsonConfig) {
            this.inputs.jsonConfig.value = JSON.stringify(this.config, null, 2);
        }
    }

    /**
     * 重置配置
     */
    resetConfig() {
        const defaultConfig = {
            rows: 5,
            cols: 5,
            cellSize: 'medium',
            autoAssign: true,
            refreshInterval: 5,
            maxClients: 25,
            showEmptyCells: true,
            enableAnimations: true,
            theme: 'default',
            gridGap: 12,
            borderRadius: 8,
            showTooltips: true,
            showStatusIndicators: true,
            compactMode: false
        };
        
        this.loadConfig(defaultConfig);
        this.setStatus('valid', '配置已重置');
    }

    /**
     * 导入配置
     */
    importConfig() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        
        input.onchange = (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    try {
                        const config = JSON.parse(e.target.result);
                        this.loadConfig(config);
                        this.setStatus('valid', '配置导入成功');
                    } catch (error) {
                        this.setStatus('invalid', `导入失败: ${error.message}`);
                    }
                };
                reader.readAsText(file);
            }
        };
        
        input.click();
    }

    /**
     * 导出配置
     */
    exportConfig() {
        const configJson = JSON.stringify(this.config, null, 2);
        const blob = new Blob([configJson], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = `grid-config-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        
        URL.revokeObjectURL(url);
        this.setStatus('valid', '配置导出成功');
    }

    /**
     * 验证JSON
     */
    validateJSON() {
        const jsonValue = this.inputs.jsonConfig?.value;
        if (!jsonValue) {
            this.setStatus('invalid', 'JSON配置为空');
            return;
        }
        
        const result = this.validators.get('jsonConfig')(jsonValue);
        if (result.valid) {
            this.setStatus('valid', 'JSON配置有效');
        } else {
            this.setStatus('invalid', result.message);
        }
    }

    /**
     * 应用JSON配置
     */
    applyJSON() {
        const jsonValue = this.inputs.jsonConfig?.value;
        if (!jsonValue) return;
        
        try {
            const config = JSON.parse(jsonValue);
            this.loadConfig(config);
            this.setStatus('valid', 'JSON配置已应用');
        } catch (error) {
            this.setStatus('invalid', `应用失败: ${error.message}`);
        }
    }

    /**
     * 保存配置
     */
    save() {
        if (!this.validateConfig()) {
            return false;
        }
        
        // 触发保存事件
        this.dispatchEvent('configSave', { config: this.config });
        
        // 保存到本地存储
        this.saveToLocal();
        
        this.setStatus('valid', '配置保存成功');
        return true;
    }

    /**
     * 取消配置
     */
    cancel() {
        // 重新加载原始配置
        this.loadConfig();
        
        // 触发取消事件
        this.dispatchEvent('configCancel');
    }

    /**
     * 保存到本地存储
     */
    saveToLocal() {
        try {
            localStorage.setItem('gridConfig', JSON.stringify(this.config));
        } catch (error) {
            console.error('保存配置到本地存储失败:', error);
        }
    }

    /**
     * 从本地存储加载
     */
    loadFromLocal() {
        try {
            const saved = localStorage.getItem('gridConfig');
            return saved ? JSON.parse(saved) : null;
        } catch (error) {
            console.error('从本地存储加载配置失败:', error);
            return null;
        }
    }

    /**
     * 添加变化监听器
     */
    addChangeListener(listener) {
        this.changeListeners.add(listener);
    }

    /**
     * 移除变化监听器
     */
    removeChangeListener(listener) {
        this.changeListeners.delete(listener);
    }

    /**
     * 通知变化
     */
    notifyChange(key, value) {
        this.changeListeners.forEach(listener => {
            try {
                listener(key, value, this.config);
            } catch (error) {
                console.error('配置变化监听器错误:', error);
            }
        });
    }

    /**
     * 分发事件
     */
    dispatchEvent(eventName, detail = {}) {
        const event = new CustomEvent(eventName, {
            detail: { ...detail, gridConfig: this },
            bubbles: true,
            cancelable: true
        });
        this.container.dispatchEvent(event);
    }

    /**
     * 获取当前配置
     */
    getConfig() {
        return { ...this.config };
    }

    /**
     * 设置配置
     */
    setConfig(config) {
        this.loadConfig(config);
    }

    /**
     * 销毁组件
     */
    destroy() {
        this.changeListeners.clear();
        this.validators.clear();
        
        if (this.container) {
            this.container.innerHTML = '';
        }
    }
}

// 导出类
if (typeof module !== 'undefined' && module.exports) {
    module.exports = GridConfig;
} else {
    window.GridConfig = GridConfig;
}