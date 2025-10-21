// 客户机状态映射工具
import { ClientStatus } from '../types';

/**
 * 状态映射工具类
 */
export class StatusMapper {
  /**
   * 状态到颜色的映射
   */
  private static readonly STATUS_COLORS: Record<ClientStatus, string> = {
    [ClientStatus.ONLINE]: '#4caf50',      // 绿色
    [ClientStatus.OFFLINE]: '#f44336',     // 红色
    [ClientStatus.CONNECTING]: '#ff9800',  // 橙色
    [ClientStatus.IDLE]: '#2196f3',        // 蓝色
    [ClientStatus.TRANSFERRING]: '#9c27b0' // 紫色
  };

  /**
   * 状态到CSS类名的映射
   */
  private static readonly STATUS_CLASSES: Record<ClientStatus, string> = {
    [ClientStatus.ONLINE]: 'client-online',
    [ClientStatus.OFFLINE]: 'client-offline',
    [ClientStatus.CONNECTING]: 'client-connecting',
    [ClientStatus.IDLE]: 'client-idle',
    [ClientStatus.TRANSFERRING]: 'client-transferring'
  };

  /**
   * 状态到显示文本的映射
   */
  private static readonly STATUS_LABELS: Record<ClientStatus, string> = {
    [ClientStatus.ONLINE]: '在线',
    [ClientStatus.OFFLINE]: '离线',
    [ClientStatus.CONNECTING]: '连接中',
    [ClientStatus.IDLE]: '空闲',
    [ClientStatus.TRANSFERRING]: '传输中'
  };

  /**
   * 状态到图标的映射
   */
  private static readonly STATUS_ICONS: Record<ClientStatus, string> = {
    [ClientStatus.ONLINE]: '🟢',
    [ClientStatus.OFFLINE]: '🔴',
    [ClientStatus.CONNECTING]: '🟡',
    [ClientStatus.IDLE]: '🔵',
    [ClientStatus.TRANSFERRING]: '🟣'
  };

  /**
   * 获取状态对应的颜色
   */
  static getStatusColor(status: ClientStatus): string {
    return this.STATUS_COLORS[status] || '#9e9e9e';
  }

  /**
   * 获取状态对应的CSS类名
   */
  static getStatusClass(status: ClientStatus): string {
    return this.STATUS_CLASSES[status] || 'client-unknown';
  }

  /**
   * 获取状态对应的显示文本
   */
  static getStatusLabel(status: ClientStatus): string {
    return this.STATUS_LABELS[status] || '未知';
  }

  /**
   * 获取状态对应的图标
   */
  static getStatusIcon(status: ClientStatus): string {
    return this.STATUS_ICONS[status] || '⚪';
  }

  /**
   * 从字符串转换为状态枚举
   */
  static parseStatus(statusString: string): ClientStatus {
    const normalizedStatus = statusString.toLowerCase();
    
    switch (normalizedStatus) {
      case 'online':
      case 'connected':
        return ClientStatus.ONLINE;
      case 'offline':
      case 'disconnected':
        return ClientStatus.OFFLINE;
      case 'connecting':
        return ClientStatus.CONNECTING;
      case 'idle':
        return ClientStatus.IDLE;
      case 'transferring':
      case 'busy':
        return ClientStatus.TRANSFERRING;
      default:
        return ClientStatus.OFFLINE;
    }
  }

  /**
   * 获取所有可用状态
   */
  static getAllStatuses(): ClientStatus[] {
    return Object.values(ClientStatus);
  }

  /**
   * 获取状态的完整信息
   */
  static getStatusInfo(status: ClientStatus): {
    status: ClientStatus;
    color: string;
    class: string;
    label: string;
    icon: string;
  } {
    return {
      status,
      color: this.getStatusColor(status),
      class: this.getStatusClass(status),
      label: this.getStatusLabel(status),
      icon: this.getStatusIcon(status)
    };
  }

  /**
   * 判断状态是否为活跃状态
   */
  static isActiveStatus(status: ClientStatus): boolean {
    return status === ClientStatus.ONLINE || 
           status === ClientStatus.TRANSFERRING ||
           status === ClientStatus.IDLE;
  }

  /**
   * 判断状态是否为非活跃状态
   */
  static isInactiveStatus(status: ClientStatus): boolean {
    return status === ClientStatus.OFFLINE;
  }

  /**
   * 判断状态是否为过渡状态
   */
  static isTransitionStatus(status: ClientStatus): boolean {
    return status === ClientStatus.CONNECTING;
  }

  /**
   * 获取状态优先级（用于排序）
   */
  static getStatusPriority(status: ClientStatus): number {
    const priorities: Record<ClientStatus, number> = {
      [ClientStatus.TRANSFERRING]: 1,  // 最高优先级
      [ClientStatus.ONLINE]: 2,
      [ClientStatus.IDLE]: 3,
      [ClientStatus.CONNECTING]: 4,
      [ClientStatus.OFFLINE]: 5        // 最低优先级
    };
    
    return priorities[status] || 999;
  }

  /**
   * 根据优先级排序状态
   */
  static sortByPriority(statuses: ClientStatus[]): ClientStatus[] {
    return statuses.sort((a, b) => 
      this.getStatusPriority(a) - this.getStatusPriority(b)
    );
  }

  /**
   * 生成状态过滤选项
   */
  static getFilterOptions(): Array<{
    value: ClientStatus;
    label: string;
    color: string;
    icon: string;
  }> {
    return this.getAllStatuses().map(status => ({
      value: status,
      label: this.getStatusLabel(status),
      color: this.getStatusColor(status),
      icon: this.getStatusIcon(status)
    }));
  }

  /**
   * 验证状态值是否有效
   */
  static isValidStatus(status: string): boolean {
    return Object.values(ClientStatus).includes(status as ClientStatus);
  }

  /**
   * 获取状态变化的描述
   */
  static getStatusChangeDescription(
    fromStatus: ClientStatus, 
    toStatus: ClientStatus
  ): string {
    const fromLabel = this.getStatusLabel(fromStatus);
    const toLabel = this.getStatusLabel(toStatus);
    return `状态从 ${fromLabel} 变更为 ${toLabel}`;
  }

  /**
   * 判断状态变化是否为改善
   */
  static isStatusImprovement(
    fromStatus: ClientStatus, 
    toStatus: ClientStatus
  ): boolean {
    const fromPriority = this.getStatusPriority(fromStatus);
    const toPriority = this.getStatusPriority(toStatus);
    return toPriority < fromPriority;
  }

  /**
   * 获取状态对应的动画类名
   */
  static getStatusAnimation(status: ClientStatus): string {
    const animations: Record<ClientStatus, string> = {
      [ClientStatus.ONLINE]: 'pulse-green',
      [ClientStatus.OFFLINE]: 'fade-red',
      [ClientStatus.CONNECTING]: 'blink-orange',
      [ClientStatus.IDLE]: 'steady-blue',
      [ClientStatus.TRANSFERRING]: 'spin-purple'
    };
    
    return animations[status] || '';
  }
}