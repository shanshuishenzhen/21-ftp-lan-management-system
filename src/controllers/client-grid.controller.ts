// 客户机网格数据控制器
import { Request, Response } from 'express';
import { ClientGridService } from '@/grid/services';
import { GridValidator } from '@/grid/utils/validation';
import { ClientStatus } from '@/grid/types';
import { logger } from '@/utils';

/**
 * 客户机网格数据控制器
 */
export class ClientGridController {
  private clientGridService: ClientGridService;

  constructor() {
    this.clientGridService = ClientGridService.getInstance();
  }

  /**
   * 获取网格数据
   */
  async getGridData(req: Request, res: Response): Promise<void> {
    try {
      const gridData = this.clientGridService.getGridData();
      
      res.json({
        success: true,
        data: {
          config: gridData.config,
          cells: gridData.cells,
          clientCount: gridData.clients.size,
          lastUpdated: gridData.lastUpdated
        },
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      logger.error('获取网格数据失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'GET_GRID_DATA_FAILED',
          message: '获取网格数据失败'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 获取客户机详情
   */
  async getClientDetails(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      
      if (!clientId) {
        res.status(400).json({
          success: false,
          error: {
            code: 'MISSING_CLIENT_ID',
            message: '客户机ID不能为空'
          },
          timestamp: new Date().toISOString()
        });
        return;
      }

      const result = await this.clientGridService.getClientDetails(clientId);
      
      if (result.success) {
        res.json({
          success: true,
          data: result.data,
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(404).json({
          success: false,
          error: {
            code: 'CLIENT_NOT_FOUND',
            message: result.message,
            details: result.error
          },
          timestamp: new Date().toISOString()
        });
      }
    } catch (error) {
      logger.error('获取客户机详情失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'GET_CLIENT_DETAILS_ERROR',
          message: '获取客户机详情时发生错误'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 断开客户机连接
   */
  async disconnectClient(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      
      if (!clientId) {
        res.status(400).json({
          success: false,
          error: {
            code: 'MISSING_CLIENT_ID',
            message: '客户机ID不能为空'
          },
          timestamp: new Date().toISOString()
        });
        return;
      }

      // 更新客户机状态为离线
      const result = await this.clientGridService.updateClientStatus(
        clientId, 
        ClientStatus.OFFLINE
      );

      if (result.success) {
        // 同时断开FTP连接
        const ftpServer = this.clientGridService['ftpServiceManager'].getFTPServer();
        await ftpServer.disconnectClient(clientId);

        res.json({
          success: true,
          message: '客户机连接已断开',
          data: { clientId },
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(400).json({
          success: false,
          error: {
            code: 'DISCONNECT_FAILED',
            message: result.message,
            details: result.error
          },
          timestamp: new Date().toISOString()
        });
      }
    } catch (error) {
      logger.error('断开客户机连接失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'DISCONNECT_ERROR',
          message: '断开客户机连接时发生错误'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 手动分配客户机位置
   */
  async assignClientPosition(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      const { row, col } = req.body;

      if (!clientId) {
        res.status(400).json({
          success: false,
          error: {
            code: 'MISSING_CLIENT_ID',
            message: '客户机ID不能为空'
          },
          timestamp: new Date().toISOString()
        });
        return;
      }

      if (typeof row !== 'number' || typeof col !== 'number') {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_POSITION',
            message: '位置参数必须是数字'
          },
          timestamp: new Date().toISOString()
        });
        return;
      }

      const result = await this.clientGridService.assignClientPosition(
        clientId, 
        { row, col }
      );

      if (result.success) {
        res.json({
          success: true,
          data: result.data,
          message: result.message,
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(400).json({
          success: false,
          error: {
            code: 'ASSIGN_POSITION_FAILED',
            message: result.message,
            details: result.error
          },
          timestamp: new Date().toISOString()
        });
      }
    } catch (error) {
      logger.error('分配客户机位置失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'ASSIGN_POSITION_ERROR',
          message: '分配客户机位置时发生错误'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 刷新网格数据
   */
  async refreshGrid(req: Request, res: Response): Promise<void> {
    try {
      await this.clientGridService.refreshGridData();
      const gridData = this.clientGridService.getGridData();
      
      res.json({
        success: true,
        data: {
          config: gridData.config,
          cells: gridData.cells,
          clientCount: gridData.clients.size,
          lastUpdated: gridData.lastUpdated
        },
        message: '网格数据刷新成功',
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      logger.error('刷新网格数据失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'REFRESH_GRID_ERROR',
          message: '刷新网格数据时发生错误'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 获取客户机列表
   */
  async getClients(req: Request, res: Response): Promise<void> {
    try {
      const clients = this.clientGridService.getAllClients();
      
      // 支持状态过滤
      const { status } = req.query;
      let filteredClients = clients;
      
      if (status && typeof status === 'string') {
        const targetStatus = status as ClientStatus;
        if (Object.values(ClientStatus).includes(targetStatus)) {
          filteredClients = clients.filter(client => client.status === targetStatus);
        }
      }

      res.json({
        success: true,
        data: {
          clients: filteredClients,
          total: filteredClients.length,
          filtered: status ? true : false,
          filter: status || null
        },
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      logger.error('获取客户机列表失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'GET_CLIENTS_ERROR',
          message: '获取客户机列表时发生错误'
        },
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 更新客户机状态
   */
  async updateClientStatus(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      const { status, metadata } = req.body;

      if (!clientId) {
        res.status(400).json({
          success: false,
          error: {
            code: 'MISSING_CLIENT_ID',
            message: '客户机ID不能为空'
          },
          timestamp: new Date().toISOString()
        });
        return;
      }

      if (!status || !Object.values(ClientStatus).includes(status)) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_STATUS',
            message: '客户机状态无效'
          },
          timestamp: new Date().toISOString()
        });
        return;
      }

      const result = await this.clientGridService.updateClientStatus(
        clientId, 
        status as ClientStatus, 
        metadata
      );

      if (result.success) {
        res.json({
          success: true,
          data: result.data,
          message: result.message,
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(400).json({
          success: false,
          error: {
            code: 'UPDATE_STATUS_FAILED',
            message: result.message,
            details: result.error
          },
          timestamp: new Date().toISOString()
        });
      }
    } catch (error) {
      logger.error('更新客户机状态失败:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'UPDATE_STATUS_ERROR',
          message: '更新客户机状态时发生错误'
        },
        timestamp: new Date().toISOString()
      });
    }
  }
}