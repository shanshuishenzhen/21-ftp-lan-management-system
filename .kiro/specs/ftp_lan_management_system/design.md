# 设计文档

## 概述

FTP局域网文件传输管理系统是一个基于客户端-服务器架构的集成化管理平台，作为主系统的子程序提供文件传输管理功能。系统采用分层架构设计，包含FTP服务层、管理控制层、API接口层和客户端代理层，通过标准化的REST API接口与主系统进行集成。

## 架构

### 系统架构图

```mermaid
graph TB
    subgraph "主系统"
        MS[主系统程序]
    end
    
    subgraph "FTP管理系统"
        subgraph "API接口层"
            GW[API网关]
            AUTH[认证中间件]
            RATE[速率限制中间件]
        end
        
        subgraph "业务逻辑层"
            UM[用户管理服务]
            FM[文件管理服务]
            CM[客户端管理服务]
            SM[软件控制服务]
            LOG[日志服务]
        end
        
        subgraph "数据访问层"
            DB[(数据库)]
            FS[文件存储]
            CACHE[缓存]
        end
        
        subgraph "FTP服务层"
            FTP[FTP服务器]
            CTRL[传输控制器]
        end
    end
    
    subgraph "客户端网络"
        C1[客户端1]
        C2[客户端2]
        CN[客户端N]
    end
    
    MS --> GW
    GW --> AUTH
    AUTH --> UM
    AUTH --> FM
    AUTH --> CM
    AUTH --> SM
    
    UM --> DB
    FM --> FS
    CM --> CACHE
    SM --> LOG
    
    FTP --> C1
    FTP --> C2
    FTP --> CN
    
    CTRL --> FTP
    FM --> CTRL
```

### 技术栈选择

- **后端框架**: Node.js + Express.js (轻量级，易于集成)
- **FTP服务**: 自定义FTP服务器基于Node.js net模块
- **数据库**: SQLite (嵌入式，便于部署) + Redis (缓存和会话管理)
- **API文档**: OpenAPI 3.0 + Swagger UI
- **客户端代理**: Python客户端程序 (跨平台兼容性)
- **通信协议**: FTP (文件传输) + HTTP REST API (管理接口)

## 组件和接口

### 1. API网关组件

**职责**: 统一入口，路由分发，认证授权

**接口定义**:
```typescript
interface APIGateway {
  // 路由配置
  routes: {
    '/api/v1/auth/*': AuthService,
    '/api/v1/users/*': UserManagementService,
    '/api/v1/files/*': FileManagementService,
    '/api/v1/clients/*': ClientManagementService,
    '/api/v1/software/*': SoftwareControlService,
    '/api/v1/logs/*': LogService
  }
  
  // 中间件
  middleware: [
    corsHandler(),
    rateLimiter(),
    authValidator(),
    requestLogger()
  ]
}
```

### 2. 用户管理服务

**职责**: 用户认证，权限管理，账号生命周期

**核心接口**:
```typescript
interface UserManagementService {
  // 用户认证
  authenticate(username: string, password: string): Promise<AuthToken>
  
  // 用户管理
  createUser(userData: UserCreateRequest): Promise<User>
  updateUser(userId: string, userData: UserUpdateRequest): Promise<User>
  deleteUser(userId: string): Promise<boolean>
  listUsers(filters: UserFilters): Promise<User[]>
  
  // 权限管理
  assignPermissions(userId: string, permissions: Permission[]): Promise<boolean>
  revokePermissions(userId: string, permissions: Permission[]): Promise<boolean>
}
```

### 3. 文件管理服务

**职责**: 文件传输控制，路径验证，完整性检查

**核心接口**:
```typescript
interface FileManagementService {
  // 文件传输
  uploadFile(clientId: string, filePath: string, fileData: Buffer): Promise<TransferResult>
  downloadFile(clientId: string, filePath: string): Promise<FileStream>
  deleteFile(clientId: string, filePath: string): Promise<boolean>
  
  // 路径管理
  validatePath(clientId: string, path: string): Promise<boolean>
  listAllowedPaths(clientId: string): Promise<string[]>
  setAllowedPaths(clientId: string, paths: string[]): Promise<boolean>
  
  // 传输控制
  setTransferRate(clientId: string, rateLimit: number): Promise<boolean>
  getTransferStatus(transferId: string): Promise<TransferStatus>
}
```

### 4. 客户端管理服务

**职责**: 连接状态监控，客户端配置，会话管理

**核心接口**:
```typescript
interface ClientManagementService {
  // 连接管理
  getConnectedClients(): Promise<ClientInfo[]>
  disconnectClient(clientId: string): Promise<boolean>
  getClientStatus(clientId: string): Promise<ClientStatus>
  
  // 客户端配置
  updateClientConfig(clientId: string, config: ClientConfig): Promise<boolean>
  getClientConfig(clientId: string): Promise<ClientConfig>
  
  // 会话管理
  createSession(clientId: string): Promise<Session>
  terminateSession(sessionId: string): Promise<boolean>
}
```

### 5. 软件控制服务

**职责**: 远程软件控制，白名单管理，执行监控

**核心接口**:
```typescript
interface SoftwareControlService {
  // 软件控制
  startSoftware(clientId: string, softwareName: string): Promise<boolean>
  stopSoftware(clientId: string, softwareName: string): Promise<boolean>
  getSoftwareStatus(clientId: string): Promise<SoftwareStatus[]>
  
  // 白名单管理
  setAllowedSoftware(clientId: string, softwareList: string[]): Promise<boolean>
  getAllowedSoftware(clientId: string): Promise<string[]>
  
  // 执行监控
  monitorSoftwareExecution(clientId: string): Promise<ExecutionLog[]>
}
```

