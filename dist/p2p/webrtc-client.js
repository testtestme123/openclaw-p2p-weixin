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
import { TURNCredentialManager } from './turn-credential-manager.js';
/**
 * WebRTC P2P 客户端类
 */
export class WebRTCClient {
    signalingClient;
    /** TURN 凭证管理器（用于动态获取ICE配置） */
    turnCredentialManager;
    /** 对等节点存储 */
    peerStore = new Map();
    /** 消息处理器注册表 */
    messageHandlers = new Map();
    /** 广播回调列表 */
    broadcastCallbacks = [];
    /** 初始化状态 */
    initialized = false;
    /** 统计信息 */
    stats = {
        connectionState: 'disconnected',
        isConnected: false,
        peersCount: 0,
        messagesSent: 0,
        messagesReceived: 0,
        broadcastCount: 0,
        errors: 0,
    };
    constructor(signalingClient) {
        this.signalingClient = signalingClient;
        // 初始化 TURN 凭证管理器
        this.turnCredentialManager = new TURNCredentialManager();
    }
    /**
     * 初始化WebRTC客户端
     * 注册信令事件处理器，准备接收消息，初始化TURN凭证
     */
    async initialize() {
        try {
            console.log('[WebRTC] 正在初始化...');
            // 注册信令事件处理器
            this.registerSignalingHandlers();
            // 确保信令客户端已连接
            if (!this.signalingClient.isConnected()) {
                const connected = await this.signalingClient.connect();
                if (!connected) {
                    throw new Error('信令服务器连接失败');
                }
            }
            // 预加载 TURN 凭证（不阻塞初始化）
            try {
                console.log('[WebRTC] 🔄 预加载 TURN 凭证...');
                await this.turnCredentialManager.fetchCredentials();
                console.log('[WebRTC] ✅ TURN 凭证预加载完成');
            }
            catch (turnError) {
                console.warn(`[WebRTC] ⚠️ TURN 凭证预加载失败（将使用回退凭证）: ${turnError}`);
                // TURN 失败不阻塞主流程
            }
            this.initialized = true;
            this.stats.connectionState = 'connected';
            this.stats.isConnected = true;
            console.log('[WebRTC] ✅ 初始化成功');
            return true;
        }
        catch (error) {
            console.error(`[WebRTC] ❌ 初始化失败: ${error}`);
            this.stats.errors++;
            return false;
        }
    }
    /**
     * 关闭客户端
     */
    async shutdown() {
        try {
            console.log('[WebRTC] 正在关闭...');
            // 关闭 TURN 凭证管理器
            try {
                this.turnCredentialManager.close();
                console.log('[WebRTC] ✅ TURN 凭证管理器已关闭');
            }
            catch (turnError) {
                console.warn(`[WebRTC] ⚠️ 关闭 TURN 管理器时出错: ${turnError}`);
            }
            // 清空所有对等节点信息
            this.peerStore.clear();
            // 清理事件处理器
            this.messageHandlers.clear();
            this.broadcastCallbacks = [];
            // 断开信令连接
            await this.signalingClient.disconnect();
            this.initialized = false;
            this.stats.connectionState = 'disconnected';
            this.stats.isConnected = false;
            console.log('[WebRTC] ✅ 已关闭');
        }
        catch (error) {
            console.error(`[WebRTC] 关闭时出错: ${error}`);
        }
    }
    /**
     * 获取 ICE 服务器配置（包含动态 TURN 凭证）
     * 参照 Python: build_ice_servers()
     *
     * @returns ICEServerConfig 列表
     */
    async getIceServers() {
        return this.turnCredentialManager.buildIceServers();
    }
    /**
     * 获取 TURN 凭证管理器实例
     * 用于外部访问和状态查询
     */
    getTurnCredentialManager() {
        return this.turnCredentialManager;
    }
    /**
     * 强制刷新 TURN 凭证
     */
    async refreshTurnCredentials() {
        console.log('[WebRTC] 🔄 强制刷新 TURN 凭证...');
        return this.turnCredentialManager.fetchCredentials(true);
    }
    /**
     * 连接到指定对等节点（预留接口）
     * @param targetUserId 目标用户ID
     * @param targetPeerId 目标Peer ID（可选）
     * @param timeout 超时时间（秒）
     * @returns peerId 或空字符串
     */
    async connectToPeer(targetUserId, targetPeerId, timeout = 30) {
        console.warn(`[WebRTC] ⚠️ connectToPeer: WebRTC直连功能需要 wrtc 库支持，当前仅使用信令广播模式`);
        // 在完整实现中，这里会创建 RTCPeerConnection 并交换 SDP/ICE
        // 当前简化实现：直接返回目标peerId作为占位符
        if (targetPeerId) {
            // 记录到peerStore（模拟连接成功）
            this.peerStore.set(targetPeerId, {
                peerId: targetPeerId,
                userId: targetUserId,
                status: 'connected',
                lastSeen: new Date().toISOString(),
                metadata: {},
            });
            this.stats.peersCount = this.peerStore.size;
            return targetPeerId;
        }
        return '';
    }
    /**
     * 断开与指定节点的连接
     */
    async disconnectFromPeer(peerId) {
        if (this.peerStore.has(peerId)) {
            this.peerStore.delete(peerId);
            this.stats.peersCount = this.peerStore.size;
            console.log(`[WebRTC] 已断开连接: ${peerId}`);
            return true;
        }
        return false;
    }
    /**
     * 发送消息到指定节点（通过信令服务器转发）
     */
    async sendMessage(peerId, message) {
        try {
            if (!this.signalingClient.isConnected()) {
                console.error('[WebRTC] ❌ 信令服务器未连接');
                return false;
            }
            // 通过信令服务器的 message 事件发送
            this.signalingClient.emit('message', {
                targetPeerId: peerId,
                message: message,
            });
            this.stats.messagesSent++;
            console.log(`[WebRTC] 📤 消息已发送到: ${peerId}`);
            return true;
        }
        catch (error) {
            console.error(`[WebRTC] ❌ 发送消息失败: ${error}`);
            this.stats.errors++;
            return false;
        }
    }
    /**
     * 通过信令服务器广播消息
     * @param msgType 消息类型（如 'social_need'）
     * @param payload 消息载荷
     * @returns 是否发送成功
     */
    broadcastViaSignaling(msgType, payload) {
        try {
            if (!this.signalingClient.isConnected()) {
                console.error('[WebRTC] ❌ 信令服务器未连接，无法广播');
                return false;
            }
            const broadcastData = {
                type: msgType,
                payload: payload,
            };
            this.signalingClient.emit('broadcast', broadcastData);
            this.stats.broadcastCount++;
            console.log(`[WebRTC] 📢 广播消息已发送: type=${msgType}`);
            return true;
        }
        catch (error) {
            console.error(`[WebRTC] ❌ 广播失败: ${error}`);
            this.stats.errors++;
            return false;
        }
    }
    /**
     * 注册消息处理器
     */
    registerMessageHandler(messageType, handler) {
        this.messageHandlers.set(messageType, handler);
        console.log(`[WebRTC] 已注册消息处理器: ${messageType}`);
    }
    /**
     * 设置消息处理器（向后兼容别名）
     */
    setMessageHandler(messageType, handler) {
        this.registerMessageHandler(messageType, handler);
    }
    /**
     * 注册广播消息回调
     */
    registerBroadcastCallback(callback) {
        if (!this.broadcastCallbacks.includes(callback)) {
            this.broadcastCallbacks.push(callback);
            console.log(`[WebRTC] 已注册广播回调 (总数: ${this.broadcastCallbacks.length})`);
        }
    }
    /**
     * 注销广播回调
     */
    unregisterBroadcastCallback(callback) {
        const index = this.broadcastCallbacks.indexOf(callback);
        if (index > -1) {
            this.broadcastCallbacks.splice(index, 1);
            console.log(`[WebRTC] 已注销广播回调 (剩余: ${this.broadcastCallbacks.length})`);
        }
    }
    /**
     * 获取指定节点信息
     */
    getPeerInfo(peerId) {
        return this.peerStore.get(peerId);
    }
    /**
     * 获取所有已连接的节点
     */
    getConnectedPeers() {
        return Array.from(this.peerStore.values()).filter((p) => p.status === 'connected');
    }
    /**
     * 获取所有节点信息
     */
    getAllPeers() {
        return Array.from(this.peerStore.values());
    }
    /**
     * 获取统计信息
     */
    getStats() {
        return {
            ...this.stats,
            peersCount: this.peerStore.size,
        };
    }
    /**
     * 是否已初始化
     */
    isInitialized() {
        return this.initialized;
    }
    // ========== 静态工具方法 ==========
    /**
     * 标准化社交需求消息格式
     * 将各种格式的输入转换为统一的 SignalingBroadcastMessage 格式
     *
     * @param peerId 发送者peerId
     * @param message 原始消息（字符串或对象）
     * @returns 标准化后的消息，解析失败返回null
     */
    static normalizeSocialNeedMessage(peerId, message) {
        try {
            let data;
            // 如果是字符串，尝试JSON解析
            if (typeof message === 'string') {
                try {
                    data = JSON.parse(message);
                }
                catch {
                    return null;
                }
            }
            else if (typeof message === 'object' && message !== null) {
                data = message;
            }
            else {
                return null;
            }
            // 提取content或payload中的social_need
            const content = data['content'];
            const payload = data['payload'];
            if (content &&
                typeof content === 'object' &&
                'social_need' in content) {
                // 新格式：{ content: { social_need: {...} } }
                const normalized = { ...data };
                if (!normalized['message_type']) {
                    normalized['message_type'] = 'social_need';
                }
                if (!normalized['sender_id']) {
                    normalized['sender_id'] = peerId;
                }
                return normalized;
            }
            // 检查是否是V2格式
            if (data['type'] !== 'social_need') {
                return null;
            }
            if (!payload || !payload.social_need) {
                return null;
            }
            // 构建标准化的V2格式消息
            const timestamp = typeof data['timestamp'] === 'number'
                ? data['timestamp']
                : Date.now();
            const messageId = data['message_id'] ||
                `sig_${crypto.randomUUID?.().slice(0, 16) || Math.random().toString(36).slice(2, 18)}`;
            const anonymousId = payload.anonymousId || payload.anonymous_id || peerId;
            return {
                from: anonymousId,
                fromPeer: peerId,
                type: 'social_need',
                payload: payload,
                timestamp: timestamp,
            };
        }
        catch (error) {
            console.error(`[WebRTC] 标准化社交需求消息失败: ${error}`);
            return null;
        }
    }
    // ========== 私有方法 ==========
    /**
     * 注册信令服务器事件处理器
     */
    registerSignalingHandlers() {
        // Offer 处理
        this.signalingClient.on('offer', async (data) => {
            await this.handleOffer(data);
        });
        // Answer 处理
        this.signalingClient.on('answer', async (data) => {
            await this.handleAnswer(data);
        });
        // ICE候选者处理
        this.signalingClient.on('ice-candidate', async (data) => {
            await this.handleCandidate(data);
        });
        // 广播消息处理
        this.signalingClient.on('broadcast', (data) => {
            this.handleBroadcast(data);
        });
        // 用户上下线处理
        this.signalingClient.on('user-connected', (data) => {
            console.log(`[WebRTC] 👤 用户上线: ${JSON.stringify(data)?.slice(0, 100)}`);
        });
        this.signalingClient.on('user-disconnected', (data) => {
            console.log(`[WebRTC] 👤 用户下线: ${JSON.stringify(data)?.slice(0, 100)}`);
        });
    }
    /**
     * 处理收到的Offer（预留接口）
     */
    async handleOffer(data) {
        console.log(`[WebRTC] 🔥 收到Offer from: ${data.from} / peer: ${data.fromPeer}`);
        // TODO: 完整WebRTC实现时，在这里创建RTCPeerConnection并设置远程描述
        // 当前简化实现：仅记录日志
    }
    /**
     * 处理收到的Answer（预留接口）
     */
    async handleAnswer(data) {
        console.log(`[WebRTC] 🔥 收到Answer from: ${data.from} / peer: ${data.fromPeer}`);
        // TODO: 完整WebRTC实现时，在这里设置远程描述并完成连接
    }
    /**
     * 处理ICE候选者（预留接口）
     */
    async handleCandidate(data) {
        // TODO: 完整WebRTC实现时，在这里添加ICE候选者
    }
    /**
     * 处理广播消息
     */
    handleBroadcast(data) {
        try {
            const fromUser = data.from;
            const fromPeer = data.fromPeer;
            const msgType = data.type;
            console.log(`[WebRTC] 📢 收到广播消息 from ${fromUser} (peer ${fromPeer}), type=${msgType}`);
            // 更新peer映射（如果提供了fromPeer）
            if (fromPeer && fromUser) {
                if (!this.peerStore.has(fromPeer)) {
                    this.peerStore.set(fromPeer, {
                        peerId: fromPeer,
                        userId: fromUser,
                        status: 'connected',
                        lastSeen: new Date().toISOString(),
                        metadata: {},
                    });
                    this.stats.peersCount = this.peerStore.size;
                }
            }
            // 触发对应类型的消息处理器
            const handler = this.messageHandlers.get(msgType) || this.messageHandlers.get('broadcast');
            if (handler) {
                try {
                    handler(fromUser, JSON.stringify(data));
                    console.log(`[WebRTC] ✅ 消息已分发到处理器: ${msgType}`);
                }
                catch (error) {
                    console.error(`[WebRTC] ❌ 消息处理器执行错误 (${msgType}): ${error}`);
                }
            }
            // 触发注册的广播回调
            if (this.broadcastCallbacks.length > 0) {
                for (const callback of this.broadcastCallbacks) {
                    try {
                        callback(fromUser, data);
                    }
                    catch (error) {
                        console.error(`[WebRTC] ❌ 广播回调执行错误: ${error}`);
                    }
                }
            }
            this.stats.messagesReceived++;
        }
        catch (error) {
            console.error(`[WebRTC] ❌ 处理广播消息失败: ${error}`);
            this.stats.errors++;
        }
    }
}
