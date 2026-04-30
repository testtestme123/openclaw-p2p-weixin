/**
 * 社交需求广播服务
 * ================
 *
 * 定期（每30分钟）通过信令服务器发布社交需求广播
 * 参照 Python: social_need_broadcast_service_v2.py 的 P2PSocialNeedBroadcastService 实现
 */
// 导入广播安全工具
import { BroadcastSecurityManager } from './broadcast-security.js';
// 导入P2P聊天模式管理器（用于Gateway消息拦截）
import { P2PChatModeManager } from './p2p-chat-mode-manager.js';
/**
 * 社交需求广播服务类
 */
export class SocialNeedBroadcastService {
    webrtcClient;
    config;
    /** 运行状态 */
    isRunning = false;
    /** 定时器引用 */
    broadcastTimer = null;
    /** 统计信息 */
    stats = {
        messagesBroadcast: 0,
        errors: 0,
        webrtcBroadcasts: 0,
        signalingFallback: 0,
        securityBlocked: 0, // 新增：被安全拦截的计数
    };
    /** 广播安全管理器 */
    securityManager = null;
    constructor(webrtcClient, config = {}) {
        this.webrtcClient = webrtcClient;
        this.config = {
            broadcastInterval: 30 * 60 * 1000, // 默认30分钟
            needsProvider: async () => [], // 默认返回空数组
            ...config,
        };
        // 初始化广播安全管理器（发送前安全检查）
        try {
            this.securityManager = new BroadcastSecurityManager({
                enableSendCheck: true, // 启用发送前检查
                maxTextLength: 2000,
                enablePrivacyMasking: true,
            });
            console.log('[Broadcast] 🔒 广播安全管理器已初始化');
        }
        catch (err) {
            console.warn(`[Broadcast] ⚠️ 广播安全管理器初始化失败: ${err}`);
        }
    }
    /**
     * 初始化广播服务
     */
    async initialize() {
        try {
            console.log(`[Broadcast] 正在初始化 (广播间隔: ${this.config.broadcastInterval / 1000 / 60}分钟)`);
            if (!this.webrtcClient.isInitialized()) {
                const initialized = await this.webrtcClient.initialize();
                if (!initialized) {
                    throw new Error('WebRTC客户端初始化失败');
                }
            }
            console.log('[Broadcast] ✅ 初始化成功');
            return true;
        }
        catch (error) {
            console.error(`[Broadcast] ❌ 初始化失败: ${error}`);
            this.stats.errors++;
            return false;
        }
    }
    /**
     * 启动定期广播任务
     */
    start() {
        if (this.isRunning) {
            console.warn('[Broadcast] ⚠️ 广播服务已在运行中');
            return;
        }
        this.isRunning = true;
        console.log(`[Broadcast] 🚀 启动定期广播任务 (间隔: ${this.config.broadcastInterval / 1000 / 60}分钟)`);
        // 🔒 启用广播隔离模式（防止广播消息发送到Gateway）
        try {
            const chatModeManager = P2PChatModeManager.getInstance();
            chatModeManager.enableBroadcastIsolation('SocialNeedBroadcastService');
            console.log('[Broadcast] 🔒 已启用广播隔离模式（Gateway消息拦截）');
        }
        catch (isolationErr) {
            console.warn(`[Broadcast] ⚠️ 启用广播隔离模式失败: ${isolationErr}`);
        }
        // 立即执行一次
        this.performBroadcastCycle().catch((err) => {
            console.error(`[Broadcast] 首次广播失败: ${err}`);
        });
        // 设置定时器
        this.broadcastTimer = setInterval(() => {
            this.performBroadcastCycle().catch((err) => {
                console.error(`[Broadcast] 定时广播失败: ${err}`);
            });
        }, this.config.broadcastInterval);
    }
    /**
     * 停止广播任务
     */
    stop() {
        if (!this.isRunning) {
            console.warn('[Broadcast] ⚠️ 广播服务未在运行');
            return;
        }
        this.isRunning = false;
        if (this.broadcastTimer) {
            clearInterval(this.broadcastTimer);
            this.broadcastTimer = null;
        }
        // 🔓 禁用广播隔离模式（恢复正常的Gateway通信）
        try {
            const chatModeManager = P2PChatModeManager.getInstance();
            chatModeManager.disableBroadcastIsolation('SocialNeedBroadcastService 停止');
            console.log('[Broadcast] 🔓 已禁用广播隔离模式（Gateway通信已恢复）');
        }
        catch (isolationErr) {
            console.warn(`[Broadcast] ⚠️ 禁用广播隔离模式失败: ${isolationErr}`);
        }
        console.log('[Broadcast] ⏹️ 已停止定期广播任务');
    }
    /**
     * 手动触发一次广播（公开API）
     */
    async broadcastSingleNeed(socialNeed) {
        return this.broadcastNeedP2p('', socialNeed);
    }
    /**
     * 获取统计信息
     */
    getStats() {
        return { ...this.stats };
    }
    /**
     * 关闭服务
     */
    async shutdown() {
        try {
            console.log('[Broadcast] 正在关闭...');
            this.stop();
            console.log('[Broadcast] ✅ 已关闭');
        }
        catch (error) {
            console.error(`[Broadcast] 关闭时出错: ${error}`);
        }
    }
    /**
     * 是否正在运行
     */
    getIsRunning() {
        return this.isRunning;
    }
    // ========== 私有方法 ==========
    /**
     * 执行一次完整的广播循环
     */
    async performBroadcastCycle() {
        try {
            console.log('[Broadcast] 🔄 开始检查待广播的社交需求...');
            // 获取待广播的需求列表
            const pendingNeeds = await this.getPendingNeeds();
            if (pendingNeeds.length === 0) {
                console.log('[Broadcast] ℹ️ 当前无待广播的社交需求');
                return;
            }
            console.log(`[Broadcast] ✅ 发现 ${pendingNeeds.length} 个待广播的社交需求`);
            // 遍历并广播每个需求
            for (const need of pendingNeeds) {
                try {
                    const success = await this.broadcastNeedP2p('', need);
                    if (success) {
                        console.log(`[Broadcast] ✅ 社交需求广播成功: ${need.needId}`);
                        // TODO: 更新数据库中的 last_broadcast_at 时间戳
                    }
                    else {
                        console.warn(`[Broadcast] ❌ 社交需求广播失败: ${need.needId}`);
                    }
                }
                catch (error) {
                    console.error(`[Broadcast] ❌ 广播单个需求异常 (${need.needId}): ${error}`);
                    this.stats.errors++;
                }
            }
        }
        catch (error) {
            console.error(`[Broadcast] ❌ 广播循环异常: ${error}`);
            this.stats.errors++;
        }
    }
    /**
     * 获取待广播的社交需求列表
     * 通过配置的 needsProvider 回调获取数据
     */
    async getPendingNeeds() {
        try {
            const needs = await this.config.needsProvider();
            return Array.isArray(needs) ? needs : [];
        }
        catch (error) {
            console.error(`[Broadcast] 获取待广播需求失败: ${error}`);
            this.stats.errors++;
            return [];
        }
    }
    /**
     * 通过信令服务器广播单个社交需求（核心方法）
     *
     * @param userId 用户ID（可选）
     * @param socialNeed 社交需求数据
     * @returns 是否成功
     */
    async broadcastNeedP2p(userId, socialNeed) {
        try {
            // ===== 🔒 发送前安全检查（新增！）=====
            if (this.securityManager) {
                const securityResult = await this.securityManager.checkBeforeSendSocialNeed(socialNeed);
                if (!securityResult.passed) {
                    console.warn(`[Broadcast] 🚫 [安全拦截] 社交需求广播被阻止\n` +
                        `   需求ID: ${socialNeed.needId}\n` +
                        `   原因: ${securityResult.reason}\n` +
                        `   风险评分: ${securityResult.riskScore}/100`);
                    this.stats.securityBlocked++;
                    return false; // ❌ 安全检查未通过，阻止发送
                }
                // 使用清理后的安全数据（如果有）
                if (securityResult.sanitizedData) {
                    socialNeed = securityResult.sanitizedData;
                    if (securityResult.warnings && securityResult.warnings.length > 0) {
                        console.warn(`[Broadcast] ⚠️ [安全警告] 社交需求广播 (${socialNeed.needId})\n` +
                            `   警告: ${securityResult.warnings.join('; ')}\n` +
                            `   风险评分: ${securityResult.riskScore}/100 (可接受，继续发送)`);
                    }
                }
            }
            // 使用完整UUID生成全局唯一匿名身份标识（作为信令服务器的唯一身份ID）
            const anonymousId = `user_${crypto.randomUUID()}`;
            // 构建V2格式的广播载荷（使用可能已清理过的 socialNeed）
            const payload = this.buildBroadcastPayload(socialNeed);
            payload.anonymousId = anonymousId;
            // 检查WebRTC客户端连接状态
            if (!this.webrtcClient ||
                !this.webrtcClient.isInitialized()) {
                console.warn('[Broadcast] ⚠️ WebRTC客户端未初始化，无法广播');
                return false;
            }
            // 通过信令服务器广播
            const success = this.webrtcClient.broadcastViaSignaling('social_need', payload);
            if (success) {
                this.stats.messagesBroadcast++;
                this.stats.webrtcBroadcasts++;
                console.log(`[Broadcast] ✅ [V2广播成功] 社交需求广播完成: ${socialNeed.needId}`);
                return true;
            }
            else {
                this.stats.errors++;
                console.error(`[Broadcast] ❌ [V2广播失败] 社交需求广播失败: ${socialNeed.needId}`);
                return false;
            }
        }
        catch (error) {
            console.error(`[Broadcast] ❌ [V2广播异常] 社交需求广播异常: ${error}`);
            this.stats.errors++;
            return false;
        }
    }
    /**
     * 构建V2格式广播载荷
     *
     * @param socialNeed 社交需求数据
     * @returns V2格式载荷对象
     */
    buildBroadcastPayload(socialNeed) {
        return {
            socialNeed: {
                needId: socialNeed.needId,
                needType: socialNeed.needType,
                description: socialNeed.description,
                expertiseAreas: socialNeed.expertiseAreas || [],
                interests: socialNeed.interests || [],
                interactionStyle: socialNeed.interactionStyle,
                created_at: socialNeed.createdAt,
            },
            anonymousId: '',
            version: '2.0',
            privacyLevel: 'high',
        };
    }
}
