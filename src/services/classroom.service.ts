import { Database } from 'sqlite3';
import { promisify } from 'util';
import { 
    GridConfig, 
    ClientSession, 
    Message, 
    FileTransferTask, 
    ClassroomOperation,
    StudentGroup,
    ClientStatus,
    TransferStatus,
    OperationType,
    OperationStatus,
    MessageType,
    MessageStatus,
    ApiResponse,
    GridData,
    ClassroomStats
} from '../types/classroom.types';

export class ClassroomService {
    private db: Database;

    constructor(database: Database) {
        this.db = database;
    }

    // 网格配置管理
    async getGridConfig(): Promise<ApiResponse<GridConfig>> {
        try {
            const query = 'SELECT * FROM grid_config WHERE is_active = 1 ORDER BY created_at DESC LIMIT 1';
            const row = await this.dbGet(query);
            
            if (row) {
                return { success: true, data: row as GridConfig };
            } else {
                // 创建默认配置
                const defaultConfig = await this.createDefaultGridConfig();
                return { success: true, data: defaultConfig };
            }
        } catch (error) {
            console.error('获取网格配置失败:', error);
            return { success: false, error: '获取网格配置失败' };
        }
    }

    async updateGridConfig(config: Partial<GridConfig>): Promise<ApiResponse<GridConfig>> {
        try {
            const { rows, cols, layout_data } = config;
            const query = `
                UPDATE grid_config 
                SET rows = ?, cols = ?, layout_data = ?, updated_at = CURRENT_TIMESTAMP 
                WHERE is_active = 1
            `;
            
            await this.dbRun(query, [rows, cols, layout_data]);
            
            const updatedConfig = await this.getGridConfig();
            return updatedConfig;
        } catch (error) {
            console.error('更新网格配置失败:', error);
            return { success: false, error: '更新网格配置失败' };
        }
    }

    private async createDefaultGridConfig(): Promise<GridConfig> {
        const defaultConfig = {
            rows: 6,
            cols: 8,
            layout_data: JSON.stringify({
                type: 'classroom',
                teacherPosition: { row: 0, col: 4 }
            }),
            is_active: 1
        };

        const query = `
            INSERT INTO grid_config (rows, cols, layout_data, is_active)
            VALUES (?, ?, ?, ?)
        `;

        const result = await this.dbRun(query, [
            defaultConfig.rows,
            defaultConfig.cols,
            defaultConfig.layout_data,
            defaultConfig.is_active
        ]);

        return {
            id: String(result.lastID),
            ...defaultConfig,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        };
    }

    // 客户机会话管理
    async getClientSessions(): Promise<ApiResponse<ClientSession[]>> {
        try {
            const query = `
                SELECT * FROM client_sessions 
                ORDER BY 
                    CASE status 
                        WHEN 'online' THEN 1 
                        WHEN 'busy' THEN 2 
                        WHEN 'transferring' THEN 3 
                        WHEN 'offline' THEN 4 
                    END,
                    client_name
            `;
            const rows = await this.dbAll(query);
            return { success: true, data: rows as ClientSession[] };
        } catch (error) {
            console.error('获取客户机会话失败:', error);
            return { success: false, error: '获取客户机会话失败' };
        }
    }

    async createOrUpdateClientSession(sessionData: Partial<ClientSession>): Promise<ApiResponse<ClientSession>> {
        try {
            const { client_name, ip_address, status, position, system_info, screen_thumbnail } = sessionData;
            
            // 检查是否已存在
            const existingQuery = 'SELECT * FROM client_sessions WHERE client_name = ? OR ip_address = ?';
            const existing = await this.dbGet(existingQuery, [client_name, ip_address]);
            
            if (existing) {
                // 更新现有会话
                const updateQuery = `
                    UPDATE client_sessions 
                    SET status = ?, position = ?, system_info = ?, screen_thumbnail = ?, last_seen = CURRENT_TIMESTAMP
                    WHERE id = ?
                `;
                await this.dbRun(updateQuery, [status, position, system_info, screen_thumbnail, existing.id]);
                
                const updated = await this.dbGet('SELECT * FROM client_sessions WHERE id = ?', [existing.id]);
                return { success: true, data: updated as ClientSession };
            } else {
                // 创建新会话
                const insertQuery = `
                    INSERT INTO client_sessions (client_name, ip_address, status, position, system_info, screen_thumbnail)
                    VALUES (?, ?, ?, ?, ?, ?)
                `;
                const result = await this.dbRun(insertQuery, [
                    client_name, ip_address, status || 'offline', position, system_info, screen_thumbnail
                ]);
                
                const newSession = await this.dbGet('SELECT * FROM client_sessions WHERE id = ?', [result.lastID]);
                return { success: true, data: newSession as ClientSession };
            }
        } catch (error) {
            console.error('创建或更新客户机会话失败:', error);
            return { success: false, error: '创建或更新客户机会话失败' };
        }
    }

