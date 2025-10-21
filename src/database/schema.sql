-- FTP局域网管理系统数据库表结构
-- 创建时间: 2024-10-17

-- 用户表
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    email TEXT,
    full_name TEXT,
    id_card TEXT,                -- 身份证号码
    role TEXT DEFAULT 'user',    -- 角色：admin, user, guest
    is_active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_login DATETIME
);

-- 权限表
CREATE TABLE IF NOT EXISTS permissions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    resource TEXT NOT NULL, -- 'files', 'software', 'clients', '*'
    actions TEXT NOT NULL,  -- JSON数组: ['read', 'write', 'delete', 'execute']
    constraints TEXT,       -- JSON对象: 路径、客户端、速率限制等约束
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 客户端表
CREATE TABLE IF NOT EXISTS clients (
    id TEXT PRIMARY KEY,
    ip_address TEXT NOT NULL,
    mac_address TEXT,
    hostname TEXT,
    user_id TEXT,
    status TEXT DEFAULT 'disconnected', -- 'connected', 'disconnected', 'error'
    connected_at DATETIME,
    last_seen DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- 客户端配置表
CREATE TABLE IF NOT EXISTS client_configs (
    id TEXT PRIMARY KEY,
    client_id TEXT NOT NULL,
    allowed_paths TEXT,         -- JSON数组: 允许的文件路径
    allowed_software TEXT,      -- JSON数组: 允许的软件列表
    transfer_rate_limit INTEGER DEFAULT 0, -- 传输速率限制(KB/s), 0表示无限制
    session_timeout INTEGER DEFAULT 3600,  -- 会话超时时间(秒)
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
);

-- 文件传输记录表
CREATE TABLE IF NOT EXISTS file_transfers (
    id TEXT PRIMARY KEY,
    client_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    file_path TEXT NOT NULL,
    file_size INTEGER,
    direction TEXT NOT NULL,    -- 'upload', 'download'
    status TEXT DEFAULT 'pending', -- 'pending', 'in_progress', 'completed', 'failed', 'cancelled'
    progress INTEGER DEFAULT 0, -- 传输进度百分比
    transfer_rate INTEGER,      -- 实际传输速率(KB/s)
    start_time DATETIME,
    end_time DATETIME,
    error_message TEXT,
    checksum TEXT,              -- 文件校验和
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 软件控制记录表
CREATE TABLE IF NOT EXISTS software_controls (
    id TEXT PRIMARY KEY,
    client_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    software_name TEXT NOT NULL,
    action TEXT NOT NULL,       -- 'start', 'stop', 'kill'
    status TEXT DEFAULT 'pending', -- 'pending', 'success', 'failed'
    process_id INTEGER,
    command_line TEXT,
    result_message TEXT,
    executed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 系统日志表
CREATE TABLE IF NOT EXISTS system_logs (
    id TEXT PRIMARY KEY,
    level TEXT NOT NULL,        -- 'debug', 'info', 'warn', 'error'
    category TEXT NOT NULL,     -- 'auth', 'file', 'client', 'software', 'system'
    message TEXT NOT NULL,
    details TEXT,               -- JSON格式的详细信息
    user_id TEXT,
    client_id TEXT,
    ip_address TEXT,
    user_agent TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL
);

-- 会话表
CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    client_id TEXT,
    token_hash TEXT NOT NULL,
    expires_at DATETIME NOT NULL,
    is_active INTEGER DEFAULT 1,
    ip_address TEXT,
    user_agent TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_activity DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL
);

-- 系统配置表
CREATE TABLE IF NOT EXISTS system_configs (
    id TEXT PRIMARY KEY,
    config_key TEXT UNIQUE NOT NULL,
    config_value TEXT NOT NULL,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 文件访问控制表
CREATE TABLE IF NOT EXISTS file_access_controls (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    client_id TEXT,
    path_pattern TEXT NOT NULL, -- 路径模式，支持通配符
    permissions TEXT NOT NULL,  -- JSON数组: ['read', 'write', 'delete']
    is_allowed INTEGER DEFAULT 1, -- 1=允许, 0=拒绝
    priority INTEGER DEFAULT 0, -- 优先级，数字越大优先级越高
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
);

-- 创建索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_active ON users(is_active);
CREATE INDEX IF NOT EXISTS idx_permissions_user_id ON permissions(user_id);
CREATE INDEX IF NOT EXISTS idx_clients_ip_address ON clients(ip_address);
CREATE INDEX IF NOT EXISTS idx_clients_status ON clients(status);
CREATE INDEX IF NOT EXISTS idx_clients_user_id ON clients(user_id);
CREATE INDEX IF NOT EXISTS idx_file_transfers_client_id ON file_transfers(client_id);
CREATE INDEX IF NOT EXISTS idx_file_transfers_user_id ON file_transfers(user_id);
CREATE INDEX IF NOT EXISTS idx_file_transfers_status ON file_transfers(status);
CREATE INDEX IF NOT EXISTS idx_file_transfers_created_at ON file_transfers(created_at);
CREATE INDEX IF NOT EXISTS idx_software_controls_client_id ON software_controls(client_id);
CREATE INDEX IF NOT EXISTS idx_software_controls_executed_at ON software_controls(executed_at);
CREATE INDEX IF NOT EXISTS idx_system_logs_level ON system_logs(level);
CREATE INDEX IF NOT EXISTS idx_system_logs_category ON system_logs(category);
CREATE INDEX IF NOT EXISTS idx_system_logs_created_at ON system_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_file_access_controls_user_id ON file_access_controls(user_id);
CREATE INDEX IF NOT EXISTS idx_file_access_controls_client_id ON file_access_controls(client_id);

-- 创建触发器以自动更新updated_at字段
CREATE TRIGGER IF NOT EXISTS update_users_updated_at 
    AFTER UPDATE ON users
    BEGIN
        UPDATE users SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
    END;

CREATE TRIGGER IF NOT EXISTS update_clients_updated_at 
    AFTER UPDATE ON clients
    BEGIN
        UPDATE clients SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
    END;

CREATE TRIGGER IF NOT EXISTS update_client_configs_updated_at 
    AFTER UPDATE ON client_configs
    BEGIN
        UPDATE client_configs SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
    END;

CREATE TRIGGER IF NOT EXISTS update_system_configs_updated_at 
    AFTER UPDATE ON system_configs
    BEGIN
        UPDATE system_configs SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
    END;

-- 网格配置表 (多媒体教室管理)
CREATE TABLE IF NOT EXISTS grid_config (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    rows INTEGER NOT NULL DEFAULT 6,
    cols INTEGER NOT NULL DEFAULT 8,
    layout_data TEXT,  -- JSON格式的布局数据
    is_active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 客户机会话表 (多媒体教室管理)
CREATE TABLE IF NOT EXISTS client_sessions (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    client_name VARCHAR(100) NOT NULL,
    ip_address VARCHAR(45) NOT NULL,
    status VARCHAR(20) DEFAULT 'offline' CHECK (status IN ('online', 'offline', 'busy', 'transferring')),
    position TEXT,  -- JSON格式: {"row": 1, "col": 2}
    system_info TEXT,  -- JSON格式的系统信息
    screen_thumbnail TEXT,  -- 屏幕缩略图的base64数据
    last_seen DATETIME DEFAULT CURRENT_TIMESTAMP,
    connected_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 客户机位置表
CREATE TABLE IF NOT EXISTS client_positions (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    client_id TEXT NOT NULL,
    row INTEGER NOT NULL,
    col INTEGER NOT NULL,
    assigned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (client_id) REFERENCES client_sessions(id) ON DELETE CASCADE
);

-- 消息记录表 (多媒体教室管理)
CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    from_user_id TEXT NOT NULL,
    to_client_id TEXT,  -- NULL表示广播消息
    message_type VARCHAR(20) DEFAULT 'info' CHECK (message_type IN ('info', 'warning', 'error', 'system')),
    content TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'sent' CHECK (status IN ('sent', 'delivered', 'read')),
    sent_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    read_at DATETIME,
    FOREIGN KEY (from_user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (to_client_id) REFERENCES client_sessions(id) ON DELETE CASCADE
);

-- 文件传输任务表 (扩展原有功能)
CREATE TABLE IF NOT EXISTS file_transfer_tasks (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    from_user_id TEXT NOT NULL,
    to_client_id TEXT NOT NULL,
    file_path TEXT NOT NULL,
    target_path TEXT,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'transferring', 'completed', 'failed', 'cancelled')),
    file_size BIGINT DEFAULT 0,
    transferred_bytes BIGINT DEFAULT 0,
    transfer_speed REAL DEFAULT 0,
    started_at DATETIME,
    completed_at DATETIME,
    error_message TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (from_user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (to_client_id) REFERENCES client_sessions(id) ON DELETE CASCADE
);

-- 课堂管理操作记录表
CREATE TABLE IF NOT EXISTS classroom_operations (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    teacher_id TEXT NOT NULL,
    operation_type VARCHAR(50) NOT NULL,  -- lock_screen, unlock_screen, restart, shutdown, send_message
    target_clients TEXT,  -- JSON数组，目标客户机ID列表
    parameters TEXT,  -- JSON格式的操作参数
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'executing', 'completed', 'failed')),
    result_message TEXT,
    executed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 学生分组表
CREATE TABLE IF NOT EXISTS student_groups (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    group_name VARCHAR(100) NOT NULL,
    description TEXT,
    teacher_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 分组成员表
CREATE TABLE IF NOT EXISTS group_members (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    group_id TEXT NOT NULL,
    client_id TEXT NOT NULL,
    joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (group_id) REFERENCES student_groups(id) ON DELETE CASCADE,
    FOREIGN KEY (client_id) REFERENCES client_sessions(id) ON DELETE CASCADE
);

-- 创建多媒体教室管理相关索引
CREATE INDEX IF NOT EXISTS idx_client_sessions_status ON client_sessions(status);
CREATE INDEX IF NOT EXISTS idx_client_sessions_last_seen ON client_sessions(last_seen);
CREATE INDEX IF NOT EXISTS idx_client_positions_client_id ON client_positions(client_id);
CREATE INDEX IF NOT EXISTS idx_messages_from_user ON messages(from_user_id);
CREATE INDEX IF NOT EXISTS idx_messages_to_client ON messages(to_client_id);
CREATE INDEX IF NOT EXISTS idx_messages_sent_at ON messages(sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_file_transfer_tasks_status ON file_transfer_tasks(status);
CREATE INDEX IF NOT EXISTS idx_file_transfer_tasks_from_user ON file_transfer_tasks(from_user_id);
CREATE INDEX IF NOT EXISTS idx_file_transfer_tasks_to_client ON file_transfer_tasks(to_client_id);
CREATE INDEX IF NOT EXISTS idx_classroom_operations_teacher ON classroom_operations(teacher_id);
CREATE INDEX IF NOT EXISTS idx_classroom_operations_executed_at ON classroom_operations(executed_at);
CREATE INDEX IF NOT EXISTS idx_student_groups_teacher ON student_groups(teacher_id);
CREATE INDEX IF NOT EXISTS idx_group_members_group ON group_members(group_id);
CREATE INDEX IF NOT EXISTS idx_group_members_client ON group_members(client_id);

-- 创建触发器以自动更新updated_at字段
CREATE TRIGGER IF NOT EXISTS update_grid_config_updated_at 
    AFTER UPDATE ON grid_config
    BEGIN
        UPDATE grid_config SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
    END;

-- 插入默认网格配置
INSERT OR IGNORE INTO grid_config (rows, cols, layout_data, is_active) VALUES 
(6, 8, '{"type": "classroom", "teacherPosition": {"row": 0, "col": 4}}', 1);

-- 插入默认管理员和教师账号
INSERT OR IGNORE INTO users (id, username, password_hash, role, full_name, email) VALUES 
('admin_001', 'admin', '$2b$10$rQZ9QmjQZ9QmjQZ9QmjQZO', 'admin', '系统管理员', 'admin@classroom.local'),
('teacher_001', 'teacher', '$2b$10$rQZ9QmjQZ9QmjQZ9QmjQZO', 'admin', '默认教师', 'teacher@classroom.local');

-- FTP用户表 (专门用于FTP服务)
CREATE TABLE IF NOT EXISTS ftp_users (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    home_directory TEXT NOT NULL,
    permissions TEXT DEFAULT '["read", "write", "delete"]',
    disk_quota INTEGER DEFAULT 100, -- MB
    used_space INTEGER DEFAULT 0, -- MB
    is_active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_login_at DATETIME,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- FTP会话日志表
CREATE TABLE IF NOT EXISTS ftp_sessions (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    user_id TEXT,
    client_ip TEXT NOT NULL,
    connected_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    disconnected_at DATETIME,
    bytes_uploaded INTEGER DEFAULT 0,
    bytes_downloaded INTEGER DEFAULT 0,
    files_uploaded INTEGER DEFAULT 0,
    files_downloaded INTEGER DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES ftp_users(id) ON DELETE SET NULL
);

-- FTP文件传输日志表
CREATE TABLE IF NOT EXISTS ftp_file_transfers (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    session_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    filename TEXT NOT NULL,
    file_size INTEGER NOT NULL,
    direction TEXT NOT NULL CHECK (direction IN ('upload', 'download')),
    status TEXT NOT NULL CHECK (status IN ('completed', 'failed', 'cancelled')),
    started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    completed_at DATETIME,
    error_message TEXT,
    FOREIGN KEY (session_id) REFERENCES ftp_sessions(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES ftp_users(id) ON DELETE CASCADE
);

-- 创建FTP相关索引
CREATE INDEX IF NOT EXISTS idx_ftp_users_username ON ftp_users(username);
CREATE INDEX IF NOT EXISTS idx_ftp_users_active ON ftp_users(is_active);
CREATE INDEX IF NOT EXISTS idx_ftp_sessions_user_id ON ftp_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_ftp_sessions_connected_at ON ftp_sessions(connected_at);
CREATE INDEX IF NOT EXISTS idx_ftp_file_transfers_session_id ON ftp_file_transfers(session_id);
CREATE INDEX IF NOT EXISTS idx_ftp_file_transfers_user_id ON ftp_file_transfers(user_id);
CREATE INDEX IF NOT EXISTS idx_ftp_file_transfers_started_at ON ftp_file_transfers(started_at);

-- 创建FTP用户更新触发器
CREATE TRIGGER IF NOT EXISTS update_ftp_users_updated_at 
    AFTER UPDATE ON ftp_users
    BEGIN
        UPDATE ftp_users SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
    END;

-- 用户扩展信息表 (用于Excel导入的额外信息)
CREATE TABLE IF NOT EXISTS user_profiles (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    username TEXT UNIQUE NOT NULL,
    real_name TEXT,
    student_id TEXT,
    class_name TEXT,
    user_type TEXT CHECK (user_type IN ('教师', '学生')),
    remark TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (username) REFERENCES ftp_users(username) ON DELETE CASCADE
);

-- 创建用户扩展信息索引
CREATE INDEX IF NOT EXISTS idx_user_profiles_username ON user_profiles(username);
CREATE INDEX IF NOT EXISTS idx_user_profiles_user_type ON user_profiles(user_type);
CREATE INDEX IF NOT EXISTS idx_user_profiles_class_name ON user_profiles(class_name);

-- 创建用户扩展信息更新触发器
CREATE TRIGGER IF NOT EXISTS update_user_profiles_updated_at 
    AFTER UPDATE ON user_profiles
    BEGIN
        UPDATE user_profiles SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
    END;

-- 插入默认系统配置
INSERT OR IGNORE INTO system_configs (id, config_key, config_value, description) VALUES
('cfg_001', 'max_concurrent_transfers', '10', '最大并发传输数量'),
('cfg_002', 'default_transfer_rate_limit', '1024', '默认传输速率限制(KB/s)'),
('cfg_003', 'session_timeout', '3600', '默认会话超时时间(秒)'),
('cfg_004', 'max_file_size', '104857600', '最大文件大小(字节)'),
('cfg_005', 'allowed_file_extensions', '["*"]', '允许的文件扩展名'),
('cfg_006', 'log_retention_days', '30', '日志保留天数'),
('cfg_007', 'max_login_attempts', '5', '最大登录尝试次数'),
('cfg_008', 'login_lockout_duration', '300', '登录锁定持续时间(秒)'),
('cfg_009', 'ftp_port', '21', 'FTP服务器端口'),
('cfg_010', 'ftp_max_connections', '50', 'FTP最大连接数'),
('cfg_011', 'ftp_timeout', '300000', 'FTP连接超时时间(毫秒)');