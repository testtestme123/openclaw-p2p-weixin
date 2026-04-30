/**
 * 社交需求广播服务
 * ================
 *
 * 定期（每30分钟）通过信令服务器发布社交需求广播
 * 参照 Python: social_need_broadcast_service_v2.py 的 P2PSocialNeedBroadcastService 实现
 */
import { WebRTCClient } from './webrtc-client.js';
import type { SocialNeed, BroadcastServiceConfig, BroadcastStats } from './types.js';
/**
 * 社交需求广播服务类
 */
export declare class SocialNeedBroadcastService {
    private webrtcClient;
    private config;
    /** 运行状态 */
    private isRunning;
    /** 定时器引用 */
    private broadcastTimer;
    /** 统计信息 */
    private stats;
    /** 广播安全管理器 */
    private securityManager;
    constructor(webrtcClient: WebRTCClient, config?: Partial<BroadcastServiceConfig>);
    /**
     * 初始化广播服务
     */
    initialize(): Promise<boolean>;
    /**
     * 启动定期广播任务
     */
    start(): void;
    /**
     * 停止广播任务
     */
    stop(): void;
    /**
     * 手动触发一次广播（公开API）
     */
    broadcastSingleNeed(socialNeed: SocialNeed): Promise<boolean>;
    /**
     * 获取统计信息
     */
    getStats(): BroadcastStats;
    /**
     * 关闭服务
     */
    shutdown(): Promise<void>;
    /**
     * 是否正在运行
     */
    getIsRunning(): boolean;
    /**
     * 执行一次完整的广播循环
     */
    private performBroadcastCycle;
    /**
     * 获取待广播的社交需求列表
     * 通过配置的 needsProvider 回调获取数据
     */
    private getPendingNeeds;
    /**
     * 通过信令服务器广播单个社交需求（核心方法）
     *
     * @param userId 用户ID（可选）
     * @param socialNeed 社交需求数据
     * @returns 是否成功
     */
    private broadcastNeedP2p;
    /**
     * 构建V2格式广播载荷
     *
     * @param socialNeed 社交需求数据
     * @returns V2格式载荷对象
     */
    private buildBroadcastPayload;
}
//# sourceMappingURL=broadcast.d.ts.map