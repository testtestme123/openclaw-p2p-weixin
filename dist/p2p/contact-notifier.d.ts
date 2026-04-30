/**
 * 社交联系人推送通知服务
 * ====================
 *
 * 定时检查新联系人，格式化后通过微信发送给用户
 * 功能：
 * - 定时轮询（可配置间隔）
 * - 智能过滤（只推送新联系人、时间窗口控制）
 * - 友好的消息格式化（Markdown支持）
 * - 推送频率限制
 */
import type { ContactNotifierConfig, SocialContact, SocialContactManager } from './types.js';
/**
 * 微信发送接口类型定义
 */
export interface WeChatSenderInterface {
    /** 发送文本消息到指定用户 */
    sendText: (to: string, text: string) => Promise<void>;
    /** 当前账户ID */
    accountId: string;
    /** 获取当前活跃用户ID（用于推送目标） */
    getCurrentUserId: () => string | null;
}
/**
 * 社交联系人推送通知服务类
 */
export declare class ContactNotifier {
    private config;
    private contactManager;
    private wechatSender;
    /** 定时器引用 */
    private notifyTimer;
    /** 运行状态 */
    private isRunning;
    /** 上次推送时间戳 */
    private lastNotifyTime;
    /** 统计信息 */
    private stats;
    constructor(contactManager: SocialContactManager, config?: Partial<ContactNotifierConfig>);
    /**
     * 初始化推送服务
     */
    initialize(): Promise<boolean>;
    /**
     * 设置微信发送器（依赖注入）
     */
    setWeChatSender(sender: WeChatSenderInterface): void;
    /**
     * 启动定时推送任务
     */
    start(): void;
    /**
     * 停止推送任务
     */
    stop(): void;
    /**
     * 关闭服务
     */
    shutdown(): Promise<void>;
    /**
     * 检查并推送新联系人
     */
    checkAndNotify(): Promise<{
        pushed: boolean;
        count: number;
    }>;
    /**
     * 检查当前是否在活跃时间窗口内
     */
    private isActiveHours;
    /**
     * 格式化推送消息（支持自定义模板或默认模板）
     */
    formatPushMessage(contacts: SocialContact[]): string;
    /**
     * 简单模板渲染（支持 {{变量}} 占位符）
     */
    private renderTemplate;
    /**
     * 获取来源对应的emoji
     */
    private getSourceEmoji;
    /**
     * 发送通知消息
     */
    private sendNotification;
    /**
     * 手动触发一次推送（用于测试或即时通知）
     */
    pushNow(): Promise<{
        pushed: boolean;
        count: number;
    }>;
    /**
     * 获取统计信息
     */
    getStats(): {
        totalPushes: number;
        totalContactsPushed: number;
        errors: number;
        lastPushAt: string | null;
    };
    /**
     * 重置统计信息
     */
    resetStats(): void;
    /**
     * 是否正在运行
     */
    getIsRunning(): boolean;
}
//# sourceMappingURL=contact-notifier.d.ts.map