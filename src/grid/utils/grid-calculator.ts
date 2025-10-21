// 网格计算工具类
import { GridConfig, GridPosition, GridCell, ClientData } from '../types';

/**
 * 网格计算工具类
 */
export class GridCalculator {
  /**
   * 计算网格总容量
   */
  static calculateCapacity(config: GridConfig): number {
    return config.rows * config.cols;
  }

  /**
   * 计算位置索引
   */
  static positionToIndex(position: GridPosition, cols: number): number {
    return position.row * cols + position.col;
  }

  /**
   * 索引转换为位置
   */
  static indexToPosition(index: number, cols: number): GridPosition {
    return {
      row: Math.floor(index / cols),
      col: index % cols
    };
  }

  /**
   * 验证位置是否有效
   */
  static isValidPosition(position: GridPosition, config: GridConfig): boolean {
    return position.row >= 0 && 
           position.row < config.rows && 
           position.col >= 0 && 
           position.col < config.cols;
  }

  /**
   * 查找下一个空闲位置
   */
  static findNextEmptyPosition(
    cells: GridCell[][], 
    config: GridConfig
  ): GridPosition | null {
    for (let row = 0; row < config.rows; row++) {
      for (let col = 0; col < config.cols; col++) {
        if (cells[row] && cells[row][col] && cells[row][col].isEmpty) {
          return { row, col };
        }
      }
    }
    return null;
  }

  /**
   * 初始化空网格
   */
  static initializeEmptyGrid(config: GridConfig): GridCell[][] {
    const cells: GridCell[][] = [];
    
    for (let row = 0; row < config.rows; row++) {
      cells[row] = [];
      for (let col = 0; col < config.cols; col++) {
        cells[row][col] = {
          position: { row, col },
          isEmpty: true
        };
      }
    }
    
    return cells;
  }

  /**
   * 计算网格中客户机的分布
   */
  static calculateDistribution(cells: GridCell[][]): {
    total: number;
    occupied: number;
    empty: number;
    occupancyRate: number;
  } {
    let total = 0;
    let occupied = 0;
    
    for (const row of cells) {
      for (const cell of row) {
        total++;
        if (!cell.isEmpty) {
          occupied++;
        }
      }
    }
    
    const empty = total - occupied;
    const occupancyRate = total > 0 ? (occupied / total) * 100 : 0;
    
    return {
      total,
      occupied,
      empty,
      occupancyRate: Math.round(occupancyRate * 100) / 100
    };
  }

  /**
   * 获取相邻位置
   */
  static getAdjacentPositions(
    position: GridPosition, 
    config: GridConfig
  ): GridPosition[] {
    const adjacent: GridPosition[] = [];
    const directions = [
      { row: -1, col: 0 },  // 上
      { row: 1, col: 0 },   // 下
      { row: 0, col: -1 },  // 左
      { row: 0, col: 1 }    // 右
    ];
    
    for (const dir of directions) {
      const newPos = {
        row: position.row + dir.row,
        col: position.col + dir.col
      };
      
      if (this.isValidPosition(newPos, config)) {
        adjacent.push(newPos);
      }
    }
    
    return adjacent;
  }

  /**
   * 计算两个位置之间的距离
   */
  static calculateDistance(pos1: GridPosition, pos2: GridPosition): number {
    const rowDiff = Math.abs(pos1.row - pos2.row);
    const colDiff = Math.abs(pos1.col - pos2.col);
    return Math.sqrt(rowDiff * rowDiff + colDiff * colDiff);
  }

  /**
   * 查找最佳位置（基于某种策略）
   */
  static findOptimalPosition(
    cells: GridCell[][],
    config: GridConfig,
    strategy: 'center' | 'corner' | 'random' = 'center'
  ): GridPosition | null {
    const emptyPositions: GridPosition[] = [];
    
    // 收集所有空位置
    for (let row = 0; row < config.rows; row++) {
      for (let col = 0; col < config.cols; col++) {
        if (cells[row][col].isEmpty) {
          emptyPositions.push({ row, col });
        }
      }
    }
    
    if (emptyPositions.length === 0) {
      return null;
    }
    
    switch (strategy) {
      case 'center':
        // 选择最接近中心的位置
        const center = {
          row: Math.floor(config.rows / 2),
          col: Math.floor(config.cols / 2)
        };
        
        return emptyPositions.reduce((closest, pos) => {
          const currentDistance = this.calculateDistance(pos, center);
          const closestDistance = this.calculateDistance(closest, center);
          return currentDistance < closestDistance ? pos : closest;
        });
        
      case 'corner':
        // 选择角落位置
        const corners = [
          { row: 0, col: 0 },
          { row: 0, col: config.cols - 1 },
          { row: config.rows - 1, col: 0 },
          { row: config.rows - 1, col: config.cols - 1 }
        ];
        
        for (const corner of corners) {
          if (emptyPositions.some(pos => pos.row === corner.row && pos.col === corner.col)) {
            return corner;
          }
        }
        return emptyPositions[0];
        
      case 'random':
        // 随机选择
        const randomIndex = Math.floor(Math.random() * emptyPositions.length);
        return emptyPositions[randomIndex];
        
      default:
        return emptyPositions[0];
    }
  }

  /**
   * 重新排列网格（优化布局）
   */
  static optimizeLayout(
    clients: ClientData[],
    config: GridConfig
  ): Map<string, GridPosition> {
    const positions = new Map<string, GridPosition>();
    const sortedClients = [...clients].sort((a, b) => {
      // 按连接时间排序，早连接的客户机优先获得更好的位置
      return a.connectedAt.getTime() - b.connectedAt.getTime();
    });
    
    let currentRow = 0;
    let currentCol = 0;
    
    for (const client of sortedClients) {
      if (currentRow < config.rows) {
        positions.set(client.id, { row: currentRow, col: currentCol });
        
        currentCol++;
        if (currentCol >= config.cols) {
          currentCol = 0;
          currentRow++;
        }
      }
    }
    
    return positions;
  }

  /**
   * 验证网格配置
   */
  static validateConfig(config: Partial<GridConfig>): {
    isValid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];
    
    if (config.rows !== undefined) {
      if (config.rows < 2 || config.rows > 10) {
        errors.push('行数必须在2-10之间');
      }
    }
    
    if (config.cols !== undefined) {
      if (config.cols < 2 || config.cols > 10) {
        errors.push('列数必须在2-10之间');
      }
    }
    
    if (config.refreshInterval !== undefined) {
      if (config.refreshInterval < 1 || config.refreshInterval > 60) {
        errors.push('刷新间隔必须在1-60秒之间');
      }
    }
    
    if (config.cellSize !== undefined) {
      const validSizes = ['small', 'medium', 'large'];
      if (!validSizes.includes(config.cellSize)) {
        errors.push('单元格大小必须是small、medium或large');
      }
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }
}