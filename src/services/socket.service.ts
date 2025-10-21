import { Server as SocketIOServer, Socket } from 'socket.io';
import { Server as HTTPServer } from 'http';
import { Database } from 'sqlite3';
import { ClassroomService } from './classroom.service';
import { 
    SocketEvents, 
    ClientStatus, 
    OperationType,
    OperationStatus,
    MessageType,
    TransferStatus 
} from '../types/classroom.types';

export class SocketService {
    private io: SocketIOServer;
    private classroomService: ClassroomService;
    private connectedClients: Map<string, Socket> = new Map();
    private teacherSockets: Map<string, Socket> = new Map();

    constructor(server: HTTPServer, database: Database) {
        this.io = new SocketIOServer(server, {
            cors: {
                origin: "*",
                methods: ["GET", "POST"]
            }
        });
        
        this.classroomService = new ClassroomService(database);
        this.initializeSocketHandlers();
    }

    private initializeSocketHandlers() {
        this.io.on('connection', (socket: Socket) => {
            console.log(`客户端连接: ${socket.id}`);

            // 客户机连接注册
            socket.on('client:register', async (data) => {
                await this.handleClientRegister(socket, data);
            });

            // 教师控制台注册
            socket.on('teacher:register', async (data) => {
                await this.handleTeacherRegister(socket, data);
            });

            // 客户机状态更新
            socket.on('client:status_update', async (data) => {
                await this.handleClientStatusUpdate(socket, data);
            });

            // 教师操作
            socket.on('teacher:operation', async (data) => {
                await this.handleTeacherOperation(socket, data);
            });

            // 消息广播
            socket.on('message:broadcast', async (data) => {
                await this.handleMessageBroadcast(socket, data);
            });

            // 文件传输事件
            socket.on('file:transfer_start', async (data) => {
                await this.handleFileTransferStart(socket, data);
            });

            socket.on('file:transfer_progress', async (data) => {
                await this.handleFileTransferProgress(socket, data);
            });

            socket.on('file:transfer_complete', async (data) => {
                await this.handleFileTransferComplete(socket, data);
            });

            // 屏幕截图上传
            socket.on('screen:thumbnail', async (data) => {
                await this.handleScreenThumbnail(socket, data);
            });

            // 心跳检测
            socket.on('heartbeat', async (data) => {
                await this.handleHeartbeat(socket, data);
            });

            // 断开连接处理
            socket.on('disconnect', async () => {
                await this.handleDisconnect(socket);
            });
        });

        // 定期清理离线客户机
        setInterval(async () => {
            await this.cleanupOfflineClients();
        }, 60000); // 每分钟清理一次

        // 定期广播网格更新
        setInterval(async () => {
            await this.broadcastGridUpdate();
        }, 30000); // 每30秒广播一次
    }

    // 客户机注册处理
    private async handleClientRegister(socket: Socket, data: any) {
        try {
            const { client_name, ip_address, system_info, position } = data;
            
            // 创建或更新客户机会话
            const sessionResult = await this.classroomService.createOrUpdateClientSession({
                client_name,
                ip_address,
                status: ClientStatus.ONLINE,
                position: position ? JSON.stringify(position) : undefined,
                system_info: system_info ? JSON.stringify(system_info) : undefined
            });

            if (sessionResult.success) {
                const clientSession = sessionResult.data!;
                
                // 存储socket连接
                this.connectedClients.set(clientSession.id, socket);
                socket.data.clientId = clientSession.id;
                socket.data.clientName = client_name;
                socket.data.type = 'client';

                // 加入客户机房间
                socket.join('clients');
                
                console.log(`客户机注册成功: ${client_name} (${clientSession.id})`);
                
                // 通知教师控制台
                await this.broadcastToTeachers('client:connected', {
                    client: clientSession
                });

                // 发送注册成功响应
                socket.emit('client:register_success', {
                    client_id: clientSession.id,
                    message: '注册成功'
                });

                // 广播网格更新
                await this.broadcastGridUpdate();
            } else {
                socket.emit('client:register_error', {
                    error: sessionResult.error
                });
            }
        } catch (error) {
            console.error('客户机注册失败:', error);
            socket.emit('client:register_error', {
                error: '注册失败'
            });
        }
    }

    // 教师控制台注册处理
    private async handleTeacherRegister(socket: Socket, data: any) {
        try {
            const { teacher_id, console_type } = data;
            
            // 存储教师socket连接
            this.teacherSockets.set(teacher_id, socket);
            socket.data.teacherId = teacher_id;
            socket.data.consoleType = console_type;
            socket.data.type = 'teacher';

            // 加入教师房间
            socket.join('teachers');
            
            console.log(`教师控制台连接: ${teacher_id} (${console_type})`);
            
            // 发送当前网格数据
            const gridData = await this.classroomService.getGridData();
            if (gridData.success) {
                socket.emit('grid:update', gridData.data);
            }

            // 发送注册成功响应
            socket.emit('teacher:register_success', {
                teacher_id,
                message: '控制台连接成功'
            });
        } catch (error) {
            console.error('教师控制台注册失败:', error);
            socket.emit('teacher:register_error', {
                error: '控制台连接失败'
            });
        }
    }

