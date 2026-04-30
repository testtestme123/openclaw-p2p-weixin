/**
 * P2P会话管理器（单例模式）
 * ====================
 * 
 * 管理所有活跃的P2P通信会话
 * 功能：
 * - 单例模式，全局唯一实例
 * - 会话生命周期管理（创建/获取/关闭）
 * - 消息接收与分发
 * - 并发会话限制
 * - 全局统计信息
 */

import type {
  SocialContact,
  P2PSessionConfig,
  MessageCallback,
} from './types.js';
import { DEFAULT_P2P_SESSION_CONFIG } from './types.js';
import { WebRTCClient } from './webrtc-client.js';
import { SocialContactManager } from './contact-manager.js';
import { P2PSession } from './p2p-session.js';
import { logger } from '../util/logger.js';

/**
 * 会话管理器配置
 */
export interface P2PSessionManagerConfig {
  /** 最大并发会话数 */
  maxConcurrentSessions: number;
  /** 默认会话配置 */
  defaultSessionConfig: Partial<P2PSessionConfig>;
}

/** 默认配置 */
const DEFAULT_SESSION_MANAGER_CONFIG: P2PSessionManagerConfig = {
  maxConcurrentSessions: 3,
  defaultSessionConfig: {},
};

/**
 * P2P会话管理器类（单例）
 */
export class P2PSessionManager {
  private static instance: P2PSessionManager | null = null;
  
  private config: P2PSessionManagerConfig;
  private webrtcClient: WebRTCClient;
  private contactManager: SocialContactManager;
  
  /** 活跃会话映射 (sessionId -> P2PSession) */
  private sessions: Map<string, P2PSession> = new Map();
  
  /** 联系人ID到会话ID的索引 (contactId -> sessionId) */
  private contactSessionIndex: Map<string, string> = new Map();
  
  /** 全局消息回调 */
  private globalMessageCallback: MessageCallback | null = null;
  
  /** 是否已初始化 */
  private initialized = false;

  /**
   * 获取单例实例
   */
  static getInstance(
    webrtcClient?: WebRTCClient,
    contactManager?: SocialContactManager,
    config?: Partial<P2PSessionManagerConfig>
  ): P2PSessionManager {
    if (!P2PSessionManager.instance) {
      if (!webrtcClient || !contactManager) {
        throw new Error('首次调用 getInstance 必须提供 webrtcClient 和 contactManager');
      }
      P2PSessionManager.instance = new P2PSessionManager(
        webrtcClient,
        contactManager,
        config
      );
    }
    return P2PSessionManager.instance;
  }

  /**
   * 重置单例（用于测试或重新初始化）
   */
  static resetInstance(): void {
    if (P2PSessionManager.instance) {
      P2PSessionManager.instance.shutdown();
      P2PSessionManager.instance = null;
    }
  }

  /**
   * 私有构造函数
   */
  private constructor(
    webrtcClient: WebRTCClient,
    contactManager: SocialContactManager,
    config?: Partial<P2PSessionManagerConfig>
  ) {
    this.webrtcClient = webrtcClient;
    this.contactManager = contactManager;
    
    this.config = {
      ...DEFAULT_SESSION_MANAGER_CONFIG,
      ...config,
    };
  }

  // ==================== 初始化与关闭 ====================

  /**
   * 初始化管理器
   */
  async initialize(): Promise<boolean> {
    try {
      console.log('[P2PSessionManager] 正在初始化...');
      
      // 验证依赖
      if (!this.webrtcClient.isInitialized()) {
        console.warn('[P2PSessionManager] ⚠️ WebRTC客户端未初始化，部分功能可能不可用');
      }
      
      this.initialized = true;
      console.log('[P2PSessionManager] ✅ 初始化成功');
      return true;
    } catch (error) {
      console.error(`[P2PSessionManager] ❌ 初始化失败: ${error}`);
      return false;
    }
  }