    async updateClientStatus(clientId: string, status: ClientStatus, systemInfo?: string, screenThumbnail?: string): Promise<ApiResponse<boolean>> {
        try {
            const query = `
                UPDATE client_sessions 
                SET status = ?, system_info = COALESCE(?, system_info), screen_thumbnail = ?, last_seen = CURRENT_TIMESTAMP
                WHERE id = ?
            `;
            await this.dbRun(query, [status, systemInfo, screenThumbnail, clientId]);
            return { success: true, data: true };
        } catch (error) {
            console.error('更新客户机状态失败:', error);
            return { success: false, error: '更新客户机状态失败' };
        }
    }

    async removeOfflineClients(timeoutMinutes: number = 5): Promise<ApiResponse<number>> {
        try {
            const query = `
                DELETE FROM client_sessions 
                WHERE status = 'offline' 
                AND datetime(last_seen) < datetime('now', '-${timeoutMinutes} minutes')
            `;
            const result = await this.dbRun(query);
            return { success: true, data: result.changes || 0 };
        } catch (error) {
            console.error('清理离线客户机失败:', error);
            return { success: false, error: '清理离线客户机失败' };
        }
    }

    // 网格数据获取
    async getGridData(): Promise<ApiResponse<GridData>> {
        try {
            const configResult = await this.getGridConfig();
            const clientsResult = await this.getClientSessions();
            
            if (!configResult.success || !clientsResult.success) {
                return { success: false, error: '获取网格数据失败' };
            }
            
            const layout = configResult.data!.layout_data ? 
                JSON.parse(configResult.data!.layout_data) : 
                { type: 'classroom', teacherPosition: { row: 0, col: 4 } };
            
            return {
                success: true,
                data: {
                    config: configResult.data!,
                    clients: clientsResult.data!,
                    layout
                }
            };
        } catch (error) {
            console.error('获取网格数据失败:', error);
            return { success: false, error: '获取网格数据失败' };
        }
    }

    // 消息管理
    async createMessage(messageData: Partial<Message>): Promise<ApiResponse<Message>> {
        try {
            const { from_user_id, to_client_id, message_type, content } = messageData;
            
            const query = `
                INSERT INTO messages (from_user_id, to_client_id, message_type, content)
                VALUES (?, ?, ?, ?)
            `;
            
            const result = await this.dbRun(query, [from_user_id, to_client_id, message_type || 'info', content]);
            
            const newMessage = await this.dbGet('SELECT * FROM messages WHERE id = ?', [result.lastID]);
            return { success: true, data: newMessage as Message };
        } catch (error) {
            console.error('创建消息失败:', error);
            return { success: false, error: '创建消息失败' };
        }
    }

    async getMessages(userId?: string, clientId?: string, limit: number = 50): Promise<ApiResponse<Message[]>> {
        try {
            let query = 'SELECT * FROM messages WHERE 1=1';
            const params: any[] = [];
            
            if (userId) {
                query += ' AND from_user_id = ?';
                params.push(userId);
            }
            
            if (clientId) {
                query += ' AND (to_client_id = ? OR to_client_id IS NULL)';
                params.push(clientId);
            }
            
            query += ' ORDER BY sent_at DESC LIMIT ?';
            params.push(limit);
            
            const rows = await this.dbAll(query, params);
            return { success: true, data: rows as Message[] };
        } catch (error) {
            console.error('获取消息失败:', error);
            return { success: false, error: '获取消息失败' };
        }
    }

