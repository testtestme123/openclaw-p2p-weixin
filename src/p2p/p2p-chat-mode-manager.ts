/**
 * P2P 对话模式状态管理器
 * ====================
 * 
 * 核心安全机制：
 * - 一旦进入P2P对话模式，**完全禁止**向OpenClaw Gateway发送任何消息
 * - 一旦启动P2P广播服务，**完全禁止**广播相关消息发送到Gateway
 * - 退出P2P对话模式后，**恢复**向OpenClaw Gateway发送消息
 * 
 * 使用场景：
 * 1. 用户通过 `/p2p 选择 X` 进入P2P模式 → 自动激活隔离
 * 2. 用户通过 `/p2p 断开` 退出P2P模式 → 自动解除隔离
 * 3. P2P会话超时自动断开 → 自动解除隔离
 * 4. 系统重启/崩溃 → 默认非P2P模式（安全）
 * 5. 广播服务启动 → 自动启用广播隔离模式
 * 6. 广播服务停止 → 自动解除广播隔离模式
 */

import type { SocialContact } from '../types.js';

/**
 * P2P对话模式状态枚举
 */
export enum P2PChatMode {
  /** 非P2P模式（默认）- 正常与Gateway通信 */
  INACTIVE = 'inactive',
  
  /** P2P对话模式活跃 - 禁止向Gateway发送消息 */
  ACTIVE = 'active',
}

/**
 * 广播隔离模式状态枚举（新增）
 */
export enum BroadcastIsolationMode {
  /** 广播隔离未启用（默认）- 广播相关消息可以正常处理 */
  DISABLED = 'disabled',
  
  /** 广播隔离已启用 - 禁止广播消息发送到Gateway */
  ENABLED = 'enabled',
}

/**
 * P2P对话模式信息
 */
export interface P2PChatModeInfo {
  /** 当前模式 */
  mode: P2PChatMode;
  
  /** 如果处于ACTIVE模式，记录目标联系人信息 */
  targetContact?: {
    contactId: string;
    displayName: string;
    peerId?: string;
    anonymousId?: string;
    source: string;
  };
  
  /** 会话ID（如果有的话） */
  sessionId?: string;
  
  /** 模式激活时间 */
  activatedAt?: string;
  
  /** 模式持续时间（秒） */
  durationSeconds?: number;
  
  /** 被拦截的Gateway消息数 */
  interceptedMessagesCount: number;
  
  /** 上次拦截时间 */
  lastInterceptedAt?: string;

  // ===== 新增：广播隔离相关字段 =====
  
  /** 广播隔离模式状态 */
  broadcastIsolationMode?: BroadcastIsolationMode;
  
  /** 被拦截的广播消息数 */
  interceptedBroadcastCount?: number;
  
  /** 上次广播拦截时间 */
  lastBroadcastInterceptedAt?: string;
  
  /** 启用广播隔离的服务列表 */
  activeBroadcastServices?: string[];
}

/**
 * Gateway消息拦截结果
 */
export interface GatewayInterceptionResult {
  /** 是否被拦截 */
  intercepted: boolean;
  
  /** 原因 */
  reason: string;
  
  /** 建议操作 */
  suggestedAction: 'ignore' | 'notify_user' | 'queue_for_later';
  
  /** 拦截时间戳 */
  timestamp: string;
  
  /** 原始消息内容（脱敏） */
  originalMessagePreview?: string;

  // ===== 新增：广播相关字段 =====
  
  /** 是否为广播消息 */
  isBroadcastMessage?: boolean;
  
  /** 广播类型（如果是广播消息） */
  broadcastType?: 'social_need' | 'product_promotion' | 'unknown';
  
  /** 拦截来源（P2P聊天模式 或 广播隔离模式） */
  interceptionSource?: 'p2p_chat_mode' | 'broadcast_isolation' | 'both';
}

/**
 * P2P对话模式管理器（单例）
 */
