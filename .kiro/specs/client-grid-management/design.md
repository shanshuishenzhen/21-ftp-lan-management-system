# 客户机网格管理界面设计文档

## 概述

本文档描述了FTP局域网文件传输管理系统中客户机网格管理界面的技术设计方案，包括架构设计、组件结构、数据流和用户界面设计。

## 架构设计

### 系统架构

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   前端界面      │    │   后端API       │    │   FTP服务器     │
│                 │    │                 │    │                 │
│ ┌─────────────┐ │    │ ┌─────────────┐ │    │ ┌─────────────┐ │
│ │ 网格组件    │ │◄──►│ │ 客户机API   │ │◄──►│ │ 连接管理器  │ │
│ └─────────────┘ │    │ └─────────────┘ │    │ └─────────────┘ │
│ ┌─────────────┐ │    │ ┌─────────────┐ │    │ ┌─────────────┐ │
│ │ 配置管理    │ │◄──►│ │ 配置API     │ │◄──►│ │ 状态监控器  │ │
│ └─────────────┘ │    │ └─────────────┘ │    │ └─────────────┘ │
│ ┌─────────────┐ │    │ ┌─────────────┐ │    │                 │
│ │ 实时更新    │ │◄──►│ │ WebSocket   │ │    │                 │
│ └─────────────┘ │    │ └─────────────┘ │    │                 │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

### 技术栈

- **前端**: HTML5, CSS3, JavaScript (ES6+), WebSocket
- **后端**: Node.js, Express.js, Socket.io
- **数据存储**: SQLite (客户机信息), 内存缓存 (实时状态)
- **通信协议**: HTTP REST API, WebSocket (实时更新)

## 组件设计

### 前端组件结构

```
ClientGridManager/
├── components/
│   ├── GridContainer.js          # 网格容器组件
│   ├── ClientCell.js             # 客户机单元格组件
│   ├── GridConfig.js             # 网格配置组件
│   ├── ClientDetails.js          # 客户机详情弹窗
│   └── StatusIndicator.js        # 状态指示器组件
├── services/
│   ├── ClientService.js          # 客户机数据服务
│   ├── WebSocketService.js       # WebSocket通信服务
│   └── ConfigService.js          # 配置管理服务
├── utils/
│   ├── GridCalculator.js         # 网格计算工具
│   └── StatusMapper.js           # 状态映射工具
└── styles/
    ├── grid.css                  # 网格样式
    ├── client-cell.css           # 单元格样式
    └── responsive.css            # 响应式样式
```

### 核心组件设计

#### 1. GridContainer 组件

```javascript
class GridContainer {
  constructor(config) {
    this.rows = config.rows || 5;
    this.cols = config.cols || 5;
    this.clients = new Map();
    this.gridElement = null;
  }

  // 渲染网格
  render() {
    // 创建网格DOM结构
    // 绑定事件处理器
  }

  // 更新客户机状态
  updateClient(clientData) {
    // 更新客户机信息
    // 刷新对应单元格
  }

  // 重新配置网格
  reconfigure(newConfig) {
    // 更新网格尺寸
    // 重新分配客户机位置
  }
}
```

#### 2. ClientCell 组件

```javascript
class ClientCell {
  constructor(position, clientData = null) {
    this.position = position;
    this.clientData = clientData;
    this.element = null;
    this.status = 'empty';
  }

  // 渲染单元格
  render() {
    // 创建单元格DOM
    // 设置状态样式
    // 绑定点击事件
  }

  // 更新客户机数据
  updateData(clientData) {
    // 更新客户机信息
    // 刷新显示状态
  }

  // 设置状态
  setStatus(status) {
    // 更新状态类名
    // 应用对应样式
  }
}
```

## 数据模型

### 客户机数据模型

```typescript
interface ClientData {
  id: string;                    // 客户机唯一标识
  ipAddress: string;             // IP地址
  macAddress?: string;           // MAC地址
  hostname?: string;             // 主机名
  userId?: string;               // 关联用户ID
  status: ClientStatus;          // 连接状态
  lastSeen: Date;               // 最后活动时间
  connectedAt: Date;            // 连接时间
  transferStats: {              // 传输统计
    uploadBytes: number;
    downloadBytes: number;
    fileCount: number;
  };
  gridPosition?: {              // 网格位置
    row: number;
    col: number;
  };
}

enum ClientStatus {
  ONLINE = 'online',            // 在线
  OFFLINE = 'offline',          // 离线
  CONNECTING = 'connecting',    // 连接中
  IDLE = 'idle',               // 空闲
  TRANSFERRING = 'transferring' // 传输中
}
```

### 网格配置模型

```typescript
interface GridConfig {
  rows: number;                 // 行数 (2-10)
  cols: number;                 // 列数 (2-10)
  cellSize: 'small' | 'medium' | 'large';  // 单元格大小
  autoAssign: boolean;          // 自动分配位置
  showEmptyCells: boolean;      // 显示空单元格
  refreshInterval: number;      // 刷新间隔(秒)
}
```

## API设计

### REST API端点

```
GET    /api/v1/clients/grid           # 获取网格客户机数据
GET    /api/v1/clients/:id            # 获取客户机详情
POST   /api/v1/clients/:id/disconnect # 断开客户机连接
GET    /api/v1/grid/config            # 获取网格配置
PUT    /api/v1/grid/config            # 更新网格配置
POST   /api/v1/grid/assign            # 手动分配客户机位置
```

### WebSocket事件

```javascript
// 客户端监听事件
socket.on('client:connected', (clientData) => {});    // 客户机连接
socket.on('client:disconnected', (clientId) => {});   // 客户机断开
socket.on('client:status', (statusUpdate) => {});     // 状态更新
socket.on('grid:update', (gridData) => {});           // 网格更新

// 客户端发送事件
socket.emit('grid:subscribe');                         // 订阅网格更新
socket.emit('client:disconnect', clientId);           // 请求断开客户机
socket.emit('grid:config', newConfig);                // 更新网格配置
```