    // 文件传输任务管理
    async createFileTransferTask(taskData: Partial<FileTransferTask>): Promise<ApiResponse<FileTransferTask>> {
        try {
            const { from_user_id, to_client_id, file_path, target_path, file_size } = taskData;
            
            const query = `
                INSERT INTO file_transfer_tasks (from_user_id, to_client_id, file_path, target_path, file_size)
                VALUES (?, ?, ?, ?, ?)
            `;
            
            const result = await this.dbRun(query, [from_user_id, to_client_id, file_path, target_path, file_size || 0]);
            
            const newTask = await this.dbGet('SELECT * FROM file_transfer_tasks WHERE id = ?', [result.lastID]);
            return { success: true, data: newTask as FileTransferTask };
        } catch (error) {
            console.error('创建文件传输任务失败:', error);
            return { success: false, error: '创建文件传输任务失败' };
        }
    }

    async updateTransferProgress(taskId: string, transferredBytes: number, transferSpeed: number): Promise<ApiResponse<boolean>> {
        try {
            const query = `
                UPDATE file_transfer_tasks 
                SET transferred_bytes = ?, transfer_speed = ?, 
                    status = CASE WHEN transferred_bytes >= file_size THEN 'completed' ELSE 'transferring' END,
                    started_at = COALESCE(started_at, CURRENT_TIMESTAMP),
                    completed_at = CASE WHEN transferred_bytes >= file_size THEN CURRENT_TIMESTAMP ELSE completed_at END
                WHERE id = ?
            `;
            await this.dbRun(query, [transferredBytes, transferSpeed, taskId]);
            return { success: true, data: true };
        } catch (error) {
            console.error('更新传输进度失败:', error);
            return { success: false, error: '更新传输进度失败' };
        }
    }

    async getTransferTasks(userId?: string, status?: TransferStatus): Promise<ApiResponse<FileTransferTask[]>> {
        try {
            let query = 'SELECT * FROM file_transfer_tasks WHERE 1=1';
            const params: any[] = [];
            
            if (userId) {
                query += ' AND from_user_id = ?';
                params.push(userId);
            }
            
            if (status) {
                query += ' AND status = ?';
                params.push(status);
            }
            
            query += ' ORDER BY created_at DESC';
            
            const rows = await this.dbAll(query, params);
            return { success: true, data: rows as FileTransferTask[] };
        } catch (error) {
            console.error('获取传输任务失败:', error);
            return { success: false, error: '获取传输任务失败' };
        }
    }

    // 课堂操作管理
    async createClassroomOperation(operationData: Partial<ClassroomOperation>): Promise<ApiResponse<ClassroomOperation>> {
        try {
            const { teacher_id, operation_type, target_clients, parameters } = operationData;
            
            const query = `
                INSERT INTO classroom_operations (teacher_id, operation_type, target_clients, parameters)
                VALUES (?, ?, ?, ?)
            `;
            
            const result = await this.dbRun(query, [
                teacher_id, 
                operation_type, 
                JSON.stringify(target_clients), 
                parameters ? JSON.stringify(parameters) : null
            ]);
            
            const newOperation = await this.dbGet('SELECT * FROM classroom_operations WHERE id = ?', [result.lastID]);
            return { success: true, data: newOperation as ClassroomOperation };
        } catch (error) {
            console.error('创建课堂操作失败:', error);
            return { success: false, error: '创建课堂操作失败' };
        }
    }

    async updateOperationStatus(operationId: string, status: OperationStatus, resultMessage?: string): Promise<ApiResponse<boolean>> {
        try {
            const query = `
                UPDATE classroom_operations 
                SET status = ?, result_message = ?
                WHERE id = ?
            `;
            await this.dbRun(query, [status, resultMessage, operationId]);
            return { success: true, data: true };
        } catch (error) {
            console.error('更新操作状态失败:', error);
            return { success: false, error: '更新操作状态失败' };
        }
    }