export class P2PChatModeManager {
  private static instance: P2PChatModeManager | null = null;
  
  private currentMode: P2PChatMode = P2PChatMode.INACTIVE;
  
  private modeInfo: P2PChatModeInfo = {
    mode: P2PChatMode.INACTIVE,
    interceptedMessagesCount: 0,
  };
  
  /** 模式变化回调列表 */
  private onModeChangeCallbacks: Array<(oldMode: P2PChatMode, newMode: P2PChatMode, info: P2PChatModeInfo) => void> = [];
  
  /** 消息拦截回调列表 */
  private onMessageInterceptedCallbacks: Array<(result: GatewayInterceptionResult) => void> = [];
  
  /** 是否已初始化 */
  private initialized = false;

  // ===== 新增：广播隔离相关属性 =====
  
  /** 广播隔离模式状态 */
  private broadcastIsolationMode: BroadcastIsolationMode = BroadcastIsolationMode.DISABLED;
  
  /** 启用广播隔离的服务列表 */
  private activeBroadcastServices: Set<string> = new Set();
  
  /** 被拦截的广播消息数 */
  private interceptedBroadcastCount = 0;

  /**
   * 获取单例实例
   */
  static getInstance(): P2PChatModeManager {
    if (!P2PChatModeManager.instance) {
      P2PChatModeManager.instance = new P2PChatModeManager();
    }
    return P2PChatModeManager.instance;
  }

  /**
   * 重置单例（用于测试）
   */
  static resetInstance(): void {
    if (P2PChatModeManager.instance) {
      P2PChatModeManager.instance.shutdown();
      P2PChatModeManager.instance = null;
    }
  }

  /**
   * 私有构造函数
   */
  private constructor() {
    console.log('[P2PChatModeManager] ✅ 已创建实例');
  }

  // ==================== 初始化与关闭 ====================

  /**
   * 初始化管理器
   */
  async initialize(): Promise<boolean> {
    try {
      console.log('[P2PChatModeManager] 正在初始化...');
      
      // 确保初始状态为INACTIVE（安全默认值）
      this.currentMode = P2PChatMode.INACTIVE;
      this.modeInfo = {
        mode: P2PChatMode.INACTIVE,
        interceptedMessagesCount: 0,
        // 初始化广播隔离状态
        broadcastIsolationMode: BroadcastIsolationMode.DISABLED,
        interceptedBroadcastCount: 0,
        activeBroadcastServices: [],
      };

      // 初始化广播隔离状态
      this.broadcastIsolationMode = BroadcastIsolationMode.DISABLED;
      this.activeBroadcastServices.clear();
      this.interceptedBroadcastCount = 0;

      this.initialized = true;
      
      console.log('[P2PChatModeManager] ✅ 初始化成功 (当前模式: INACTIVE, 广播隔离: DISABLED)');
      return true;
    } catch (error) {
      console.error(`[P2PChatModeManager] ❌ 初始化失败: ${error}`);
      return false;
    }
  }

  /**
   * 关闭管理器
   */
  shutdown(): void {
    if (this.currentMode === P2PChatMode.ACTIVE) {
      this.deactivateMode('系统关闭');
    }

    // 清理广播隔离状态
    if (this.broadcastIsolationMode === BroadcastIsolationMode.ENABLED) {
      this.disableBroadcastIsolation('系统关闭');
    }

    this.onModeChangeCallbacks = [];
    this.onMessageInterceptedCallbacks = [];
    this.initialized = false;

    console.log('[P2PChatModeManager] ✅ 已关闭');
  }

  // ==================== 模式控制 ====================