  /**
   * 关闭管理器（清理所有会话）
   */
  async shutdown(): Promise<void> {
    console.log('[P2PSessionManager] 正在关闭...');
    
    // 关闭所有活跃会话
    for (const [sessionId, session] of this.sessions.entries()) {
      try {
        await session.disconnect();
        console.log(`[P2PSessionManager] ✅ 已关闭会话: ${sessionId.slice(0, 8)}...`);
      } catch (error) {
        console.error(`[P2PSessionManager] 关闭会话出错 (${sessionId}): ${error}`);
      }
    }
    
    this.sessions.clear();
    this.contactSessionIndex.clear();
    this.globalMessageCallback = null;
    this.initialized = false;
    
    console.log('[P2PSessionManager] ✅ 已关闭');
  }

  // ==================== 会话CRUD ====================

  /**
   * 创建新会话
   * 
   * @param contactId 目标联系人ID
   * @param sessionConfig 可选的会话配置
   * @returns 新创建的会话
   */
  async createSession(
    contactId: string,
    sessionConfig?: Partial<P2PSessionConfig>
  ): Promise<P2PSession> {
    if (!this.initialized) {
      throw new Error('SessionManager 未初始化');
    }

    // 检查是否已有该联系人的会话
    const existingSessionId = this.contactSessionIndex.get(contactId);
    if (existingSessionId && this.sessions.has(existingSessionId)) {
      const existing = this.sessions.get(existingSessionId)!;
      if (existing.isConnected()) {
        console.warn(`[P2PSessionManager] ℹ️ 联系人 ${contactId} 已有活跃会话`);
        return existing;
      }
    }

    // 检查并发限制
    if (this.sessions.size >= this.config.maxConcurrentSessions) {
      // 尝试关闭最旧的未使用会话
      await this.closeOldestInactiveSession();
      
      if (this.sessions.size >= this.config.maxConcurrentSessions) {
        throw new Error(
          `已达到最大并发会话数限制 (${this.config.maxConcurrentSessions})`
        );
      }
    }

    // 获取联系人信息
    const contact = this.contactManager.getContact(contactId);
    if (!contact) {
      throw new Error(`联系人不存在: ${contactId}`);
    }

    // 创建新会话
    const config = {
      ...this.config.defaultSessionConfig,
      ...sessionConfig,
    };

    const session = new P2PSession(contact, this.webrtcClient, config);

    // 设置消息回调（转发到全局回调）
    session.onMessage(async (from, message, messageType) => {
      if (this.globalMessageCallback) {
        await this.globalMessageCallback(from, message, messageType);
      }
    });

    // 设置状态变化回调（更新联系人连接状态）
    session.onStateChange((oldState, newState) => {
      this.contactManager.updateP2PConnectionStatus(contactId, newState);
      console.log(
        `[P2PSessionManager] 会话状态更新: ${contactId} → ${newState}`
      );
    });

    // 注册到映射表
    this.sessions.set(session.getSessionId(), session);
    this.contactSessionIndex.set(contactId, session.getSessionId());

    console.log(
      `[P2PSessionManager] ✅ 新会话已创建: ${session.getSessionId().slice(0, 8)}... ` +
      `(目标: ${contact.profile.displayName}, 总计: ${this.sessions.size})`
    );

    return session;
  }

  /**
   * 获取会话（通过 sessionId 或 contactId）
   */
  getSession(id: string): P2PSession | undefined {
    // 先尝试按 sessionId 查找
    let session = this.sessions.get(id);
    
    if (!session) {
      // 再尝试按 contactId 查找
      const sessionId = this.contactSessionIndex.get(id);
      if (sessionId) {
        session = this.sessions.get(sessionId);
      }
    }
    
    return session;
  }

  /**
   * 获取当前活跃会话（如果有）
   */
  getCurrentSession(): P2PSession | undefined {
    // 返回最近使用的已连接会话
    const connectedSessions = Array.from(this.sessions.values())
      .filter(s => s.isConnected());
    
    if (connectedSessions.length === 0) return undefined;
    
    // 返回最后活动的一个
    return connectedSessions.reduce((latest, current) => {
      const latestTime = new Date(latest.getStats().lastActivityAt).getTime();
      const currentTime = new Date(current.getStats().lastActivityAt).getTime();
      return currentTime > latestTime ? current : latest;
    });
  }