## 数据模型

### 用户模型
```typescript
interface User {
  id: string
  username: string
  passwordHash: string
  permissions: Permission[]
  createdAt: Date
  updatedAt: Date
  isActive: boolean
}

interface Permission {
  resource: string  // 'files', 'software', 'clients'
  actions: string[] // ['read', 'write', 'delete', 'execute']
  constraints?: {
    paths?: string[]
    clients?: string[]
    rateLimit?: number
  }
}
```

### 客户端模型
```typescript
interface Client {
  id: string
  ipAddress: string
  macAddress: string
  hostname: string
  userId: string
  status: 'connected' | 'disconnected' | 'error'
  lastSeen: Date
  config: ClientConfig
}

interface ClientConfig {
  allowedPaths: string[]
  allowedSoftware: string[]
  transferRateLimit: number
  sessionTimeout: number
}
```

### 文件传输模型
```typescript
interface FileTransfer {
  id: string
  clientId: string
  userId: string
  filePath: string
  direction: 'upload' | 'download'
  status: 'pending' | 'in_progress' | 'completed' | 'failed'
  progress: number
  startTime: Date
  endTime?: Date
  errorMessage?: string
}
```

## API接口规范

### 基础配置

**基础URL**: `http://localhost:8080/api/v1`
**认证方式**: Bearer Token (JWT)
**内容类型**: `application/json`

### 核心API端点

#### 1. 认证接口
```yaml
POST /auth/login
  请求体:
    username: string
    password: string
  响应:
    token: string
    expiresIn: number
    user: User

POST /auth/logout
  请求头: Authorization: Bearer <token>
  响应: { success: boolean }
```

#### 2. 用户管理接口
```yaml
GET /users
  查询参数: page, limit, status
  响应: { users: User[], total: number }

POST /users
  请求体: UserCreateRequest
  响应: User

PUT /users/{userId}
  请求体: UserUpdateRequest
  响应: User

DELETE /users/{userId}
  响应: { success: boolean }
```

#### 3. 文件管理接口
```yaml
POST /files/upload
  请求体: FormData (file, clientId, targetPath)
  响应: TransferResult

GET /files/download/{clientId}
  查询参数: filePath
  响应: FileStream

DELETE /files/{clientId}
  查询参数: filePath
  响应: { success: boolean }

GET /files/transfers
  查询参数: clientId, status
  响应: { transfers: FileTransfer[] }
```

#### 4. 客户端管理接口
```yaml
GET /clients
  响应: { clients: Client[] }

GET /clients/{clientId}
  响应: Client

POST /clients/{clientId}/disconnect
  响应: { success: boolean }

PUT /clients/{clientId}/config
  请求体: ClientConfig
  响应: ClientConfig
```

#### 5. 软件控制接口
```yaml
POST /software/{clientId}/start
  请求体: { softwareName: string }
  响应: { success: boolean }

POST /software/{clientId}/stop
  请求体: { softwareName: string }
  响应: { success: boolean }

GET /software/{clientId}/status
  响应: { software: SoftwareStatus[] }

PUT /software/{clientId}/whitelist
  请求体: { softwareList: string[] }
  响应: { success: boolean }
```

### 错误处理

**标准错误响应格式**:
```typescript
interface ErrorResponse {
  error: {
    code: string
    message: string
    details?: any
  }
  timestamp: string
  path: string
}
```

**错误代码定义**:
- `AUTH_001`: 认证失败
- `AUTH_002`: 权限不足
- `USER_001`: 用户不存在
- `CLIENT_001`: 客户端未连接
- `FILE_001`: 文件路径不允许
- `TRANSFER_001`: 传输速率超限
- `SOFTWARE_001`: 软件不在白名单

## 错误处理

### 错误分类和处理策略

1. **认证错误**
   - 无效凭证: 返回401，记录失败尝试
   - 权限不足: 返回403，记录权限违规
   - Token过期: 返回401，要求重新认证

2. **业务逻辑错误**
   - 文件路径违规: 返回400，阻止操作并记录
   - 软件执行限制: 返回403，终止进程并通知
   - 传输速率超限: 返回429，应用速率限制

3. **系统错误**
   - 数据库连接失败: 返回500，启用降级模式
   - FTP服务异常: 返回503，尝试服务重启
   - 网络连接中断: 自动重连，记录连接状态

### 容错机制

- **自动重试**: 网络操作失败时自动重试3次
- **降级服务**: 数据库不可用时使用缓存数据
- **熔断器**: 连续失败时暂停服务调用
- **健康检查**: 定期检查各组件状态

## 测试策略

### 单元测试
- **覆盖率目标**: 80%以上
- **测试框架**: Jest + Supertest
- **测试重点**: 业务逻辑，数据验证，错误处理

### 集成测试
- **API接口测试**: 所有REST端点的完整流程测试
- **FTP功能测试**: 文件传输的各种场景测试
- **客户端集成测试**: 模拟客户端连接和操作

### 性能测试
- **并发连接测试**: 支持100个并发客户端连接
- **文件传输测试**: 大文件传输的稳定性和速度
- **API响应时间**: 95%的请求响应时间小于200ms

### 安全测试
- **认证绕过测试**: 验证认证机制的安全性
- **权限提升测试**: 确保权限控制的有效性
- **注入攻击测试**: SQL注入，路径遍历等安全漏洞测试