  /**
   * 激活P2P对话模式（进入P2P聊天）
   * 
   * @param targetContact 目标联系人
   * @param sessionId 可选的会话ID
   */
  async activateMode(
    targetContact: SocialContact,
    sessionId?: string
  ): Promise<P2PChatModeInfo> {
    
    const oldMode = this.currentMode;
    
    if (this.currentMode === P2PChatMode.ACTIVE) {
      console.warn(
        `[P2PChatModeManager] ⚠️ P2P模式已激活 (当前: ${this.modeInfo.targetContact?.displayName})`
      );
      return this.modeInfo;
    }

    // 切换到ACTIVE模式
    this.currentMode = P2PChatMode.ACTIVE;
    
    const now = new Date().toISOString();
    this.modeInfo = {
      mode: P2PChatMode.ACTIVE,
      targetContact: {
        contactId: targetContact.contactId,
        displayName: targetContact.profile.displayName || '未知用户',
        peerId: targetContact.profile.peerId,
        anonymousId: targetContact.profile.anonymousId,
        source: targetContact.source,
      },
      sessionId,
      activatedAt: now,
      durationSeconds: 0,
      interceptedMessagesCount: 0,
    };

    console.log(
      `[P2PChatModeManager] 🔒 **P2P对话模式已激活**\n` +
      `   👤 目标: ${this.modeInfo.targetContact?.displayName}\n` +
      `   🆔 ID: ${this.modeInfo.targetContact?.contactId}\n` +
      `   🕐 时间: ${now}\n` +
      `   ⚠️  已启用Gateway消息拦截！`
    );

    // 触发回调
    this.notifyModeChange(oldMode, P2PChatMode.ACTIVE);

    return { ...this.modeInfo };
  }

  /**
   * 停用P2P对话模式（退出P2P聊天）
   * 
   * @param reason 退出原因
   */
  async deactivateMode(reason: string = '用户主动退出'): Promise<P2PChatModeInfo> {
    
    const oldMode = this.currentMode;
    
    if (this.currentMode === P2PChatMode.INACTIVE) {
      console.warn('[P2PChatModeManager] ℹ️ P2P模式已是非激活状态');
      return this.modeInfo;
    }

    // 计算持续时间
    let durationSeconds = 0;
    if (this.modeInfo.activatedAt) {
      const activatedTime = new Date(this.modeInfo.activatedAt).getTime();
      durationSeconds = Math.floor((Date.now() - activatedTime) / 1000);
    }

    const previousTarget = this.modeInfo.targetContact?.displayName || '未知';
    const interceptedCount = this.modeInfo.interceptedMessagesCount;

    // 切换到INACTIVE模式
    this.currentMode = P2PChatMode.INACTIVE;
    
    this.modeInfo = {
      mode: P2PChatMode.INACTIVE,
      interceptedMessagesCount: 0,
    };

    console.log(
      `[P2PChatModeManager] 🔓 **P2P对话模式已停用**\n` +
      `   📝 原因: ${reason}\n` +
      `   👤 之前目标: ${previousTarget}\n` +
      `   ⏱️ 持续时间: ${this.formatDuration(durationSeconds)}\n` +
      `   🚫 拦截消息数: ${interceptedCount}\n` +
      `   ✅ 已恢复Gateway通信！`
    );

    // 触发回调
    this.notifyModeChange(oldMode, P2PChatMode.INACTIVE);

    return { ...this.modeInfo };
  }

  // ==================== 状态查询 ====================

  /**
   * 是否处于P2P对话模式
   */
  isInP2PChatMode(): boolean {
    return this.currentMode === P2PChatMode.ACTIVE;
  }

  /**
   * 获取当前模式
   */
  getCurrentMode(): P2PChatMode {
    return this.currentMode;
  }

  /**
   * 获取完整模式信息
   */
  getModeInfo(): P2PChatModeInfo {
    // 如果是ACTIVE模式，更新持续时间
    if (this.currentMode === P2PChatMode.ACTIVE && this.modeInfo.activatedAt) {
      const activatedTime = new Date(this.modeInfo.activatedAt).getTime();
      this.modeInfo.durationSeconds = Math.floor((Date.now() - activatedTime) / 1000);
    }

    return { ...this.modeInfo };
  }

