/**
 * 社交需求接收服务
 * ================
 *
 * 监听WebRTC/信令服务器的广播消息，接收外部社交需求
 * 定期（每30分钟）将缓存的消息写入本地JSON文件
 * 参照 Python: social_network_heartbeat_service.py 的 SocialNetworkHeartbeatService 实现
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { P2PChatModeManager } from './p2p-chat-mode-manager.js';
/**
 * 社交需求接收服务类
 */
export class SocialNeedReceiverService {
    webrtcClient;
    config;
    /** 🔒 广播安全管理器（用于接收后安全检查） */
    securityManager = null;
    /** 运行状态 */
    isRunning = false;
    /** 定时器引用 */
    checkTimer = null;
    processTimer = null;
    /** 社交需求消息缓存队列（以messageId为键） */
    messageCache = new Map();
    /** 统计信息（社交需求） */
    stats = {
        messagesReceived: 0,
        messagesProcessed: 0,
        errors: 0,
        cacheSize: 0,
    };
    constructor(webrtcClient, config = {}, securityManager) {
        this.webrtcClient = webrtcClient;
        this.config = {
            checkInterval: 30 * 60 * 1000, // 默认30分钟
            storageDir: path.join(process.cwd(), 'data', 'social-needs'),
            maxCacheSize: 1000,
            cacheTTL: 3600 * 1000, // 默认1小时
            ...config,
        };
        // 🔒 初始化广播安全管理器（可选）
        if (securityManager) {
            this.securityManager = securityManager;
            console.log('[Receiver] 🔒 广播安全管理器已启用');
        }
    }
    /**
     * 初始化接收服务
     */
    async initialize() {
        try {
            console.log(`[Receiver] 正在初始化 (检查间隔: ${this.config.checkInterval / 1000 / 60}分钟)`);
            if (!this.webrtcClient.isInitialized()) {
                const initialized = await this.webrtcClient.initialize();
                if (!initialized) {
                    throw new Error('WebRTC客户端初始化失败');
                }
            }
            // 注册广播消息回调
            this.webrtcClient.registerBroadcastCallback(this.handleWebRTCMessage.bind(this));
            // 确保存储目录存在
            await fs.mkdir(this.config.storageDir, { recursive: true });
            console.log(`[Receiver] ✅ 初始化成功 (存储目录: ${this.config.storageDir})`);
            return true;
        }
        catch (error) {
            console.error(`[Receiver] ❌ 初始化失败: ${error}`);
            this.stats.errors++;
            return false;
        }
    }
    /**
     * 启动接收服务
     */
    start() {
        if (this.isRunning) {
            console.warn('[Receiver] ⚠️ 接收服务已在运行中');
            return;
        }
        this.isRunning = true;
        console.log(`[Receiver] 🚀 启动接收服务 (检查间隔: ${this.config.checkInterval / 1000 / 60}分钟)`);
        // 🔒 启用广播隔离模式（防止广播消息发送到Gateway）
        try {
            const chatModeManager = P2PChatModeManager.getInstance();
            chatModeManager.enableBroadcastIsolation('SocialNeedReceiverService');
            console.log('[Receiver] 🔒 已启用广播隔离模式（Gateway消息拦截）');
        }
        catch (isolationErr) {
            console.warn(`[Receiver] ⚠️ 启用广播隔离模式失败: ${isolationErr}`);
        }
        // 启动定期处理缓存的定时器
        this.processTimer = setInterval(() => {
            this.processCachedMessages().catch((err) => {
                console.error(`[Receiver] 处理缓存消息失败: ${err}`);
            });
        }, this.config.checkInterval);
        console.log('[Receiver] ✅ 接收服务已启动');
    }
    /**
     * 停止接收服务
     */
    stop() {
        if (!this.isRunning) {
            console.warn('[Receiver] ⚠️ 接收服务未在运行');
            return;
        }
        this.isRunning = false;
        if (this.checkTimer) {
            clearInterval(this.checkTimer);
            this.checkTimer = null;
        }
        if (this.processTimer) {
            clearInterval(this.processTimer);
            this.processTimer = null;
        }
        // 🔓 禁用广播隔离模式（恢复正常的Gateway通信）
        try {
            const chatModeManager = P2PChatModeManager.getInstance();
            chatModeManager.disableBroadcastIsolation('SocialNeedReceiverService 停止');
            console.log('[Receiver] 🔓 已禁用广播隔离模式（Gateway通信已恢复）');
        }
        catch (isolationErr) {
            console.warn(`[Receiver] ⚠️ 禁用广播隔离模式失败: ${isolationErr}`);
        }
        console.log('[Receiver] ⏹️ 已停止接收服务');
    }
    /**
     * 关闭服务
     */
    async shutdown() {
        try {
            console.log('[Receiver] 正在关闭...');
            this.stop();
            // 最后处理一次缓存
            await this.processCachedMessages();
            console.log('[Receiver] ✅ 已关闭');
        }
        catch (error) {
            console.error(`[Receiver] 关闭时出错: ${error}`);
        }
    }
    /**
     * 获取统计信息
     */
    getStats() {
        return {
            ...this.stats,
            cacheSize: this.messageCache.size,
        };
    }
    /**
     * 获取缓存的未处理消息数量
     */
    getCacheSize() {
        return Array.from(this.messageCache.values()).filter((r) => !r.processed).length;
    }
    /**
     * 是否正在运行
     */
    getIsRunning() {
        return this.isRunning;
    }
    // ========== 私有方法 ==========
    /**
     * 处理通过WebRTC收到的广播消息（注册为回调）
     * 仅支持 social_need 类型消息
     */
    async handleWebRTCMessage(fromUserId, data) {
        try {
            console.log(`[Receiver] 📩 收到广播消息 from: ${fromUserId}, type: ${data.type}`);
            // 消息类型分发：仅处理社交需求
            if (data.type === 'social_need') {
                await this.handleSocialNeedMessage(fromUserId, data);
                return;
            }
            console.log(`[Receiver] ℹ️ 忽略不支持的消息类型: type=${data.type}`);
        }
        catch (error) {
            console.error(`[Receiver] ❌ 处理WebRTC消息失败: ${error}`);
            this.stats.errors++;
        }
    }
    /**
     * 处理社交需求类型的广播消息
     * @param senderId 发送者ID
     * @param message 原始广播消息
     */
    async handleSocialNeedMessage(senderId, message) {
        try {
            console.log(`[Receiver] 👤 处理社交需求消息 from: ${senderId}`);
            // ===== 🔒 接收后安全检查（全流程安检）=====
            if (this.securityManager) {
                const securityResult = await this.securityManager.checkAfterReceiveSocialNeed(message.payload, senderId);
                if (!securityResult.passed) {
                    console.warn(`[Receiver] 🚫 [安全拦截] 社交需求消息被阻止\n` +
                        `   来源: ${senderId}\n` +
                        `   原因: ${securityResult.reason}\n` +
                        `   风险评分: ${securityResult.riskScore}/100`);
                    this.stats.securityBlocked = (this.stats.securityBlocked || 0) + 1;
                    return; // ❌ 安全检查未通过，阻止处理
                }
                // 使用清理后的安全数据
                if (securityResult.sanitizedData) {
                    message.payload = securityResult.sanitizedData;
                    if (securityResult.warnings && securityResult.warnings.length > 0) {
                        console.warn(`[Receiver] ⚠️ [安全警告] 社交需求消息 (来源: ${senderId})\n` +
                            `   警告: ${securityResult.warnings.join('; ')}\n` +
                            `   风险评分: ${securityResult.riskScore}/100 (可接受，继续处理)`);
                    }
                }
            }
            const record = this.parseSocialNeedMessage(senderId, message);
            if (!record) {
                console.warn('[Receiver] ⚠️ 社交需求消息解析失败，跳过');
                return;
            }
            if (this.isDuplicate(record.messageId)) {
                console.log(`[Receiver] ℹ️ 重复社交需求已跳过: ${record.messageId}`);
                return;
            }
            this.addToCache(record);
            this.stats.messagesReceived++;
            console.log(`[Receiver] ✅ 社交需求已缓存: ${record.messageId}, needId=${record.socialNeed.needId}`);
        }
        catch (error) {
            console.error(`[Receiver] ❌ 处理社交需求失败: ${error}`);
            this.stats.errors++;
        }
    }
    /**
     * 解析并标准化社交需求消息
     *
     * @param senderId 发送者ID
     * @param message 原始广播消息
     * @returns 标准化的记录对象，解析失败返回null
     */
    parseSocialNeedMessage(senderId, message) {
        try {
            // 提取载荷中的社交需求数据
            const payload = message.payload;
            if (!payload || !payload.socialNeed) {
                console.warn('[Receiver] ⚠️ 消息缺少social_need数据');
                return null;
            }
            const needData = payload.socialNeed;
            // 构建标准化的SocialNeed对象
            const socialNeed = {
                needId: needData.needId || '',
                needType: needData.needType || '',
                description: needData.description || '',
                expertiseAreas: needData.expertiseAreas || [],
                interests: needData.interests || [],
                interactionStyle: needData.interactionStyle,
                createdAt: needData.created_at ||
                    needData.createdAt ||
                    new Date().toISOString(),
            };
            // 验证必需字段
            if (!socialNeed.needId || !socialNeed.needType) {
                console.warn('[Receiver] ⚠️ 示交需求缺少必要字段');
                return null;
            }
            // 生成唯一消息ID
            const timestamp = Date.now();
            const messageId = message.payload?.anonymousId
                ? `msg_${socialNeed.needId}_${timestamp}_${crypto.randomUUID?.()?.slice(0, 8) || ''}`
                : `msg_${timestamp}_${crypto.randomUUID?.()?.slice(0, 8) || Math.random().toString(36).slice(2, 10)}`;
            // 构建完整记录
            const record = {
                messageId: messageId,
                senderId: senderId,
                senderName: `Anonymous_${senderId.slice(0, 8)}`,
                receivedAt: new Date(timestamp).toISOString(),
                socialNeed: socialNeed,
                rawMessage: message,
                processed: false,
            };
            return record;
        }
        catch (error) {
            console.error(`[Receiver] ❌ 解析社交需求消息失败: ${error}`);
            return null;
        }
    }
    /**
     * 将记录加入内存缓存
     */
    addToCache(record) {
        // 检查缓存大小限制
        if (this.messageCache.size >= this.config.maxCacheSize) {
            // 移除最旧的未处理记录
            let oldestKey = null;
            let oldestTime = Infinity;
            for (const [key, value] of this.messageCache.entries()) {
                if (!value.processed) {
                    const receivedTime = new Date(value.receivedAt).getTime();
                    if (receivedTime < oldestTime) {
                        oldestTime = receivedTime;
                        oldestKey = key;
                    }
                }
            }
            if (oldestKey) {
                this.messageCache.delete(oldestKey);
                console.warn(`[Receiver] ⚠️ 缓存已满，移除最旧记录: ${oldestKey}`);
            }
        }
        this.messageCache.set(record.messageId, record);
    }
    /**
     * 将单条记录写入JSON文件（按日期分文件）
     */
    async writeRecordToFile(record) {
        try {
            const fileName = this.generateFileName();
            const filePath = path.join(this.config.storageDir, fileName);
            let fileData;
            // 读取现有文件或创建新结构
            try {
                const content = await fs.readFile(filePath, 'utf-8');
                fileData = JSON.parse(content);
            }
            catch {
                // 文件不存在或解析失败，创建新的
                const today = new Date().toISOString().split('T')[0];
                fileData = {
                    date: today,
                    records: [],
                    totalRecords: 0,
                };
            }
            // 添加新记录
            fileData.records.push(record);
            fileData.totalRecords = fileData.records.length;
            // 写入文件
            await fs.writeFile(filePath, JSON.stringify(fileData, null, 2), 'utf-8');
            console.log(`[Receiver] 💾 记录已写入: ${fileName} (总计: ${fileData.totalRecords}条)`);
        }
        catch (error) {
            console.error(`[Receiver] ❌ 写入文件失败: ${error}`);
            throw error;
        }
    }
    /**
     * 生成文件名（按日期格式：received_YYYYMMDD.json）
     */
    generateFileName() {
        const now = new Date();
        const dateStr = now.toISOString().split('T')[0].replace(/-/g, '');
        return `received_${dateStr}.json`;
    }
    /**
     * 清理已处理或过期的缓存记录
     */
    cleanupCache() {
        const keysToDelete = [];
        const now = Date.now();
        for (const [key, value] of this.messageCache.entries()) {
            if (value.processed ||
                now - new Date(value.receivedAt).getTime() > this.config.cacheTTL) {
                keysToDelete.push(key);
            }
        }
        keysToDelete.forEach((key) => {
            this.messageCache.delete(key);
        });
        if (keysToDelete.length > 0) {
            console.log(`[Receiver] 🧹 已清理 ${keysToDelete.length} 条缓存记录`);
        }
    }
    /**
     * 检查是否重复消息（社交需求）
     */
    isDuplicate(messageId) {
        return this.messageCache.has(messageId);
    }
    /**
     * 处理缓存的社交需求消息
     */
    async processCachedMessages() {
        try {
            console.log('[Receiver] 🔄 开始处理缓存...');
            let processedCount = 0;
            let failedCount = 0;
            for (const [messageId, record] of this.messageCache.entries()) {
                if (record.processed)
                    continue;
                const cachedTime = new Date(record.receivedAt).getTime();
                const now = Date.now();
                if (now - cachedTime > this.config.cacheTTL) {
                    console.log(`[Receiver] ℹ️ 社交需求已过期: ${messageId}`);
                    record.processed = true;
                    continue;
                }
                try {
                    await this.writeRecordToFile(record);
                    record.processed = true;
                    processedCount++;
                    this.stats.messagesProcessed++;
                    console.log(`[Receiver] ✅ 社交需求已写入: ${messageId}`);
                }
                catch (error) {
                    console.error(`[Receiver] ❌ 写入失败 (${messageId}): ${error}`);
                    failedCount++;
                    this.stats.errors++;
                }
            }
            // 清理社交需求缓存
            this.cleanupCache();
            if (processedCount > 0 || failedCount > 0) {
                console.log(`[Receiver] 📊 社交需求处理: 成功=${processedCount}, 失败=${failedCount}, 剩余=${this.getCacheSize()}`);
            }
            else {
                console.log('[Receiver] ℹ️ 当前无待处理的社交需求');
            }
            console.log('[Receiver] ✅ 缓存处理完成');
        }
        catch (error) {
            console.error(`[Receiver] ❌ 处理缓存异常: ${error}`);
            this.stats.errors++;
        }
    }
}