    // 客户机状态更新处理
    private async handleClientStatusUpdate(socket: Socket, data: any) {
        try {
            const clientId = socket.data.clientId;
            if (!clientId) return;

            const { status, system_info, screen_thumbnail } = data;
            
            // 更新数据库中的客户机状态
            await this.classroomService.updateClientStatus(
                clientId,
                status,
                system_info ? JSON.stringify(system_info) : undefined,
                screen_thumbnail
            );

            // 通知教师控制台
            await this.broadcastToTeachers('client:status_update', {
                client_id: clientId,
                status,
                system_info,
                screen_thumbnail
            });

            console.log(`客户机状态更新: ${socket.data.clientName} -> ${status}`);
        } catch (error) {
            console.error('客户机状态更新失败:', error);
        }
    }

    // 教师操作处理
    private async handleTeacherOperation(socket: Socket, data: any) {
        try {
            const { operation_type, target_clients, parameters } = data;
            const teacherId = socket.data.teacherId;

            if (!teacherId) {
                socket.emit('operation:error', { error: '未授权的操作' });
                return;
            }

            // 创建操作记录
            const operationResult = await this.classroomService.createClassroomOperation({
                teacher_id: teacherId,
                operation_type,
                target_clients,
                parameters
            });

            if (!operationResult.success) {
                socket.emit('operation:error', { error: operationResult.error });
                return;
            }

            const operation = operationResult.data!;

            // 向目标客户机发送操作指令
            const targetClientIds = JSON.parse(operation.target_clients);
            let successCount = 0;
            let failCount = 0;

            for (const clientId of targetClientIds) {
                const clientSocket = this.connectedClients.get(clientId);
                if (clientSocket) {
                    clientSocket.emit('operation:execute', {
                        operation_id: operation.id,
                        operation_type,
                        parameters: parameters ? JSON.parse(JSON.stringify(parameters)) : {}
                    });
                    successCount++;
                } else {
                    failCount++;
                }
            }

            // 更新操作状态
            const statusMessage = `成功发送到 ${successCount} 个客户机，${failCount} 个客户机离线`;
            await this.classroomService.updateOperationStatus(
                operation.id,
                successCount > 0 ? OperationStatus.EXECUTING : OperationStatus.FAILED,
                statusMessage
            );

            // 通知教师操作结果
            socket.emit('operation:result', {
                operation_id: operation.id,
                success: successCount > 0,
                message: statusMessage
            });

            console.log(`教师操作执行: ${operation_type} -> ${successCount}/${targetClientIds.length} 客户机`);
        } catch (error) {
            console.error('教师操作处理失败:', error);
            socket.emit('operation:error', { error: '操作执行失败' });
        }
    }