  // ==================== Gateway消息拦截 ====================

  /**
   * 检查并拦截发往Gateway的消息
   * 
   * 这是核心安全方法！在消息处理流程中调用
   * 
   * @param message 原始消息内容
   * @returns 拦截结果（包含是否被拦截、原因等）
   */
  interceptGatewayMessage(message: string): GatewayInterceptionResult {
    const timestamp = new Date().toISOString();

    // 如果不是P2P模式，直接放行
    if (!this.isInP2PChatMode()) {
      return {
        intercepted: false,
        reason: '',
        suggestedAction: 'ignore',
        timestamp,
      };
    }

    // ===== P2P模式：拦截消息！=====
    this.modeInfo.interceptedMessagesCount++;
    this.modeInfo.lastInterceptedAt = timestamp;

    const result: GatewayInterceptionResult = {
      intercepted: true,
      reason: `当前处于P2P对话模式（与 "${this.modeInfo.targetContact?.displayName}" 聊天中），已自动拦截发往Gateway的消息`,
      suggestedAction: 'notify_user',
      timestamp,
      originalMessagePreview: message.slice(0, 50) + (message.length > 50 ? '...' : ''),
    };

    console.warn(
      `[P2PChatModeManager] 🚫 [GATEWAY消息拦截]\n` +
      `   ⏰ 时间: ${timestamp}\n` +
      `   📨 消息预览: ${result.originalMessagePreview}\n` +
      `   👤 P2P对话对象: ${this.modeInfo.targetContact?.displayName}\n` +
      `   📊 累计拦截: ${this.modeInfo.interceptedMessagesCount} 条\n` +
      `   ⚠️  该消息已被阻止发送到OpenClaw Gateway！`
    );

    // 触发拦截回调
    this.notifyMessageIntercepted(result);

    return result;
  }

  /**
   * 批量检查并拦截消息（用于多条消息场景）
   */
  interceptGatewayMessages(messages: string[]): GatewayInterceptionResult[] {
    return messages.map(msg => this.interceptGatewayMessage(msg));
  }

  // ==================== 回调管理 ====================

  /**
   * 注册模式变化监听器
   */
  onModeChange(
    callback: (
      oldMode: P2PChatMode, 
      newMode: P2PChatMode, 
      info: P2PChatModeInfo
    ) => void
  ): void {
    this.onModeChangeCallbacks.push(callback);
  }

  /**
   * 移除模式变化监听器
   */
  offModeChange(
    callback: (
      oldMode: P2PChatMode, 
      newMode: P2PChatMode, 
      info: P2PChatModeInfo
    ) => void
  ): void {
    this.onModeChangeCallbacks = this.onModeChangeCallbacks.filter(cb => cb !== callback);
  }

  /**
   * 注册消息拦截监听器
   */
  onMessageIntercepted(callback: (result: GatewayInterceptionResult) => void): void {
    this.onMessageInterceptedCallbacks.push(callback);
  }

  /**
   * 移除消息拦截监听器
   */
  offMessageIntercepted(callback: (result: GatewayInterceptionResult) => void): void {
    this.onMessageInterceptedCallbacks = 
      this.onMessageInterceptedCallbacks.filter(cb => cb !== callback);
  }

  // ==================== 广播隔离模式控制（新增）====================