## 用户界面设计

### 网格布局

```css
.client-grid {
  display: grid;
  grid-template-columns: repeat(var(--cols), 1fr);
  grid-template-rows: repeat(var(--rows), 1fr);
  gap: 8px;
  padding: 16px;
  max-width: 800px;
  aspect-ratio: 1;
}

.client-cell {
  border: 2px solid #e0e0e0;
  border-radius: 8px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.3s ease;
  min-height: 80px;
}
```

### 状态样式

```css
.client-cell.online {
  background-color: #e8f5e8;
  border-color: #4caf50;
  color: #2e7d32;
}

.client-cell.offline {
  background-color: #ffebee;
  border-color: #f44336;
  color: #c62828;
}

.client-cell.connecting {
  background-color: #fff3e0;
  border-color: #ff9800;
  color: #ef6c00;
  animation: pulse 2s infinite;
}

.client-cell.empty {
  background-color: #fafafa;
  border-color: #e0e0e0;
  color: #9e9e9e;
  border-style: dashed;
}
```

### 响应式设计

```css
/* 桌面端 */
@media (min-width: 1024px) {
  .client-cell {
    min-height: 100px;
    font-size: 14px;
  }
}

/* 平板端 */
@media (max-width: 1023px) and (min-width: 768px) {
  .client-cell {
    min-height: 80px;
    font-size: 12px;
  }
}

/* 移动端 */
@media (max-width: 767px) {
  .client-grid {
    gap: 4px;
    padding: 8px;
  }
  
  .client-cell {
    min-height: 60px;
    font-size: 10px;
    padding: 8px;
  }
}
```

## 实时更新机制

### WebSocket连接管理

```javascript
class WebSocketService {
  constructor() {
    this.socket = null;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
  }

  connect() {
    this.socket = io('/grid', {
      transports: ['websocket'],
      upgrade: false
    });

    this.socket.on('connect', () => {
      console.log('Grid WebSocket connected');
      this.reconnectAttempts = 0;
      this.subscribeToUpdates();
    });

    this.socket.on('disconnect', () => {
      console.log('Grid WebSocket disconnected');
      this.handleReconnect();
    });
  }

  subscribeToUpdates() {
    this.socket.emit('grid:subscribe');
  }

  handleReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      setTimeout(() => {
        this.reconnectAttempts++;
        this.connect();
      }, 1000 * Math.pow(2, this.reconnectAttempts));
    }
  }
}
```

### 状态同步策略

1. **增量更新**: 只传输变化的客户机状态
2. **批量更新**: 将多个状态变化合并为单次更新
3. **冲突解决**: 使用时间戳解决并发更新冲突
4. **离线处理**: 连接恢复后同步离线期间的变化

## 性能优化

### 虚拟化渲染

```javascript
class VirtualGrid {
  constructor(container, config) {
    this.container = container;
    this.config = config;
    this.visibleCells = new Map();
    this.cellPool = [];
  }

  // 只渲染可见区域的单元格
  renderVisibleCells() {
    const viewport = this.getViewport();
    const visibleRange = this.calculateVisibleRange(viewport);
    
    // 回收不可见的单元格
    this.recycleCells(visibleRange);
    
    // 渲染新的可见单元格
    this.renderCells(visibleRange);
  }

  // 单元格对象池管理
  getCellFromPool() {
    return this.cellPool.pop() || new ClientCell();
  }

  returnCellToPool(cell) {
    cell.reset();
    this.cellPool.push(cell);
  }
}
```

### 数据缓存策略

```javascript
class ClientDataCache {
  constructor() {
    this.cache = new Map();
    this.lastUpdate = new Map();
    this.ttl = 30000; // 30秒TTL
  }

  set(clientId, data) {
    this.cache.set(clientId, data);
    this.lastUpdate.set(clientId, Date.now());
  }

  get(clientId) {
    const data = this.cache.get(clientId);
    const updateTime = this.lastUpdate.get(clientId);
    
    if (data && Date.now() - updateTime < this.ttl) {
      return data;
    }
    
    return null;
  }

  cleanup() {
    const now = Date.now();
    for (const [clientId, updateTime] of this.lastUpdate) {
      if (now - updateTime > this.ttl) {
        this.cache.delete(clientId);
        this.lastUpdate.delete(clientId);
      }
    }
  }
}
```

## 错误处理

### 网络错误处理

```javascript
class ErrorHandler {
  static handleNetworkError(error) {
    console.error('Network error:', error);
    
    // 显示用户友好的错误消息
    this.showNotification('网络连接异常，正在尝试重连...', 'warning');
    
    // 启动重连机制
    this.startReconnection();
  }

  static handleDataError(error) {
    console.error('Data error:', error);
    
    // 显示数据错误提示
    this.showNotification('数据加载失败，请刷新页面', 'error');
    
    // 提供手动刷新选项
    this.showRefreshButton();
  }
}
```

## 测试策略

### 单元测试

- 组件渲染测试
- 状态更新逻辑测试
- 网格计算算法测试
- WebSocket通信测试

### 集成测试

- 前后端API集成测试
- 实时更新功能测试
- 多客户机并发测试

### 性能测试

- 大量客户机加载测试
- 频繁状态更新性能测试
- 内存泄漏检测
- 响应时间基准测试

## 部署考虑

### 静态资源优化

- CSS/JS文件压缩和合并
- 图片资源优化
- 浏览器缓存策略
- CDN部署考虑

### 监控和日志

- 前端错误监控
- 性能指标收集
- 用户行为分析
- 服务器日志记录