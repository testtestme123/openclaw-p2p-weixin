/**
 * WebRTC P2P 通信客户端
 * ====================
 *
 * 管理对等节点连接、消息收发、广播功能
 * 参照 Python: webrtc_communication.py 的 WebRTCCommunicationManager 实现
 *
 * 注意：在 Node.js 环境中，完整WebRTC支持需要额外库（wrtc/node-webrtc）
 * 当前实现优先支持信令服务器广播功能，WebRTC直连作为可选扩展
 */
import { SignalingClient } from './signaling-client.js';
import { TURNCredentialManager } from './turn-credential-manager.js';
import type { PeerInfo, MessageHandler, BroadcastCallback, SignalingBroadcastMessage, WebRTCStats, ICEServerConfig } from './types.js';
/**
 * WebRTC P2P 客户端类
 */
export declare class WebRTCClient {
    private signalingClient;
    /** TURN 凭证管理器（用于动态获取ICE配置） */
    private turnCredentialManager;
    /** 对等节点存储 */
    private peerStore;
    /** 消息处理器注册表 */
    private messageHandlers;
    /** 广播回调列表 */
    private broadcastCallbacks;
    /** 初始化状态 */
    private initialized;
    /** 统计信息 */
    private stats;
    constructor(signalingClient: SignalingClient);
    /**
     * 初始化WebRTC客户端
     * 注册信令事件处理器，准备接收消息，初始化TURN凭证
     */
    initialize(): Promise<boolean>;
    /**
     * 关闭客户端
     */
    shutdown(): Promise<void>;
    /**
     * 获取 ICE 服务器配置（包含动态 TURN 凭证）
     * 参照 Python: build_ice_servers()
     *
     * @returns ICEServerConfig 列表
     */
    getIceServers(): Promise<ICEServerConfig[]>;
    /**
     * 获取 TURN 凭证管理器实例
     * 用于外部访问和状态查询
     */
    getTurnCredentialManager(): TURNCredentialManager;
    /**
     * 强制刷新 TURN 凭证
     */
    refreshTurnCredentials(): Promise<TURNCredentials | null>;
    /**
     * 连接到指定对等节点（预留接口）
     * @param targetUserId 目标用户ID
     * @param targetPeerId 目标Peer ID（可选）
     * @param timeout 超时时间（秒）
     * @returns peerId 或空字符串
     */
    connectToPeer(targetUserId?: string, targetPeerId?: string, timeout?: number): Promise<string>;
    /**
     * 断开与指定节点的连接
     */
    disconnectFromPeer(peerId: string): Promise<boolean>;
    /**
     * 发送消息到指定节点（通过信令服务器转发）
     */
    sendMessage(peerId: string, message: string): Promise<boolean>;
    /**
     * 通过信令服务器广播消息
     * @param msgType 消息类型（如 'social_need'）
     * @param payload 消息载荷
     * @returns 是否发送成功
     */
    broadcastViaSignaling(msgType: string, payload: unknown): boolean;
    /**
     * 注册消息处理器
     */
    registerMessageHandler(messageType: string, handler: MessageHandler): void;
    /**
     * 设置消息处理器（向后兼容别名）
     */
    setMessageHandler(messageType: string, handler: MessageHandler): void;
    /**
     * 注册广播消息回调
     */
    registerBroadcastCallback(callback: BroadcastCallback): void;
    /**
     * 注销广播回调
     */
    unregisterBroadcastCallback(callback: BroadcastCallback): void;
    /**
     * 获取指定节点信息
     */
    getPeerInfo(peerId: string): PeerInfo | undefined;
    /**
     * 获取所有已连接的节点
     */
    getConnectedPeers(): PeerInfo[];
    /**
     * 获取所有节点信息
     */
    getAllPeers(): PeerInfo[];
    /**
     * 获取统计信息
     */
    getStats(): WebRTCStats;
    /**
     * 是否已初始化
     */
    isInitialized(): boolean;
    /**
     * 标准化社交需求消息格式
     * 将各种格式的输入转换为统一的 SignalingBroadcastMessage 格式
     *
     * @param peerId 发送者peerId
     * @param message 原始消息（字符串或对象）
     * @returns 标准化后的消息，解析失败返回null
     */
    static normalizeSocialNeedMessage(peerId: string, message: unknown): SignalingBroadcastMessage | null;
    /**
     * 注册信令服务器事件处理器
     */
    private registerSignalingHandlers;
    /**
     * 处理收到的Offer（预留接口）
     */
    private handleOffer;
    /**
     * 处理收到的Answer（预留接口）
     */
    private handleAnswer;
    /**
     * 处理ICE候选者（预留接口）
     */
    private handleCandidate;
    /**
     * 处理广播消息
     */
    private handleBroadcast;
}
//# sourceMappingURL=webrtc-client.d.ts.map