  /**
   * 启用广播隔离模式
   * 当P2P广播服务启动时调用此方法
   * 
   * @param serviceName 广播服务名称（如 'SocialNeedBroadcastService', 'SocialNeedReceiverService'）
   */
  enableBroadcastIsolation(serviceName: string): void {
    const wasDisabled = this.broadcastIsolationMode === BroadcastIsolationMode.DISABLED;
    
    this.activeBroadcastServices.add(serviceName);
    this.broadcastIsolationMode = BroadcastIsolationMode.ENABLED;
    
    // 更新modeInfo
    this.modeInfo.broadcastIsolationMode = BroadcastIsolationMode.ENABLED;
    this.modeInfo.activeBroadcastServices = Array.from(this.activeBroadcastServices);

    console.log(
      `[P2PChatModeManager] 🔒 **广播隔离模式已启用**\n` +
      `   📡 服务: ${serviceName}\n` +
      `   📋 活跃服务列表: [${Array.from(this.activeBroadcastServices).join(', ')}]\n` +
      `   ⚠️  已启用广播消息Gateway拦截！`
    );

    // 如果是从DISABLED变为ENABLED，通知模式变化
    if (wasDisabled) {
      this.notifyModeChange(this.currentMode, this.currentMode);
    }
  }

  /**
   * 禁用广播隔离模式
   * 当P2P广播服务停止时调用此方法
   * 
   * @param serviceName 广播服务名称
   * @param reason 禁用原因
   */
  disableBroadcastIsolation(reason: string = '服务停止'): void {
    // 如果指定了serviceName，只移除该服务
    // 如果没有指定或已经是最后一个服务，则完全禁用
    
    if (this.activeBroadcastServices.size > 0) {
      console.log(
        `[P2PChatModeManager] 📡 广播隔离模式状态更新\n` +
        `   原因: ${reason}\n` +
        `   当前活跃服务: [${Array.from(this.activeBroadcastServices).join(', ')}]`
      );
    }

    const wasEnabled = this.broadcastIsolationMode === BroadcastIsolationMode.ENABLED;

    // 更新modeInfo
    this.modeInfo.interceptedBroadcastCount = this.interceptedBroadcastCount;
    
    this.broadcastIsolationMode = BroadcastIsolationMode.DISABLED;
    this.activeBroadcastServices.clear();
    this.modeInfo.broadcastIsolationMode = BroadcastIsolationMode.DISABLED;
    this.modeInfo.activeBroadcastServices = [];

    console.log(
      `[P2PChatModeManager] 🔓 **广播隔离模式已禁用**\n` +
      `   📝 原因: ${reason}\n` +
      `   🚫 拦截广播消息数: ${this.interceptedBroadcastCount}\n` +
      `   ✅ 广播消息可正常处理！`
    );

    // 如果从ENABLED变为DISABLED，通知模式变化
    if (wasEnabled) {
      this.notifyModeChange(this.currentMode, this.currentMode);
      
      // 重置计数器
      this.interceptedBroadcastCount = 0;
      this.modeInfo.interceptedBroadcastCount = 0;
    }
  }

  /**
   * 检查是否处于广播隔离模式
   */
  isInBroadcastIsolationMode(): boolean {
    return this.broadcastIsolationMode === BroadcastIsolationMode.ENABLED;
  }

  /**
   * 获取当前广播隔离模式状态
   */
  getBroadcastIsolationMode(): BroadcastIsolationMode {
    return this.broadcastIsolationMode;
  }

  /**
   * 获取活跃的广播服务列表
   */
  getActiveBroadcastServices(): string[] {
    return Array.from(this.activeBroadcastServices);
  }

