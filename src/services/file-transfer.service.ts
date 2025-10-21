import { Database } from 'sqlite3';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';
import { 
    FileTransferTask, 
    TransferStatus, 
    ApiResponse 
} from '../types/classroom.types';
import { generateId } from '@/utils';

export class FileTransferService {
    private db: Database;
    private dbGet: (sql: string, params?: any[]) => Promise<any>;
    private dbAll: (sql: string, params?: any[]) => Promise<any[]>;
    private dbRun: (sql: string, params?: any[]) => Promise<{ lastID: number; changes: number }>;

    constructor(database: Database) {
        this.db = database;
        this.dbGet = promisify(this.db.get.bind(this.db));
        this.dbAll = promisify(this.db.all.bind(this.db));
        this.dbRun = promisify(this.db.run.bind(this.db));
    }

    // 创建文件传输任务
    async createTransferTask(params: {
        teacher_id: string;
        file_path: string;
        file_name: string;
        file_size: number;
        target_clients: string[];
        target_path?: string;
        description?: string;
    }): Promise<ApiResponse<FileTransferTask>> {
        try {
            const taskId = generateId();
            const targetClientsJson = JSON.stringify(params.target_clients);
            const targetPath = params.target_path || '/downloads';

            await this.dbRun(`
                INSERT INTO file_transfer_tasks (
                    id, teacher_id, file_path, file_name, file_size,
                    target_clients, target_path, description, status,
                    created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
            `, [
                taskId, params.teacher_id, params.file_path, params.file_name,
                params.file_size, targetClientsJson, targetPath, params.description,
                TransferStatus.PENDING
            ]);

            const task = await this.dbGet(`
                SELECT * FROM file_transfer_tasks WHERE id = ?
            `, [taskId]);

            if (task) {
                task.target_clients = JSON.parse(task.target_clients);
                return { success: true, data: task };
            }

            return { success: false, error: '创建传输任务失败' };
        } catch (error) {
            console.error('创建传输任务失败:', error);
            return { success: false, error: '创建传输任务失败' };
        }
    }

    // 获取传输任务详情
    async getTransferTask(taskId: string): Promise<ApiResponse<FileTransferTask>> {
        try {
            const task = await this.dbGet(`
                SELECT * FROM file_transfer_tasks WHERE id = ?
            `, [taskId]);

            if (task) {
                task.target_clients = JSON.parse(task.target_clients);
                return { success: true, data: task };
            }

            return { success: false, error: '传输任务不存在' };
        } catch (error) {
            console.error('获取传输任务失败:', error);
            return { success: false, error: '获取传输任务失败' };
        }
    }

    // 获取传输任务列表
    async getTransferTasks(params: {
        teacher_id?: string;
        status?: TransferStatus;
        limit?: number;
        offset?: number;
    } = {}): Promise<ApiResponse<FileTransferTask[]>> {
        try {
            let sql = 'SELECT * FROM file_transfer_tasks WHERE 1=1';
            const sqlParams: any[] = [];

            if (params.teacher_id) {
                sql += ' AND teacher_id = ?';
                sqlParams.push(params.teacher_id);
            }

            if (params.status) {
                sql += ' AND status = ?';
                sqlParams.push(params.status);
            }

            sql += ' ORDER BY created_at DESC';

            if (params.limit) {
                sql += ' LIMIT ?';
                sqlParams.push(params.limit);
                
                if (params.offset) {
                    sql += ' OFFSET ?';
                    sqlParams.push(params.offset);
                }
            }

            const tasks = await this.dbAll(sql, sqlParams);
            
            // 解析target_clients JSON字段
            tasks.forEach(task => {
                task.target_clients = JSON.parse(task.target_clients);
            });

            return { success: true, data: tasks };
        } catch (error) {
            console.error('获取传输任务列表失败:', error);
            return { success: false, error: '获取传输任务列表失败' };
        }
    }

    // 更新传输任务状态
    async updateTransferStatus(
        taskId: string, 
        status: TransferStatus, 
        errorMessage?: string
    ): Promise<ApiResponse<boolean>> {
        try {
            await this.dbRun(`
                UPDATE file_transfer_tasks 
                SET status = ?, error_message = ?, updated_at = datetime('now')
                WHERE id = ?
            `, [status, errorMessage, taskId]);

            return { success: true, data: true };
        } catch (error) {
            console.error('更新传输状态失败:', error);
            return { success: false, error: '更新传输状态失败' };
        }
    }

    // 更新传输进度
    async updateTransferProgress(
        taskId: string, 
        transferredBytes: number, 
        transferSpeed?: number
    ): Promise<ApiResponse<boolean>> {
        try {
            const progressPercent = await this.calculateProgress(taskId, transferredBytes);
            
            await this.dbRun(`
                UPDATE file_transfer_tasks 
                SET transferred_bytes = ?, transfer_speed = ?, progress_percent = ?, 
                    updated_at = datetime('now')
                WHERE id = ?
            `, [transferredBytes, transferSpeed, progressPercent, taskId]);

            return { success: true, data: true };
        } catch (error) {
            console.error('更新传输进度失败:', error);
            return { success: false, error: '更新传输进度失败' };
        }
    }

