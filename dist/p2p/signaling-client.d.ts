/**
 * Socket.IO 信令服务器客户端
 * ==========================
 *
 * 管理与信令服务器的连接、认证、房间管理、心跳保活
 * 参照 Python: webrtc_communication.py 的 socketio.AsyncClient 实现
 */
import type { P2PClientConfig, SignalingEventType, ConnectionState } from './types.js';
/**
 * Socket.IO 信令客户端类
 */
export declare class SignalingClient {
    private socket;
    private config;
    private connectionState;
    private eventHandlers;
    /** 重连状态管理 */
    private reconnectAttempts;
    private currentReconnectDelay;
    private reconnectTimer;
    private heartbeatTimer;
    private shouldStopReconnecting;
    /** 是否已加入房间 */
    private joinedRoom;
    /** 是否已通过认证 */
    private authenticated;
    constructor(config?: Partial<P2PClientConfig>);
    /**
     * 连接到信令服务器
     * @returns 是否连接成功
     */
    connect(): Promise<boolean>;
    /**
     * 断开连接
     */
    disconnect(): Promise<void>;
    /**
     * 加入房间
     */
    joinRoom(roomId: string, userId: string): Promise<void>;
    /**
     * 认证
     */
    authenticate(userId: string): Promise<void>;
    /**
     * 发送事件到服务器
     */
    emit(event: string, data: unknown): void;
    /**
     * 注册事件监听器
     */
    on(event: SignalingEventType | string, handler: Function): void;
    /**
     * 移除事件监听器
     */
    off(event: SignalingEventType | string, handler?: Function): void;
    /**
     * 获取连接状态
     */
    getConnectionState(): ConnectionState;
    /**
     * 是否已连接
     */
    isConnected(): boolean;
    /**
     * 是否已认证
     */
    isAuthenticated(): boolean;
    /**
     * 设置Socket.IO事件处理器
     */
    private setupSocketEventHandlers;
    /**
     * 触发注册的事件处理器
     */
    private invokeHandlers;
    /**
     * 启动心跳循环
     */
    private startHeartbeat;
    /**
     * 启动自动重连循环
     */
    private startReconnectLoop;
}
//# sourceMappingURL=signaling-client.d.ts.map