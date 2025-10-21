import { Request, Response } from 'express';
import { ClassroomService } from '../services/classroom.service';
import { Database } from 'sqlite3';
import { 
    ClientStatus, 
    OperationType, 
    MessageType,
    TransferStatus 
} from '../types/classroom.types';

export class ClassroomController {
    private classroomService: ClassroomService;

    constructor(database: Database) {
        this.classroomService = new ClassroomService(database);
    }

    // 获取网格数据
    getGrid = async (req: Request, res: Response) => {
        try {
            const result = await this.classroomService.getGridData();
            res.json(result);
        } catch (error) {
            console.error('获取网格数据失败:', error);
            res.status(500).json({ 
                success: false, 
                error: '获取网格数据失败' 
            });
        }
    };

    // 更新网格配置
    updateGridConfig = async (req: Request, res: Response) => {
        try {
            const { rows, cols, layout_data } = req.body;
            
            const result = await this.classroomService.updateGridConfig({
                rows,
                cols,
                layout_data: JSON.stringify(layout_data)
            });
            
            res.json(result);
        } catch (error) {
            console.error('更新网格配置失败:', error);
            res.status(500).json({ 
                success: false, 
                error: '更新网格配置失败' 
            });
        }
    };

    // 获取客户机列表
    getClients = async (req: Request, res: Response) => {
        try {
            const result = await this.classroomService.getClientSessions();
            res.json(result);
        } catch (error) {
            console.error('获取客户机列表失败:', error);
            res.status(500).json({ 
                success: false, 
                error: '获取客户机列表失败' 
            });
        }
    };

    // 更新客户机状态
    updateClientStatus = async (req: Request, res: Response) => {
        try {
            const { clientId } = req.params;
            const { status, system_info, screen_thumbnail } = req.body;
            
            if (!Object.values(ClientStatus).includes(status)) {
                return res.status(400).json({
                    success: false,
                    error: '无效的客户机状态'
                });
            }
            
            const result = await this.classroomService.updateClientStatus(
                clientId,
                status,
                system_info ? JSON.stringify(system_info) : undefined,
                screen_thumbnail
            );
            
            res.json(result);
        } catch (error) {
            console.error('更新客户机状态失败:', error);
            res.status(500).json({ 
                success: false, 
                error: '更新客户机状态失败' 
            });
        }
    };

    // 执行课堂操作
    executeOperation = async (req: Request, res: Response) => {
        try {
            const { operation_type, target_clients, parameters } = req.body;
            const teacher_id = req.user?.id || 'teacher_001'; // 从认证中获取，这里使用默认值
            
            if (!Object.values(OperationType).includes(operation_type)) {
                return res.status(400).json({
                    success: false,
                    error: '无效的操作类型'
                });
            }
            
            if (!Array.isArray(target_clients) || target_clients.length === 0) {
                return res.status(400).json({
                    success: false,
                    error: '请选择目标客户机'
                });
            }
            
            // 创建操作记录
            const operationResult = await this.classroomService.createClassroomOperation({
                teacher_id,
                operation_type,
                target_clients: JSON.stringify(target_clients),
                parameters: parameters ? JSON.stringify(parameters) : undefined
            });
            
            if (!operationResult.success) {
                return res.json(operationResult);
            }
            
            // 根据操作类型处理不同的逻辑
            switch (operation_type) {
                case OperationType.SEND_MESSAGE:
                    await this.handleSendMessage(target_clients, parameters, teacher_id);
                    break;
                case OperationType.TRANSFER_FILE:
                    await this.handleFileTransfer(target_clients, parameters, teacher_id);
                    break;
                default:
                    // 其他操作通过Socket.io发送给客户端处理
                    break;
            }
            
            res.json({
                success: true,
                data: operationResult.data,
                message: '操作已发送'
            });
        } catch (error) {
            console.error('执行课堂操作失败:', error);
            res.status(500).json({ 
                success: false, 
                error: '执行课堂操作失败' 
            });
        }
    };

    // 发送消息
    sendMessage = async (req: Request, res: Response) => {
        try {
            const { target_clients, content, message_type } = req.body;
            const from_user_id = req.user?.id || 'teacher_001';
            
            if (!content || content.trim().length === 0) {
                return res.status(400).json({
                    success: false,
                    error: '消息内容不能为空'
                });
            }
            
            const messages = [];
            
            if (target_clients && target_clients.length > 0) {
                // 发送给指定客户机
                for (const clientId of target_clients) {
                    const messageResult = await this.classroomService.createMessage({
                        from_user_id,
                        to_client_id: clientId,
                        message_type: message_type || MessageType.INFO,
                        content
                    });
                    
                    if (messageResult.success) {
                        messages.push(messageResult.data);
                    }
                }
            } else {
                // 广播消息
                const messageResult = await this.classroomService.createMessage({
                    from_user_id,
                    to_client_id: null, // NULL表示广播
                    message_type: message_type || MessageType.INFO,
                    content
                });
                
                if (messageResult.success) {
                    messages.push(messageResult.data);
                }
            }
            
            res.json({
                success: true,
                data: messages,
                message: '消息发送成功'
            });
        } catch (error) {
            console.error('发送消息失败:', error);
            res.status(500).json({ 
                success: false, 
                error: '发送消息失败' 
            });
        }
    };