    // 计算传输进度百分比
    private async calculateProgress(taskId: string, transferredBytes: number): Promise<number> {
        try {
            const task = await this.dbGet(`
                SELECT file_size FROM file_transfer_tasks WHERE id = ?
            `, [taskId]);

            if (task && task.file_size > 0) {
                return Math.round((transferredBytes / task.file_size) * 100);
            }

            return 0;
        } catch (error) {
            console.error('计算传输进度失败:', error);
            return 0;
        }
    }

    // 批量创建传输任务
    async createBatchTransferTasks(params: {
        teacher_id: string;
        files: Array<{
            file_path: string;
            file_name: string;
            file_size: number;
        }>;
        target_clients: string[];
        target_path?: string;
        description?: string;
    }): Promise<ApiResponse<FileTransferTask[]>> {
        try {
            const tasks: FileTransferTask[] = [];
            
            for (const file of params.files) {
                const taskResult = await this.createTransferTask({
                    teacher_id: params.teacher_id,
                    file_path: file.file_path,
                    file_name: file.file_name,
                    file_size: file.file_size,
                    target_clients: params.target_clients,
                    target_path: params.target_path,
                    description: params.description
                });

                if (taskResult.success && taskResult.data) {
                    tasks.push(taskResult.data);
                }
            }

            return { success: true, data: tasks };
        } catch (error) {
            console.error('批量创建传输任务失败:', error);
            return { success: false, error: '批量创建传输任务失败' };
        }
    }

    // 获取文件信息
    async getFileInfo(filePath: string): Promise<ApiResponse<{
        name: string;
        size: number;
        exists: boolean;
        isFile: boolean;
        extension: string;
    }>> {
        try {
            const exists = fs.existsSync(filePath);
            if (!exists) {
                return { 
                    success: true, 
                    data: { 
                        name: path.basename(filePath), 
                        size: 0, 
                        exists: false, 
                        isFile: false, 
                        extension: path.extname(filePath) 
                    } 
                };
            }

            const stats = fs.statSync(filePath);
            const name = path.basename(filePath);
            const extension = path.extname(filePath);

            return {
                success: true,
                data: {
                    name,
                    size: stats.size,
                    exists: true,
                    isFile: stats.isFile(),
                    extension
                }
            };
        } catch (error) {
            console.error('获取文件信息失败:', error);
            return { success: false, error: '获取文件信息失败' };
        }
    }

    // 获取传输统计信息
    async getTransferStats(teacherId?: string): Promise<ApiResponse<{
        total_tasks: number;
        pending_tasks: number;
        in_progress_tasks: number;
        completed_tasks: number;
        failed_tasks: number;
        total_bytes_transferred: number;
    }>> {
        try {
            let whereClause = '';
            const params: any[] = [];

            if (teacherId) {
                whereClause = 'WHERE teacher_id = ?';
                params.push(teacherId);
            }

            const stats = await this.dbGet(`
                SELECT 
                    COUNT(*) as total_tasks,
                    SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_tasks,
                    SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress_tasks,
                    SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_tasks,
                    SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed_tasks,
                    SUM(COALESCE(transferred_bytes, 0)) as total_bytes_transferred
                FROM file_transfer_tasks ${whereClause}
            `, params);

            return { success: true, data: stats || {} };
        } catch (error) {
            console.error('获取传输统计失败:', error);
            return { success: false, error: '获取传输统计失败' };
        }
    }

    // 清理已完成的传输任务
    async cleanupCompletedTasks(olderThanDays: number = 7): Promise<ApiResponse<number>> {
        try {
            const result = await this.dbRun(`
                DELETE FROM file_transfer_tasks 
                WHERE status IN ('completed', 'failed') 
                AND created_at < datetime('now', '-${olderThanDays} days')
            `);

            return { success: true, data: result.changes };
        } catch (error) {
            console.error('清理传输任务失败:', error);
            return { success: false, error: '清理传输任务失败' };
        }
    }

    // 取消传输任务
    async cancelTransferTask(taskId: string): Promise<ApiResponse<boolean>> {
        try {
            await this.dbRun(`
                UPDATE file_transfer_tasks 
                SET status = 'cancelled', updated_at = datetime('now')
                WHERE id = ? AND status IN ('pending', 'in_progress')
            `, [taskId]);

            return { success: true, data: true };
        } catch (error) {
            console.error('取消传输任务失败:', error);
            return { success: false, error: '取消传输任务失败' };
        }
    }
}