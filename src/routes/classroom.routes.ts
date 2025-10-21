// 多媒体教室管理路由
import { Router } from 'express';
import { ClassroomController } from '../controllers/classroom.controller';
import { Database } from 'sqlite3';

// 创建控制器实例的工厂函数
export const createClassroomRoutes = (database: Database) => {
    const router = Router();
    const classroomController = new ClassroomController(database);

    // 网格管理
    router.get('/grid', classroomController.getGrid.bind(classroomController));
    router.put('/grid', classroomController.updateGridConfig.bind(classroomController));

    // 客户机管理
    router.get('/clients', classroomController.getClients.bind(classroomController));
    router.put('/clients/:clientId/status', classroomController.updateClientStatus.bind(classroomController));

    // 课堂操作
    router.post('/operation', classroomController.executeOperation.bind(classroomController));

    // 消息管理
    router.post('/messages', classroomController.sendMessage.bind(classroomController));
    router.get('/messages', classroomController.getMessages.bind(classroomController));

    // 文件传输
    router.post('/distribute-files', classroomController.distributeFiles.bind(classroomController));
    router.get('/transfer-tasks', classroomController.getTransferTasks.bind(classroomController));

    return router;
};

export default createClassroomRoutes;