  /**
   * 检查并拦截广播消息发送到Gateway
   * 
   * 这是核心安全方法！专门用于拦截广播相关的Gateway通信
   * 
   * @param message 广播消息内容
   * @param broadcastType 广播类型
   * @returns 拦截结果
   */
  interceptBroadcastGatewayMessage(
    message: string,
    broadcastType: 'social_need' | 'product_promotion' | 'unknown' = 'unknown'
  ): GatewayInterceptionResult {
    const timestamp = new Date().toISOString();

    // 如果不是广播隔离模式，直接放行
    if (!this.isInBroadcastIsolationMode()) {
      return {
        intercepted: false,
        reason: '',
        suggestedAction: 'ignore',
        timestamp,
        isBroadcastMessage: true,
        broadcastType,
        interceptionSource: undefined,
      };
    }

    // ===== 广播隔离模式：拦截消息！=====
    this.interceptedBroadcastCount++;
    this.modeInfo.interceptedBroadcastCount = this.interceptedBroadcastCount;
    this.modeInfo.lastBroadcastInterceptedAt = timestamp;

    const result: GatewayInterceptionResult = {
      intercepted: true,
      reason: `当前处于广播隔离模式（活跃服务: [${Array.from(this.activeBroadcastServices).join(', ')}]，已自动拦截广播消息发送到Gateway`,
      suggestedAction: 'notify_user',
      timestamp,
      originalMessagePreview: message.slice(0, 50) + (message.length > 50 ? '...' : ''),
      isBroadcastMessage: true,
      broadcastType,
      interceptionSource: 'broadcast_isolation',
    };

    console.warn(
      `[P2PChatModeManager] 🚫 [广播消息Gateway拦截]\n` +
      `   ⏰ 时间: ${timestamp}\n` +
      `   📡 类型: ${broadcastType}\n` +
      `   📨 消息预览: ${result.originalMessagePreview}\n` +
      `   📋 活跃服务: [${Array.from(this.activeBroadcastServices).join(', ')}]\n` +
      `   📊 累计拦截广播: ${this.interceptedBroadcastCount} 条\n` +
      `   ⚠️  该广播消息已被阻止发送到OpenClaw Gateway！`
    );

    // 触发拦截回调
    this.notifyMessageIntercepted(result);

    return result;
  }

  // ==================== 内部方法 ====================

  /**
   * 通知模式变化
   */
  private notifyModeChange(
    oldMode: P2PChatMode, 
    newMode: P2PChatMode
  ): void {
    for (const callback of this.onModeChangeCallbacks) {
      try {
        callback(oldMode, newMode, { ...this.modeInfo });
      } catch (error) {
        console.error(`[P2PChatModeManager] ❌ 模式变化回调执行失败: ${error}`);
      }
    }
  }

  /**
   * 通知消息被拦截
   */
  private notifyMessageIntercepted(result: GatewayInterceptionResult): void {
    for (const callback of this.onMessageInterceptedCallbacks) {
      try {
        callback(result);
      } catch (error) {
        console.error(`[P2PChatModeManager] ❌ 消息拦截回调执行失败: ${error}`);
      }
    }
  }

  /**
   * 格式化持续时间
   */
  private formatDuration(seconds: number): string {
    if (seconds < 60) {
      return `${seconds}秒`;
    } else if (seconds < 3600) {
      const minutes = Math.floor(seconds / 60);
      const secs = seconds % 60;
      return `${minutes}分${secs}秒`;
    } else {
      const hours = Math.floor(seconds / 3600);
      const minutes = Math.floor((seconds % 3600) / 60);
      return `${hours}小时${minutes}分钟`;
    }
  }

  // ==================== 统计与调试 ====================

  /**
   * 获取统计信息
   */
  getStats() {
    return {
      currentMode: this.currentMode,
      isInP2PMode: this.isInP2PChatMode(),
      modeInfo: this.getModeInfo(),
      // 新增：广播隔离相关统计
      broadcastIsolation: {
        mode: this.broadcastIsolationMode,
        isInIsolationMode: this.isInBroadcastIsolationMode(),
        activeServices: this.getActiveBroadcastServices(),
        interceptedBroadcastCount: this.interceptedBroadcastCount,
      },
      listenersCount: {
        modeChange: this.onModeChangeCallbacks.length,
        messageIntercepted: this.onMessageInterceptedCallbacks.length,
      },
      initialized: this.initialized,
    };
  }

  /**
   * 重置所有计数器和状态（仅用于测试或紧急情况）
   */
  reset(): void {
    this.deactivateMode('手动重置');
    console.log('[P2PChatModeManager] ♻️ 已重置所有状态');
  }
}
