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
export declare enum P2PChatMode {
    /** 非P2P模式（默认）- 正常与Gateway通信 */
    INACTIVE = "inactive",
    /** P2P对话模式活跃 - 禁止向Gateway发送消息 */
    ACTIVE = "active"
}
/**
 * 广播隔离模式状态枚举（新增）
 */
export declare enum BroadcastIsolationMode {
    /** 广播隔离未启用（默认）- 广播相关消息可以正常处理 */
    DISABLED = "disabled",
    /** 广播隔离已启用 - 禁止广播消息发送到Gateway */
    ENABLED = "enabled"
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
export declare class P2PChatModeManager {
    private static instance;
    private currentMode;
    private modeInfo;
    /** 模式变化回调列表 */
    private onModeChangeCallbacks;
    /** 消息拦截回调列表 */
    private onMessageInterceptedCallbacks;
    /** 是否已初始化 */
    private initialized;
    /** 广播隔离模式状态 */
    private broadcastIsolationMode;
    /** 启用广播隔离的服务列表 */
    private activeBroadcastServices;
    /** 被拦截的广播消息数 */
    private interceptedBroadcastCount;
    /**
     * 获取单例实例
     */
    static getInstance(): P2PChatModeManager;
    /**
     * 重置单例（用于测试）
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
     * 关闭管理器
     */
    shutdown(): void;
    /**
     * 激活P2P对话模式（进入P2P聊天）
     *
     * @param targetContact 目标联系人
     * @param sessionId 可选的会话ID
     */
    activateMode(targetContact: SocialContact, sessionId?: string): Promise<P2PChatModeInfo>;
    /**
     * 停用P2P对话模式（退出P2P聊天）
     *
     * @param reason 退出原因
     */
    deactivateMode(reason?: string): Promise<P2PChatModeInfo>;
    /**
     * 是否处于P2P对话模式
     */
    isInP2PChatMode(): boolean;
    /**
     * 获取当前模式
     */
    getCurrentMode(): P2PChatMode;
    /**
     * 获取完整模式信息
     */
    getModeInfo(): P2PChatModeInfo;
    /**
     * 检查并拦截发往Gateway的消息
     *
     * 这是核心安全方法！在消息处理流程中调用
     *
     * @param message 原始消息内容
     * @returns 拦截结果（包含是否被拦截、原因等）
     */
    interceptGatewayMessage(message: string): GatewayInterceptionResult;
    /**
     * 批量检查并拦截消息（用于多条消息场景）
     */
    interceptGatewayMessages(messages: string[]): GatewayInterceptionResult[];
    /**
     * 注册模式变化监听器
     */
    onModeChange(callback: (oldMode: P2PChatMode, newMode: P2PChatMode, info: P2PChatModeInfo) => void): void;
    /**
     * 移除模式变化监听器
     */
    offModeChange(callback: (oldMode: P2PChatMode, newMode: P2PChatMode, info: P2PChatModeInfo) => void): void;
    /**
     * 注册消息拦截监听器
     */
    onMessageIntercepted(callback: (result: GatewayInterceptionResult) => void): void;
    /**
     * 移除消息拦截监听器
     */
    offMessageIntercepted(callback: (result: GatewayInterceptionResult) => void): void;
    /**
     * 启用广播隔离模式
     * 当P2P广播服务启动时调用此方法
     *
     * @param serviceName 广播服务名称（如 'SocialNeedBroadcastService', 'SocialNeedReceiverService'）
     */
    enableBroadcastIsolation(serviceName: string): void;
    /**
     * 禁用广播隔离模式
     * 当P2P广播服务停止时调用此方法
     *
     * @param serviceName 广播服务名称
     * @param reason 禁用原因
     */
    disableBroadcastIsolation(reason?: string): void;
    /**
     * 检查是否处于广播隔离模式
     */
    isInBroadcastIsolationMode(): boolean;
    /**
     * 获取当前广播隔离模式状态
     */
    getBroadcastIsolationMode(): BroadcastIsolationMode;
    /**
     * 获取活跃的广播服务列表
     */
    getActiveBroadcastServices(): string[];
    /**
     * 检查并拦截广播消息发送到Gateway
     *
     * 这是核心安全方法！专门用于拦截广播相关的Gateway通信
     *
     * @param message 广播消息内容
     * @param broadcastType 广播类型
     * @returns 拦截结果
     */
    interceptBroadcastGatewayMessage(message: string, broadcastType?: 'social_need' | 'product_promotion' | 'unknown'): GatewayInterceptionResult;
    /**
     * 通知模式变化
     */
    private notifyModeChange;
    /**
     * 通知消息被拦截
     */
    private notifyMessageIntercepted;
    /**
     * 格式化持续时间
     */
    private formatDuration;
    /**
     * 获取统计信息
     */
    getStats(): {
        currentMode: P2PChatMode;
        isInP2PMode: boolean;
        modeInfo: P2PChatModeInfo;
        broadcastIsolation: {
            mode: BroadcastIsolationMode;
            isInIsolationMode: boolean;
            activeServices: string[];
            interceptedBroadcastCount: number;
        };
        listenersCount: {
            modeChange: number;
            messageIntercepted: number;
        };
        initialized: boolean;
    };
    /**
     * 重置所有计数器和状态（仅用于测试或紧急情况）
     */
    reset(): void;
}
//# sourceMappingURL=p2p-chat-mode-manager.d.ts.map