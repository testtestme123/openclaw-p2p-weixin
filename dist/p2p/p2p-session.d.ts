/**
 * P2P会话管理器
 * ============
 *
 * 管理与特定社交联系人的点对点通信会话
 * 功能：
 * - 建立P2P连接（通过信令服务器交换SDP/ICE候选）
 * - 消息收发（DataChannel或信令中转模式）
 * - 连接状态监控
 * - 会话超时自动清理
 * - 消息历史记录
 */
import type { SocialContact, P2PSessionConfig, P2PSessionMessage, P2PSessionStats, ConnectionState } from './types.js';
import { WebRTCClient } from './webrtc-client.js';
/**
 * 消息回调函数类型
 */
export type MessageCallback = (from: string, message: string, messageType?: 'text' | 'file' | 'image') => Promise<void> | void;
/**
 * 状态变化回调类型
 */
export type StateChangeCallback = (oldState: ConnectionState, newState: ConnectionState) => void;
/**
 * P2P会话类
 */
export declare class P2PSession {
    private config;
    private targetContact;
    private webrtcClient;
    /** 会话唯一ID */
    readonly sessionId: string;
    /** 连接状态 */
    private connectionState;
    /** 是否活跃 */
    private isActive;
    /** 消息历史记录 */
    private messageHistory;
    /** 创建时间 */
    private readonly createdAt;
    /** 最后活动时间 */
    private lastActivityAt;
    /** 超时定时器 */
    private timeoutTimer;
    /** 心跳定时器 */
    private heartbeatTimer;
    /** 回调函数 */
    private onMessageCallback;
    private onStateChangeCallback;
    /** 统计信息 */
    private stats;
    constructor(targetContact: SocialContact, webrtcClient: WebRTCClient, config?: Partial<P2PSessionConfig>);
    /**
     * 建立P2P连接
     *
     * 流程：
     * 1. 更新联系人状态为 'connecting'
     * 2. 通过信令服务器发送 offer (SDP)
     * 3. 等待对方 answer (SDP)
     * 4. 交换 ICE candidates
     * 5. 建立 DataChannel（如果支持）
     * 6. 更新状态为 'connected'
     */
    connect(): Promise<boolean>;
    /**
     * 断开连接
     */
    disconnect(): Promise<void>;
    /**
     * 发送消息到对方
     *
     * @param text 消息文本内容
     * @param messageType 消息类型 (默认 'text')
     * @returns 是否发送成功
     */
    sendMessage(text: string, messageType?: 'text' | 'file' | 'image'): Promise<boolean>;
    /**
     * 接收消息（由外部调用，如从信令服务器收到消息时）
     *
     * @param from 发送方ID
     * @param message 消息内容
     * @param messageType 消息类型
     */
    receiveMessage(from: string, message: string, messageType?: 'text' | 'file' | 'image'): Promise<void>;
    /**
     * 获取未读消息数量
     */
    getUnreadCount(): number;
    /**
     * 标记所有消息为已读
     */
    markAllAsRead(): void;
    /**
     * 获取消息历史（分页）
     */
    getMessageHistory(limit?: number, offset?: number): P2PSessionMessage[];
    /**
     * 设置消息接收回调
     */
    onMessage(callback: MessageCallback): void;
    /**
     * 设置状态变化回调
     */
    onStateChange(callback: StateChangeCallback): void;
    /**
     * 获取当前连接状态
     */
    getConnectionStatus(): ConnectionState;
    /**
     * 是否已连接
     */
    isConnected(): boolean;
    /**
     * 获取统计信息
     */
    getStats(): P2PSessionStats;
    /**
     * 获取目标联系人信息
     */
    getTargetContact(): SocialContact;
    /**
     * 获取会话ID
     */
    getSessionId(): string;
    /**
     * 更新连接状态
     */
    private updateConnectionState;
    /**
     * 添加消息到历史记录
     */
    private addMessageToHistory;
    /**
     * 更新最后活动时间
     */
    private touchActivity;
    /**
     * 启动超时监控
     */
    private startTimeoutMonitor;
    /**
     * 停止超时监控
     */
    private stopTimeoutMonitor;
    /**
     * 启动心跳
     */
    private startHeartbeat;
    /**
     * 停止心跳
     */
    private stopHeartbeat;
    /**
     * 发送心跳包（保持连接活跃）
     */
    private touchHeartbeat;
    /**
     * 格式化会话摘要（用于微信展示）
     */
    formatSessionSummary(): string;
    /**
     * 格式化最近的消息记录
     */
    formatRecentMessages(limit?: number): string;
    /**
     * 获取格式化的持续时间
     */
    private getFormattedDuration;
    /**
     * 获取连接状态emoji
     */
    private getConnectionStatusEmoji;
}
//# sourceMappingURL=p2p-session.d.ts.map