    // 统计信息
    async getClassroomStats(): Promise<ApiResponse<ClassroomStats>> {
        try {
            const clientStats = await this.dbGet(`
                SELECT 
                    COUNT(*) as total_clients,
                    SUM(CASE WHEN status = 'online' THEN 1 ELSE 0 END) as online_clients,
                    SUM(CASE WHEN status = 'offline' THEN 1 ELSE 0 END) as offline_clients,
                    SUM(CASE WHEN status = 'busy' THEN 1 ELSE 0 END) as busy_clients,
                    SUM(CASE WHEN status = 'transferring' THEN 1 ELSE 0 END) as transferring_clients
                FROM client_sessions
            `);

            const transferStats = await this.dbGet(`
                SELECT COUNT(*) as active_transfers
                FROM file_transfer_tasks 
                WHERE status IN ('pending', 'transferring')
            `);

            const messageStats = await this.dbGet(`
                SELECT 
                    COUNT(*) as total_messages,
                    SUM(CASE WHEN status != 'read' THEN 1 ELSE 0 END) as unread_messages
                FROM messages 
                WHERE sent_at >= date('now', '-1 day')
            `);

            const stats: ClassroomStats = {
                total_clients: clientStats?.total_clients || 0,
                online_clients: clientStats?.online_clients || 0,
                offline_clients: clientStats?.offline_clients || 0,
                busy_clients: clientStats?.busy_clients || 0,
                transferring_clients: clientStats?.transferring_clients || 0,
                active_transfers: transferStats?.active_transfers || 0,
                total_messages: messageStats?.total_messages || 0,
                unread_messages: messageStats?.unread_messages || 0
            };

            return { success: true, data: stats };
        } catch (error) {
            console.error('获取统计信息失败:', error);
            return { success: false, error: '获取统计信息失败' };
        }
    }

    // 学生分组管理
    async createStudentGroup(groupData: Partial<StudentGroup>): Promise<ApiResponse<StudentGroup>> {
        try {
            const { group_name, description, teacher_id } = groupData;
            
            const query = `
                INSERT INTO student_groups (group_name, description, teacher_id)
                VALUES (?, ?, ?)
            `;
            
            const result = await this.dbRun(query, [group_name, description, teacher_id]);
            
            const newGroup = await this.dbGet('SELECT * FROM student_groups WHERE id = ?', [result.lastID]);
            return { success: true, data: newGroup as StudentGroup };
        } catch (error) {
            console.error('创建学生分组失败:', error);
            return { success: false, error: '创建学生分组失败' };
        }
    }

    async addClientToGroup(groupId: string, clientId: string): Promise<ApiResponse<boolean>> {
        try {
            const query = `
                INSERT OR IGNORE INTO group_members (group_id, client_id)
                VALUES (?, ?)
            `;
            await this.dbRun(query, [groupId, clientId]);
            return { success: true, data: true };
        } catch (error) {
            console.error('添加客户机到分组失败:', error);
            return { success: false, error: '添加客户机到分组失败' };
        }
    }

    // 数据库操作辅助方法
    private async dbGet(query: string, params: any[] = []): Promise<any> {
        if (!this.db) {
            throw new Error('数据库连接未初始化');
        }
        return new Promise((resolve, reject) => {
            this.db.get(query, params, (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    }

    private async dbAll(query: string, params: any[] = []): Promise<any[]> {
        if (!this.db) {
            throw new Error('数据库连接未初始化');
        }
        return new Promise((resolve, reject) => {
            this.db.all(query, params, (err, rows) => {
                if (err) reject(err);
                else resolve(rows || []);
            });
        });
    }

    private async dbRun(query: string, params: any[] = []): Promise<{ lastID?: number; changes?: number }> {
        if (!this.db) {
            throw new Error('数据库连接未初始化');
        }
        return new Promise((resolve, reject) => {
            this.db.run(query, params, function(err) {
                if (err) reject(err);
                else resolve({ lastID: this.lastID, changes: this.changes });
            });
        });
    }
}