    // 获取消息列表
    getMessages = async (req: Request, res: Response) => {
        try {
            const { user_id, client_id, limit } = req.query;
            
            const result = await this.classroomService.getMessages(
                user_id as string,
                client_id as string,
                limit ? parseInt(limit as string) : 50
            );
            
            res.json(result);
        } catch (error) {
            console.error('获取消息列表失败:', error);
            res.status(500).json({ 
                success: false, 
                error: '获取消息列表失败' 
            });
        }
    };

    // 文件分发
    distributeFiles = async (req: Request, res: Response) => {
        try {
            const files = req.files as Express.Multer.File[];
            const { target_clients } = req.body;
            const from_user_id = req.user?.id || 'teacher_001';
            
            if (!files || files.length === 0) {
                return res.status(400).json({
                    success: false,
                    error: '请选择要分发的文件'
                });
            }
            
            const targetClientIds = JSON.parse(target_clients);
            if (!Array.isArray(targetClientIds) || targetClientIds.length === 0) {
                return res.status(400).json({
                    success: false,
                    error: '请选择目标客户机'
                });
            }
            
            const tasks = [];
            
            // 为每个文件和每个目标客户机创建传输任务
            for (const file of files) {
                for (const clientId of targetClientIds) {
                    const taskResult = await this.classroomService.createFileTransferTask({
                        from_user_id,
                        to_client_id: clientId,
                        file_path: file.originalname,
                        target_path: `/downloads/${file.originalname}`,
                        file_size: file.size
                    });
                    
                    if (taskResult.success) {
                        tasks.push(taskResult.data);
                    }
                }
            }
            
            res.json({
                success: true,
                data: tasks,
                message: `已创建 ${tasks.length} 个文件传输任务`
            });
        } catch (error) {
            console.error('文件分发失败:', error);
            res.status(500).json({ 
                success: false, 
                error: '文件分发失败' 
            });
        }
    };

    // 获取传输任务
    getTransferTasks = async (req: Request, res: Response) => {
        try {
            const { user_id, status } = req.query;
            
            const result = await this.classroomService.getTransferTasks(
                user_id as string,
                status as TransferStatus
            );
            
            res.json(result);
        } catch (error) {
            console.error('获取传输任务失败:', error);
            res.status(500).json({ 
                success: false, 
                error: '获取传输任务失败' 
            });
        }
    };

    // 更新传输进度
    updateTransferProgress = async (req: Request, res: Response) => {
        try {
            const { taskId } = req.params;
            const { transferred_bytes, transfer_speed } = req.body;
            
            const result = await this.classroomService.updateTransferProgress(
                taskId,
                transferred_bytes,
                transfer_speed
            );
            
            res.json(result);
        } catch (error) {
            console.error('更新传输进度失败:', error);
            res.status(500).json({ 
                success: false, 
                error: '更新传输进度失败' 
            });
        }
    };

    // 获取统计信息
    getStats = async (req: Request, res: Response) => {
        try {
            const result = await this.classroomService.getClassroomStats();
            res.json(result);
        } catch (error) {
            console.error('获取统计信息失败:', error);
            res.status(500).json({ 
                success: false, 
                error: '获取统计信息失败' 
            });
        }
    };

    // 清理离线客户机
    cleanupOfflineClients = async (req: Request, res: Response) => {
        try {
            const { timeout_minutes } = req.query;
            const timeoutMinutes = timeout_minutes ? parseInt(timeout_minutes as string) : 5;
            
            const result = await this.classroomService.removeOfflineClients(timeoutMinutes);
            
            res.json({
                success: true,
                data: result.data,
                message: `已清理 ${result.data} 个离线客户机`
            });
        } catch (error) {
            console.error('清理离线客户机失败:', error);
            res.status(500).json({ 
                success: false, 
                error: '清理离线客户机失败' 
            });
        }
    };

    // 创建学生分组
    createGroup = async (req: Request, res: Response) => {
        try {
            const { group_name, description } = req.body;
            const teacher_id = req.user?.id || 'teacher_001';
            
            if (!group_name || group_name.trim().length === 0) {
                return res.status(400).json({
                    success: false,
                    error: '分组名称不能为空'
                });
            }
            
            const result = await this.classroomService.createStudentGroup({
                group_name: group_name.trim(),
                description,
                teacher_id
            });
            
            res.json(result);
        } catch (error) {
            console.error('创建学生分组失败:', error);
            res.status(500).json({ 
                success: false, 
                error: '创建学生分组失败' 
            });
        }
    };

    // 添加客户机到分组
    addClientToGroup = async (req: Request, res: Response) => {
        try {
            const { groupId, clientId } = req.params;
            
            const result = await this.classroomService.addClientToGroup(groupId, clientId);
            
            res.json(result);
        } catch (error) {
            console.error('添加客户机到分组失败:', error);
            res.status(500).json({ 
                success: false, 
                error: '添加客户机到分组失败' 
            });
        }
    };

    // 私有辅助方法
    private async handleSendMessage(targetClients: string[], parameters: any, fromUserId: string) {
        const { content, message_type } = parameters;
        
        for (const clientId of targetClients) {
            await this.classroomService.createMessage({
                from_user_id: fromUserId,
                to_client_id: clientId,
                message_type: message_type || MessageType.INFO,
                content
            });
        }
    }

    private async handleFileTransfer(targetClients: string[], parameters: any, fromUserId: string) {
        const { file_path, target_path, file_size } = parameters;
        
        for (const clientId of targetClients) {
            await this.classroomService.createFileTransferTask({
                from_user_id: fromUserId,
                to_client_id: clientId,
                file_path,
                target_path,
                file_size
            });
        }
    }
}