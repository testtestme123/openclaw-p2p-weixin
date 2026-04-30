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
import { randomUUID } from 'node:crypto';
import { DEFAULT_P2P_SESSION_CONFIG } from './types.js';
// 导入P2P对话模式管理器
import { P2PChatModeManager } from './p2p-chat-mode-manager.js';
/**
 * P2P会话类
 */
export class P2PSession {
    config;
    targetContact;
    webrtcClient;
    /** 会话唯一ID */
    sessionId;
    /** 连接状态 */
    connectionState = 'disconnected';
    /** 是否活跃 */
    isActive = false;
    /** 消息历史记录 */
    messageHistory = [];
    /** 创建时间 */
    createdAt;
    /** 最后活动时间 */
    lastActivityAt;
    /** 超时定时器 */
    timeoutTimer = null;
    /** 心跳定时器 */
    heartbeatTimer = null;
    /** 回调函数 */
    onMessageCallback = null;
    onStateChangeCallback = null;
    /** 统计信息 */
    stats;
    constructor(targetContact, webrtcClient, config) {
        this.sessionId = `session_${randomUUID()}`;
        this.targetContact = targetContact;
        this.webrtcClient = webrtcClient;
        this.config = {
            ...DEFAULT_P2P_SESSION_CONFIG,
            ...config,
        };
        const now = new Date().toISOString();
        this.createdAt = now;
        this.lastActivityAt = now;
        this.stats = {
            sessionId: this.sessionId,
            targetContactId: targetContact.contactId,
            startedAt: now,
            lastActivityAt: now,
            connectionState: 'disconnected',
            messagesSent: 0,
            messagesReceived: 0,
            errors: 0,
            durationSeconds: 0,
        };
    }
    // ==================== 连接管理 ====================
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
    async connect() {
        try {
            console.log(`[P2PSession] 🔄 正在连接到 ${this.targetContact.profile.displayName}...`);
            if (this.isActive) {
                console.warn(`[P2PSession] ⚠️ 会话已活跃，忽略重复连接请求`);
                return true;
            }
            // 1. 更新状态为 connecting
            this.updateConnectionState('connecting');
            // 2. 尝试通过 WebRTC 客户端连接到目标 peer
            const targetPeerId = this.targetContact.profile.peerId ||
                this.targetContact.profile.userId;
            if (!targetPeerId) {
                throw new Error('目标联系人缺少 peerId 或 userId，无法建立连接');
            }
            // 3. 使用 WebRTCClient 的 connectToPeer 方法
            const connected = await this.webrtcClient.connectToPeer(targetPeerId);
            if (!connected) {
                throw new Error('WebRTC连接建立失败');
            }
            // 4. 标记会话为活跃
            this.isActive = true;
            this.updateConnectionState('connected');
            // 5. 启动超时监控
            this.startTimeoutMonitor();
            // 6. 启动心跳（保持连接活跃）
            if (this.config.heartbeatInterval > 0) {
                this.startHeartbeat();
            }
            // 7. 🔒 激活P2P对话模式（自动拦截Gateway消息！）
            try {
                const chatModeManager = P2PChatModeManager.getInstance();
                await chatModeManager.activateMode(this.targetContact, this.sessionId);
                console.log(`[P2PSession] 🔒 P2P对话模式已自动激活 - Gateway消息将被拦截`);
            }
            catch (modeError) {
                console.warn(`[P2PSession] ⚠️ 激活P2P模式失败（不影响连接）: ${modeError}`);
            }
            console.log(`[P2PSession] ✅ 已成功连接到 ${this.targetContact.profile.displayName}`);
            return true;
        }
        catch (error) {
            console.error(`[P2PSession] ❌ 连接失败: ${error}`);
            this.updateConnectionState('disconnected');
            this.stats.errors++;
            throw error;
        }
    }
    /**
     * 断开连接
     */
    async disconnect() {
        try {
            console.log(`[P2PSession] 🔌 正在断开连接...`);
            // 停止心跳和超时监控
            this.stopHeartbeat();
            this.stopTimeoutMonitor();
            // 通过 WebRTC 断开连接
            const targetPeerId = this.targetContact.profile.peerId ||
                this.targetContact.profile.userId;
            if (targetPeerId && this.isActive) {
                await this.webrtcClient.disconnectFromPeer(targetPeerId);
            }
            // 更新状态
            this.isActive = false;
            this.updateConnectionState('disconnected');
            // 🔓 停用P2P对话模式（恢复Gateway通信！）
            try {
                const chatModeManager = P2PChatModeManager.getInstance();
                await chatModeManager.deactivateMode('P2P会话断开');
                console.log(`[P2PSession] 🔓 P2P对话模式已停用 - Gateway通信已恢复`);
            }
            catch (modeError) {
                console.warn(`[P2PSession] ⚠️ 停用P2P模式失败: ${modeError}`);
            }
            console.log(`[P2PSession] ✅ 已断开连接`);
        }
        catch (error) {
            console.error(`[P2PSession] 断开连接时出错: ${error}`);
            this.isActive = false;
            this.updateConnectionState('disconnected');
        }
    }
    // ==================== 消息收发 ====================
    /**
     * 发送消息到对方
     *
     * @param text 消息文本内容
     * @param messageType 消息类型 (默认 'text')
     * @returns 是否发送成功
     */
    async sendMessage(text, messageType = 'text') {
        try {
            if (!this.isActive || this.connectionState !== 'connected') {
                throw new Error('会话未连接，无法发送消息');
            }
            if (!text.trim()) {
                throw new Error('消息内容不能为空');
            }
            const targetPeerId = this.targetContact.profile.peerId ||
                this.targetContact.profile.userId;
            if (!targetPeerId) {
                throw new Error('目标联系人标识缺失');
            }
            // 通过 WebRTC 发送消息
            const sent = await this.webrtcClient.sendMessage(targetPeerId, text);
            if (sent) {
                // 记录到消息历史
                this.addMessageToHistory({
                    messageId: `msg_${randomUUID()}`,
                    direction: 'outgoing',
                    content: text,
                    messageType,
                    timestamp: new Date().toISOString(),
                    isRead: true, // 自己发的消息默认已读
                });
                this.stats.messagesSent++;
                this.touchActivity();
                console.log(`[P2PSession] 📤 消息已发送 (${messageType}): ${text.slice(0, 50)}...`);
                return true;
            }
            else {
                throw new Error('消息发送失败');
            }
        }
        catch (error) {
            console.error(`[P2PSession] ❌ 发送消息失败: ${error}`);
            this.stats.errors++;
            throw error;
        }
    }
    /**
     * 接收消息（由外部调用，如从信令服务器收到消息时）
     *
     * @param from 发送方ID
     * @param message 消息内容
     * @param messageType 消息类型
     */
    async receiveMessage(from, message, messageType = 'text') {
        try {
            // 记录到消息历史
            this.addMessageToHistory({
                messageId: `msg_${randomUUID()}`,
                direction: 'incoming',
                content: message,
                messageType,
                timestamp: new Date().toISOString(),
                isRead: false,
            });
            this.stats.messagesReceived++;
            this.touchActivity();
            console.log(`[P2PSession] 📥 收到消息 (${messageType}): ${message.slice(0, 50)}...`);
            // 触发回调（通知外部处理器，如转发到微信）
            if (this.onMessageCallback) {
                await this.onMessageCallback(from, message, messageType);
            }
        }
        catch (error) {
            console.error(`[P2PSession] ❌ 处理接收消息时出错: ${error}`);
            this.stats.errors++;
        }
    }
    /**
     * 获取未读消息数量
     */
    getUnreadCount() {
        return this.messageHistory.filter(m => !m.isRead && m.direction === 'incoming').length;
    }
    /**
     * 标记所有消息为已读
     */
    markAllAsRead() {
        for (const msg of this.messageHistory) {
            if (!m.isRead && m.direction === 'incoming') {
                m.isRead = true;
            }
        }
    }
    /**
     * 获取消息历史（分页）
     */
    getMessageHistory(limit = 20, offset = 0) {
        return this.messageHistory
            .slice(offset, offset + limit)
            .reverse(); // 最新的在前
    }
    // ==================== 回调设置 ====================
    /**
     * 设置消息接收回调
     */
    onMessage(callback) {
        this.onMessageCallback = callback;
    }
    /**
     * 设置状态变化回调
     */
    onStateChange(callback) {
        this.onStateChangeCallback = callback;
    }
    // ==================== 状态查询 ====================
    /**
     * 获取当前连接状态
     */
    getConnectionStatus() {
        return this.connectionState;
    }
    /**
     * 是否已连接
     */
    isConnected() {
        return this.isActive && this.connectionState === 'connected';
    }
    /**
     * 获取统计信息
     */
    getStats() {
        // 更新持续时间
        const now = Date.now();
        const started = new Date(this.startedAt).getTime();
        this.stats.durationSeconds = Math.floor((now - started) / 1000);
        this.stats.lastActivityAt = this.lastActivityAt;
        this.stats.connectionState = this.connectionState;
        return { ...this.stats };
    }
    /**
     * 获取目标联系人信息
     */
    getTargetContact() {
        return this.targetContact;
    }
    /**
     * 获取会话ID
     */
    getSessionId() {
        return this.sessionId;
    }
    // ==================== 内部方法 ====================
    /**
     * 更新连接状态
     */
    updateConnectionState(newState) {
        const oldState = this.connectionState;
        this.connectionState = newState;
        // 触发状态变化回调
        if (this.onStateChangeCallback && oldState !== newState) {
            this.onStateChangeCallback(oldState, newState);
        }
        console.log(`[P2PSession] 📊 状态变化: ${oldState} → ${newState} ` +
            `(会话: ${this.sessionId.slice(0, 8)}...)`);
    }
    /**
     * 添加消息到历史记录
     */
    addMessageToHistory(message) {
        this.messageHistory.push(message);
        // 限制历史记录大小
        if (this.messageHistory.length > this.config.maxMessageHistory) {
            this.messageHistory.shift(); // 移除最旧的
        }
    }
    /**
     * 更新最后活动时间
     */
    touchActivity() {
        this.lastActivityAt = new Date().toISOString();
        // 重置超时计时器
        if (this.timeoutTimer) {
            this.stopTimeoutMonitor();
            this.startTimeoutMonitor();
        }
    }
    /**
     * 启动超时监控
     */
    startTimeoutMonitor() {
        if (this.config.sessionTimeout <= 0)
            return;
        this.timeoutTimer = setTimeout(async () => {
            console.warn(`[P2PSession] ⏰ 会话超时 (${this.config.sessionTimeout / 1000}秒)，自动断开`);
            await this.disconnect();
        }, this.config.sessionTimeout);
    }
    /**
     * 停止超时监控
     */
    stopTimeoutMonitor() {
        if (this.timeoutTimer) {
            clearTimeout(this.timeoutTimer);
            this.timeoutTimer = null;
        }
    }
    /**
     * 启动心跳
     */
    startHeartbeat() {
        this.heartbeatTimer = setInterval(() => {
            if (this.isConnected()) {
                this.touchHeartbeat().catch(err => {
                    console.warn(`[P2PSession] 心跳失败: ${err}`);
                });
            }
        }, this.config.heartbeatInterval);
        console.log(`[P2PSession] 💓 心跳已启动 (间隔: ${this.config.heartbeatInterval / 1000}秒)`);
    }
    /**
     * 停止心跳
     */
    stopHeartbeat() {
        if (this.heartbeatTimer) {
            clearInterval(this.heartbeatTimer);
            this.heartbeatTimer = null;
        }
    }
    /**
     * 发送心跳包（保持连接活跃）
     */
    async touchHeartbeat() {
        try {
            // 可以通过 WebRTC 发送一个轻量级的心跳消息
            // 或者通过信令服务器发送 ping
            const targetPeerId = this.targetContact.profile.peerId ||
                this.targetContact.profile.userId;
            if (targetPeerId) {
                // 这里可以扩展为实际的心跳机制
                // 目前仅更新活动时间
                this.touchActivity();
            }
        }
        catch (error) {
            console.error(`[P2PSession] 心跳出错: ${error}`);
        }
    }
    // ==================== 格式化输出 ====================
    /**
     * 格式化会话摘要（用于微信展示）
     */
    formatSessionSummary() {
        const statusEmoji = this.getConnectionStatusEmoji(this.connectionState);
        const unreadCount = this.getUnreadCount();
        let summary = `🔗 **P2P会话**\n\n`;
        summary += `👤 对方: **${this.targetContact.profile.displayName}**\n`;
        summary += `🆔 ID: ${this.sessionId.slice(0, 8)}...\n`;
        summary += `📊 状态: ${statusEmoji} ${this.connectionState}\n`;
        summary += `⏱️ 持续时间: ${this.getFormattedDuration()}\n`;
        summary += `📨 消息: 发送${this.stats.messagesSent} / 接收${this.stats.messagesReceived}\n`;
        if (unreadCount > 0) {
            summary += `🔴 未读: ${unreadCount} 条\n`;
        }
        return summary;
    }
    /**
     * 格式化最近的消息记录
     */
    formatRecentMessages(limit = 10) {
        const recent = this.getMessageHistory(limit);
        if (recent.length === 0) {
            return '💬 暂无消息记录';
        }
        let output = `💬 **最近消息** (${recent.length}条)\n\n`;
        recent.reverse().forEach(msg => {
            const direction = msg.direction === 'outgoing' ? '👉 我' : '👈 对方';
            const time = new Date(msg.timestamp).toLocaleTimeString('zh-CN', {
                hour: '2-digit',
                minute: '2-digit',
            });
            const prefix = `${direction} [${time}]`;
            const content = msg.messageType === 'text' ? msg.content : `[${msg.messageType}]`;
            output += `${prefix}\n   ${content.slice(0, 100)}\n\n`;
        });
        return output;
    }
    /**
     * 获取格式化的持续时间
     */
    getFormattedDuration() {
        const seconds = this.stats.durationSeconds;
        if (seconds < 60) {
            return `${seconds}秒`;
        }
        else if (seconds < 3600) {
            const minutes = Math.floor(seconds / 60);
            return `${minutes}分钟`;
        }
        else {
            const hours = Math.floor(seconds / 3600);
            const minutes = Math.floor((seconds % 3600) / 60);
            return `${hours}小时${minutes}分钟`;
        }
    }
    /**
     * 获取连接状态emoji
     */
    getConnectionStatusEmoji(status) {
        switch (status) {
            case 'connected': return '🟢';
            case 'connecting': return '🟡';
            case 'reconnecting': return '🟠';
            case 'disconnected': return '⚪';
            default: return '❓';
        }
    }
}