    // 消息广播处理
    private async handleMessageBroadcast(socket: Socket, data: any) {
        try {
            const { from_user_id, content, message_type, target_clients } = data;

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
                        const clientSocket = this.connectedClients.get(clientId);
                        if (clientSocket) {
                            clientSocket.emit('message:receive', {
                                message: messageResult.data,
                                content,
                                type: message_type || MessageType.INFO
                            });
                        }
                    }
                }
            } else {
                // 广播给所有客户机
                const messageResult = await this.classroomService.createMessage({
                    from_user_id,
                    to_client_id: null,
                    message_type: message_type || MessageType.INFO,
                    content
                });

                if (messageResult.success) {
                    this.io.to('clients').emit('message:receive', {
                        message: messageResult.data,
                        content,
                        type: message_type || MessageType.INFO
                    });
                }
            }

            socket.emit('message:sent', { success: true });
        } catch (error) {
            console.error('消息广播失败:', error);
            socket.emit('message:error', { error: '消息发送失败' });
        }
    }

    // 文件传输开始处理
    private async handleFileTransferStart(socket: Socket, data: any) {
        try {
            const { task_id, file_path, target_path, file_size } = data;
            
            // 通知教师控制台传输开始
            await this.broadcastToTeachers('file:transfer_start', {
                task_id,
                file_path,
                target_path,
                file_size,
                client_id: socket.data.clientId
            });

            console.log(`文件传输开始: ${file_path} -> ${socket.data.clientName}`);
        } catch (error) {
            console.error('文件传输开始处理失败:', error);
        }
    }

    // 文件传输进度处理
    private async handleFileTransferProgress(socket: Socket, data: any) {
        try {
            const { task_id, transferred_bytes, transfer_speed } = data;
            
            // 更新数据库中的传输进度
            await this.classroomService.updateTransferProgress(
                task_id,
                transferred_bytes,
                transfer_speed
            );

            // 通知教师控制台传输进度
            await this.broadcastToTeachers('file:transfer_progress', {
                task_id,
                transferred_bytes,
                transfer_speed,
                client_id: socket.data.clientId
            });
        } catch (error) {
            console.error('文件传输进度处理失败:', error);
        }
    }

    // 文件传输完成处理
    private async handleFileTransferComplete(socket: Socket, data: any) {
        try {
            const { task_id, status, error_message } = data;
            
            // 通知教师控制台传输完成
            await this.broadcastToTeachers('file:transfer_complete', {
                task_id,
                status,
                error_message,
                client_id: socket.data.clientId
            });

            console.log(`文件传输完成: ${task_id} -> ${status}`);
        } catch (error) {
            console.error('文件传输完成处理失败:', error);
        }
    }

    // 屏幕截图处理
    private async handleScreenThumbnail(socket: Socket, data: any) {
        try {
            const clientId = socket.data.clientId;
            if (!clientId) return;

            const { thumbnail_data } = data;
            
            // 更新客户机的屏幕截图
            await this.classroomService.updateClientStatus(
                clientId,
                ClientStatus.ONLINE,
                undefined,
                thumbnail_data
            );

            // 通知教师控制台
            await this.broadcastToTeachers('client:screen_update', {
                client_id: clientId,
                thumbnail_data
            });
        } catch (error) {
            console.error('屏幕截图处理失败:', error);
        }
    }

    // 心跳检测处理
    private async handleHeartbeat(socket: Socket, data: any) {
        try {
            const clientId = socket.data.clientId;
            if (!clientId) return;

            const { system_info } = data;
            
            // 更新最后活跃时间
            await this.classroomService.updateClientStatus(
                clientId,
                ClientStatus.ONLINE,
                system_info ? JSON.stringify(system_info) : undefined
            );

            // 发送心跳响应
            socket.emit('heartbeat:response', {
                timestamp: Date.now()
            });
        } catch (error) {
            console.error('心跳检测处理失败:', error);
        }
    }

    // 断开连接处理
    private async handleDisconnect(socket: Socket) {
        try {
            const clientId = socket.data.clientId;
            const teacherId = socket.data.teacherId;

            if (clientId) {
                // 客户机断开连接
                this.connectedClients.delete(clientId);
                
                // 更新客户机状态为离线
                await this.classroomService.updateClientStatus(
                    clientId,
                    ClientStatus.OFFLINE
                );

                // 通知教师控制台
                await this.broadcastToTeachers('client:disconnected', {
                    client_id: clientId
                });

                console.log(`客户机断开连接: ${socket.data.clientName} (${clientId})`);
                
                // 广播网格更新
                await this.broadcastGridUpdate();
            }

            if (teacherId) {
                // 教师控制台断开连接
                this.teacherSockets.delete(teacherId);
                console.log(`教师控制台断开连接: ${teacherId}`);
            }
        } catch (error) {
            console.error('断开连接处理失败:', error);
        }
    }

    // 向所有教师控制台广播消息
    private async broadcastToTeachers(event: string, data: any) {
        this.io.to('teachers').emit(event, data);
    }

    // 向所有客户机广播消息
    private async broadcastToClients(event: string, data: any) {
        this.io.to('clients').emit(event, data);
    }

    // 广播网格更新
    private async broadcastGridUpdate() {
        try {
            const gridData = await this.classroomService.getGridData();
            if (gridData.success) {
                await this.broadcastToTeachers('grid:update', gridData.data);
            }
        } catch (error) {
            console.error('广播网格更新失败:', error);
        }
    }

    // 清理离线客户机
    private async cleanupOfflineClients() {
        try {
            const result = await this.classroomService.removeOfflineClients(5);
            if (result.success && result.data! > 0) {
                console.log(`清理了 ${result.data} 个离线客户机`);
                await this.broadcastGridUpdate();
            }
        } catch (error) {
            console.error('清理离线客户机失败:', error);
        }
    }

    // 获取连接统计
    public getConnectionStats() {
        return {
            connected_clients: this.connectedClients.size,
            connected_teachers: this.teacherSockets.size,
            total_connections: this.io.sockets.sockets.size
        };
    }

    // 向特定客户机发送消息
    public async sendToClient(clientId: string, event: string, data: any) {
        const clientSocket = this.connectedClients.get(clientId);
        if (clientSocket) {
            clientSocket.emit(event, data);
            return true;
        }
        return false;
    }

    // 向特定教师发送消息
    public async sendToTeacher(teacherId: string, event: string, data: any) {
        const teacherSocket = this.teacherSockets.get(teacherId);
        if (teacherSocket) {
            teacherSocket.emit(event, data);
            return true;
        }
        return false;
    }
}