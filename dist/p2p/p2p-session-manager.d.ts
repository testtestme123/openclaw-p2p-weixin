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
import type { P2PSessionConfig, MessageCallback } from './types.js';
import { WebRTCClient } from './webrtc-client.js';
import { SocialContactManager } from './contact-manager.js';
import { P2PSession } from './p2p-session.js';
/**
 * 会话管理器配置
 */
export interface P2PSessionManagerConfig {
    /** 最大并发会话数 */
    maxConcurrentSessions: number;
    /** 默认会话配置 */
    defaultSessionConfig: Partial<P2PSessionConfig>;
}
/**
 * P2P会话管理器类（单例）
 */
export declare class P2PSessionManager {
    private static instance;
    private config;
    private webrtcClient;
    private contactManager;
    /** 活跃会话映射 (sessionId -> P2PSession) */
    private sessions;
    /** 联系人ID到会话ID的索引 (contactId -> sessionId) */
    private contactSessionIndex;
    /** 全局消息回调 */
    private globalMessageCallback;
    /** 是否已初始化 */
    private initialized;
    /**
     * 获取单例实例
     */
    static getInstance(webrtcClient?: WebRTCClient, contactManager?: SocialContactManager, config?: Partial<P2PSessionManagerConfig>): P2PSessionManager;
    /**
     * 重置单例（用于测试或重新初始化）
     */
    static resetInstance(): void;
    /**
     * 私有构造函数
     */
    private constructor();
    /**
     * 初始化管理器
     */
    initialize(): Promise<boolean>;
    /**
     * 关闭管理器（清理所有会话）
     */
    shutdown(): Promise<void>;
    /**
     * 创建新会话
     *
     * @param contactId 目标联系人ID
     * @param sessionConfig 可选的会话配置
     * @returns 新创建的会话
     */
    createSession(contactId: string, sessionConfig?: Partial<P2PSessionConfig>): Promise<P2PSession>;
    /**
     * 获取会话（通过 sessionId 或 contactId）
     */
    getSession(id: string): P2PSession | undefined;
    /**
     * 获取当前活跃会话（如果有）
     */
    getCurrentSession(): P2PSession | undefined;
    /**
     * 关闭指定会话
     */
    closeSession(sessionIdOrContactId: string): Promise<boolean>;
    /**
     * 关闭所有会话
     */
    closeAllSessions(): Promise<void>;
    /**
     * 设置全局消息接收回调
     *
     * 所有会话收到的消息都会通过此回调转发
     */
    onGlobalMessage(callback: MessageCallback): void;
    /**
     * 向当前活跃会话发送消息
     */
    sendMessageToCurrent(text: string): Promise<boolean>;
    /**
     * 向指定会话发送消息
     */
    sendMessageTo(contactId: string, text: string): Promise<boolean>;
    /**
     * 获取所有活跃会话
     */
    getAllSessions(): P2PSession[];
    /**
     * 获取所有已连接的会话
     */
    getConnectedSessions(): P2PSession[];
    /**
     * 获取会话数量
     */
    getSessionCount(): {
        total: number;
        connected: number;
    };
    /**
     * 统计信息
     */
    getStats(): {
        totalSessions: number;
        connectedSessions: number;
        maxConcurrentSessions: number;
        sessions: {
            sessionId: string;
            targetContact: string;
            status: import("./types.js").ConnectionState;
            duration: number;
            messagesSent: number;
            messagesReceived: number;
        }[];
    };
    /**
     * 关闭最旧的未使用会话（用于空间清理）
     */
    private closeOldestInactiveSession;
}
//# sourceMappingURL=p2p-session-manager.d.ts.map