  /**
   * 关闭指定会话
   */
  async closeSession(sessionIdOrContactId: string): Promise<boolean> {
    const session = this.getSession(sessionIdOrContactId);
    
    if (!session) {
      console.warn(`[P2PSessionManager] ⚠️ 会话不存在: ${sessionIdOrContactId}`);
      return false;
    }

    const sessionId = session.getSessionId();
    const contactId = session.getTargetContact().contactId;

    try {
      await session.disconnect();
      
      // 从映射表中移除
      this.sessions.delete(sessionId);
      this.contactSessionIndex.delete(contactId);

      console.log(`[P2PSessionManager] ✅ 已关闭会话: ${sessionId.slice(0, 8)}...`);
      return true;
    } catch (error) {
      console.error(`[P2PSessionManager] ❌ 关闭会话失败: ${error}`);
      return false;
    }
  }

  /**
   * 关闭所有会话
   */
  async closeAllSessions(): Promise<void> {
    const sessionIds = Array.from(this.sessions.keys());
    
    for (const id of sessionIds) {
      await this.closeSession(id);
    }
    
    console.log(`[P2PSessionManager] ✅ 已关闭全部 ${sessionIds.length} 个会话`);
  }

  // ==================== 消息处理 ====================

  /**
   * 设置全局消息接收回调
   * 
   * 所有会话收到的消息都会通过此回调转发
   */
  onGlobalMessage(callback: MessageCallback): void {
    this.globalMessageCallback = callback;
  }

  /**
   * 向当前活跃会话发送消息
   */
  async sendMessageToCurrent(text: string): Promise<boolean> {
    const session = this.getCurrentSession();
    
    if (!session || !session.isConnected()) {
      throw new Error('没有可用的活跃P2P会话');
    }

    return session.sendMessage(text);
  }

  /**
   * 向指定会话发送消息
   */
  async sendMessageTo(
    contactId: string, 
    text: string
  ): Promise<boolean> {
    const session = this.getSession(contactId);
    
    if (!session) {
      throw new Error(`未找到联系人 ${contactId} 的会话`);
    }

    if (!session.isConnected()) {
      throw new Error(`与联系人 ${contactId} 的会话未连接`);
    }

    return session.sendMessage(text);
  }

  // ==================== 查询方法 ====================

  /**
   * 获取所有活跃会话
   */
  getAllSessions(): P2PSession[] {
    return Array.from(this.sessions.values());
  }

  /**
   * 获取所有已连接的会话
   */
  getConnectedSessions(): P2PSession[] {
    return this.getAllSessions().filter(s => s.isConnected());
  }

  /**
   * 获取会话数量
   */
  getSessionCount(): { total: number; connected: number } {
    const all = this.getAllSessions();
    return {
      total: all.length,
      connected: all.filter(s => s.isConnected()).length,
    };
  }

  /**
   * 统计信息
   */
  getStats() {
    const sessions = this.getAllSessions();
    
    return {
      totalSessions: sessions.length,
      connectedSessions: sessions.filter(s => s.isConnected()).length,
      maxConcurrentSessions: this.config.maxConcurrentSessions,
      sessions: sessions.map(s => ({
        sessionId: s.getSessionId(),
        targetContact: s.getTargetContact().profile.displayName,
        status: s.getConnectionStatus(),
        duration: s.getStats().durationSeconds,
        messagesSent: s.getStats().messagesSent,
        messagesReceived: s.getStats().messagesReceived,
      })),
    };
  }

  // ==================== 内部方法 ====================

  /**
   * 关闭最旧的未使用会话（用于空间清理）
   */
  private async closeOldestInactiveSession(): Promise<void> {
    const inactiveSessions = this.getAllSessions()
      .filter(s => !s.isConnected())
      .sort((a, b) => {
        const timeA = new Date(a.getStats().lastActivityAt).getTime();
        const timeB = new Date(b.getStats().lastActivityAt).getTime();
        return timeA - timeB; // 最旧的在前
      });

    if (inactiveSessions.length > 0) {
      const oldest = inactiveSessions[0];
      console.log(
        `[P2PSessionManager] 🧹 清理最旧的非活跃会话: ${oldest.getSessionId().slice(0, 8)}...`
      );
      await this.closeSession(oldest.getSessionId());
    }
  }
}
