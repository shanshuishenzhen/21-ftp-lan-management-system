// 客户机状态API路由
import { Router, Request, Response } from 'express';
import { GridManagerService } from '@/grid/services/grid-manager.service';
import { ClientStatus } from '@/grid/types';
import { logger } from '@/utils';

const router = Router();

/**
 * 接收客户机状态报告
 */
router.post('/status', async (req: Request, res: Response) => {
  try {
    const { client_name, ip_address, status, system_info, last_seen } = req.body;
    
    if (!client_name || !ip_address) {
      return res.status(400).json({
        error: 'client_name and ip_address are required'
      });
    }
    
    // 获取网格管理服务
    const gridManager = GridManagerService.getInstance();
    
    // 更新或创建客户机状态
    const clientData = {
      ipAddress: ip_address,
      status: status === 'online' ? ClientStatus.ONLINE : ClientStatus.OFFLINE,
      connectedAt: new Date(),
      lastSeen: last_seen ? new Date(last_seen) : new Date(),
      systemInfo: system_info || {},
      clientName: client_name
    };
    
    // 处理客户机连接
    const result = await gridManager.handleClientConnection(
      client_name,
      ip_address,
      clientData
    );
    
    if (result.success) {
      logger.debug(`客户机状态更新: ${client_name} (${ip_address}) - ${status}`);
      
      res.json({
        success: true,
        message: 'Status updated successfully',
        client: {
          id: client_name,
          ip: ip_address,
          status: status
        }
      });
    } else {
      res.status(500).json({
        error: 'Failed to update client status',
        details: result.error
      });
    }
    
  } catch (error) {
    logger.error('处理客户机状态报告失败:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * 获取所有客户机状态
 */
router.get('/status', async (req: Request, res: Response) => {
  try {
    const gridManager = GridManagerService.getInstance();
    const clients = gridManager.getAllClients();
    
    const clientsData = clients.map(client => ({
      id: client.id,
      name: client.clientName || client.id,
      ip_address: client.ipAddress,
      status: client.status,
      connected_at: client.connectedAt,
      last_seen: client.lastSeen,
      system_info: client.systemInfo || {}
    }));
    
    res.json({
      success: true,
      clients: clientsData,
      total: clientsData.length,
      online: clientsData.filter(c => c.status === ClientStatus.ONLINE).length
    });
    
  } catch (error) {
    logger.error('获取客户机状态失败:', error);
    res.status(500).json({
      error: 'Failed to get client status',
      message: error.message
    });
  }
});

/**
 * 客户机离线通知
 */
router.post('/offline', async (req: Request, res: Response) => {
  try {
    const { client_name, ip_address } = req.body;
    
    if (!client_name) {
      return res.status(400).json({
        error: 'client_name is required'
      });
    }
    
    const gridManager = GridManagerService.getInstance();
    const result = await gridManager.handleClientDisconnection(client_name);
    
    if (result.success) {
      logger.info(`客户机离线: ${client_name} (${ip_address})`);
      res.json({
        success: true,
        message: 'Client marked as offline'
      });
    } else {
      res.status(500).json({
        error: 'Failed to mark client as offline',
        details: result.error
      });
    }
    
  } catch (error) {
    logger.error('处理客户机离线失败:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

export default router;