// 网格管理路由
import { Router } from 'express';
import { GridController } from '../controllers';

/**
 * 创建网格管理路由
 */
export function createGridRoutes(): Router {
  const router = Router();
  
  // 延迟创建控制器实例
  const getController = () => new GridController();

  // 网格配置相关路由
  router.get('/config', (req, res) => getController().getGridConfig(req, res));
  router.put('/config', (req, res) => getController().updateGridConfig(req, res));
  router.post('/config/reset', (req, res) => getController().resetGridConfig(req, res));
  router.post('/config/validate', (req, res) => getController().validateGridConfig(req, res));
  router.get('/config/template', (req, res) => getController().getConfigTemplate(req, res));
  router.get('/config/export', (req, res) => getController().exportGridConfig(req, res));
  router.post('/config/import', (req, res) => getController().importGridConfig(req, res));

  // 网格数据相关路由
  router.get('/data', (req, res) => getController().getGridData(req, res));
  router.get('/stats', (req, res) => getController().getGridStats(req, res));

  // 客户机管理相关路由
  router.get('/clients', (req, res) => getController().getAllClients(req, res));
  router.get('/clients/:clientId', (req, res) => getController().getClientById(req, res));
  router.post('/clients/:clientId/disconnect', (req, res) => getController().disconnectClient(req, res));
  router.post('/clients/:clientId/assign-position', (req, res) => getController().assignClientPosition(req, res));
  router.get('/clients/:clientId/history', (req, res) => getController().getClientHistory(req, res));

  // 搜索和过滤
  router.post('/clients/search', (req, res) => getController().searchClients(req, res));

  // 批量操作
  router.post('/clients/cleanup', (req, res) => getController().cleanupOfflineClients(req, res));

  return router;
}

// 导出路由创建函数
export default createGridRoutes;