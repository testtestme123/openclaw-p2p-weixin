/**
 * Socket.IO 信令服务器客户端
 * ==========================
 *
 * 管理与信令服务器的连接、认证、房间管理、心跳保活
 * 参照 Python: webrtc_communication.py 的 socketio.AsyncClient 实现
 */
import { io } from 'socket.io-client';
/**
 * Socket.IO 信令客户端类
 */
export class SignalingClient {
    socket = null;
    config;
    connectionState = 'disconnected';
    eventHandlers = new Map();
    /** 重连状态管理 */
    reconnectAttempts = 0;
    currentReconnectDelay;
    reconnectTimer = null;
    heartbeatTimer = null;
    shouldStopReconnecting = false;
    /** 是否已加入房间 */
    joinedRoom = false;
    /** 是否已通过认证 */
    authenticated = false;
    constructor(config = {}) {
        this.config = {
            ...{
                signalingServerUrl: 'wss://jiademin2688.top/socket.io/',
                roomId: 'test_room_123',
                userId: '',
                autoReconnect: true,
                maxReconnectAttempts: -1,
                reconnectDelay: 2.0,
                maxReconnectDelay: 60.0,
                heartbeatInterval: 25,
            },
            ...config,
        };
        this.currentReconnectDelay = this.config.reconnectDelay;
    }
    /**
     * 连接到信令服务器
     * @returns 是否连接成功
     */
    async connect() {
        try {
            if (this.socket?.connected) {
                console.log('[Signaling] 已处于连接状态，复用现有连接');
                this.connectionState = 'connected';
                return true;
            }
            this.connectionState = 'connecting';
            this.shouldStopReconnecting = false;
            console.log(`[Signaling] 正在连接到信令服务器: ${this.config.signalingServerUrl}`);
            this.socket = io(this.config.signalingServerUrl, {
                transports: ['polling', 'websocket'],
                reconnection: false, // 禁用内置重连，使用自定义逻辑
                timeout: 10000,
            });
            this.setupSocketEventHandlers();
            // 等待连接成功（Promise包装）
            await new Promise((resolve, reject) => {
                const timeout = setTimeout(() => {
                    reject(new Error('连接超时'));
                }, 15000);
                this.socket.once('connect', () => {
                    clearTimeout(timeout);
                    resolve();
                });
                this.socket.once('connect_error', (err) => {
                    clearTimeout(timeout);
                    reject(err);
                });
            });
            this.connectionState = 'connected';
            this.reconnectAttempts = 0;
            this.currentReconnectDelay = this.config.reconnectDelay;
            // 自动加入房间和认证
            await this.joinRoom(this.config.roomId, this.config.userId);
            await this.authenticate(this.config.userId);
            // 启动心跳
            this.startHeartbeat();
            console.log('[Signaling] ✅ 成功连接到信令服务器');
            return true;
        }
        catch (error) {
            this.connectionState = 'disconnected';
            console.error(`[Signaling] ❌ 连接失败: ${error}`);
            if (this.config.autoReconnect && !this.shouldStopReconnecting) {
                this.startReconnectLoop();
            }
            return false;
        }
    }
    /**
     * 断开连接
     */
    async disconnect() {
        try {
            this.shouldStopReconnecting = true;
            // 停止心跳
            if (this.heartbeatTimer) {
                clearInterval(this.heartbeatTimer);
                this.heartbeatTimer = null;
            }
            // 取消重连定时器
            if (this.reconnectTimer) {
                clearTimeout(this.reconnectTimer);
                this.reconnectTimer = null;
            }
            if (this.socket) {
                this.socket.disconnect();
                this.socket = null;
            }
            this.connectionState = 'disconnected';
            this.joinedRoom = false;
            this.authenticated = false;
            console.log('[Signaling] 已断开连接');
        }
        catch (error) {
            console.error(`[Signaling] 断开连接时出错: ${error}`);
        }
    }
    /**
     * 加入房间
     */
    async joinRoom(roomId, userId) {
        if (!this.socket?.connected) {
            throw new Error('Socket未连接，无法加入房间');
        }
        if (this.joinedRoom) {
            console.log(`[Signaling] 已在房间中: ${roomId}`);
            return;
        }
        return new Promise((resolve, reject) => {
            console.log(`[Signaling] 📤 发送加入房间请求: roomId=${roomId}, userId=${userId}`);
            this.socket.emit('join-room', { roomId, userId }, (response) => {
                if (response instanceof Error) {
                    reject(response);
                }
                else {
                    this.joinedRoom = true;
                    console.log(`[Signaling] ✅ 成功加入房间: ${roomId}`);
                    resolve(response);
                }
            });
            // 超时处理
            setTimeout(() => {
                if (!this.joinedRoom) {
                    reject(new Error('加入房间超时'));
                }
            }, 5000);
        });
    }
    /**
     * 认证
     */
    async authenticate(userId) {
        if (!this.socket?.connected) {
            throw new Error('Socket未连接，无法认证');
        }
        return new Promise((resolve, reject) => {
            console.log(`[Signaling] 📤 发送认证请求: userId=${userId}`);
            this.socket.emit('authenticate', {
                userId,
                token: 'optional_token'
            }, (response) => {
                if (response instanceof Error) {
                    reject(response);
                }
                else {
                    this.authenticated = true;
                    console.log(`[Signaling] ✅ 认证成功: ${userId}`);
                    resolve(response);
                }
            });
            // 超时处理
            setTimeout(() => {
                if (!this.authenticated) {
                    reject(new Error('认证超时'));
                }
            }, 5000);
        });
    }
    /**
     * 发送事件到服务器
     */
    emit(event, data) {
        if (!this.socket?.connected) {
            console.warn(`[Signaling] ⚠️ 未连接，无法发送事件: ${event}`);
            return;
        }
        try {
            this.socket.emit(event, data);
            console.log(`[Signaling] 📤 发送事件: ${event}`);
        }
        catch (error) {
            console.error(`[Signaling] ❌ 发送事件失败 (${event}): ${error}`);
        }
    }
    /**
     * 注册事件监听器
     */
    on(event, handler) {
        if (!this.eventHandlers.has(event)) {
            this.eventHandlers.set(event, new Set());
        }
        this.eventHandlers.get(event).add(handler);
    }
    /**
     * 移除事件监听器
     */
    off(event, handler) {
        if (handler) {
            this.eventHandlers.get(event)?.delete(handler);
        }
        else {
            this.eventHandlers.delete(event);
        }
    }
    /**
     * 获取连接状态
     */
    getConnectionState() {
        return this.connectionState;
    }
    /**
     * 是否已连接
     */
    isConnected() {
        return this.connectionState === 'connected' && this.socket?.connected === true;
    }
    /**
     * 是否已认证
     */
    isAuthenticated() {
        return this.authenticated;
    }
    // ========== 私有方法 ==========
    /**
     * 设置Socket.IO事件处理器
     */
    setupSocketEventHandlers() {
        if (!this.socket)
            return;
        // 连接成功
        this.socket.on('connect', () => {
            console.log('[Signaling] 🟢 connected 事件触发');
            this.connectionState = 'connected';
            this.reconnectAttempts = 0;
            this.currentReconnectDelay = this.config.reconnectDelay;
            this.invokeHandlers('connect');
        });
        // 连接断开
        this.socket.on('disconnect', (reason) => {
            console.log(`[Signaling] 🔴 disconnect 事件: ${reason}`);
            const prevState = this.connectionState;
            this.connectionState = 'disconnected';
            this.joinedRoom = false;
            this.authenticated = false;
            this.invokeHandlers('disconnect');
            if (this.config.autoReconnect && !this.shouldStopReconnecting) {
                this.startReconnectLoop();
            }
        });
        // 连接错误
        this.socket.on('connect_error', (error) => {
            console.error(`[Signaling] ❌ connect_error: ${error.message}`);
            this.connectionState = 'disconnected';
            this.invokeHandlers('connect_error', error);
            if (this.config.autoReconnect && !this.shouldStopReconnecting) {
                this.startReconnectLoop();
            }
        });
        // Ping/Pong 心跳
        this.socket.on('ping', () => {
            this.emit('pong');
        });
        this.socket.on('pong', () => {
            // 心跳正常
        });
        // 认证结果
        this.socket.on('authenticated', (data) => {
            console.log(`[Signaling] ✅ 认证成功: ${JSON.stringify(data)}`);
            this.authenticated = true;
            this.invokeHandlers('authenticated', data);
        });
        this.socket.on('authenticate_error', (data) => {
            console.error(`[Signaling] ❌ 认证失败: ${data}`);
            this.authenticated = false;
            this.invokeHandlers('authenticate_error', data);
        });
        // 房间相关事件
        this.socket.on('room-users', (data) => {
            console.log(`[Signaling] 📋 房间用户列表: ${JSON.stringify(data)}`);
            this.invokeHandlers('room-users', data);
        });
        this.socket.on('room-peers', (data) => {
            console.log(`[Signaling] 📋 房间peer列表: ${JSON.stringify(data)?.slice(0, 200)}...`);
            this.invokeHandlers('room-peers', data);
        });
        // 用户上下线
        this.socket.on('user-connected', (data) => {
            console.log(`[Signaling] 👤 用户上线: ${typeof data === 'object' ? JSON.stringify(data) : data}`);
            this.invokeHandlers('user-connected', data);
        });
        this.socket.on('user-disconnected', (data) => {
            console.log(`[Signaling] 👤 用户下线: ${typeof data === 'object' ? JSON.stringify(data) : data}`);
            this.invokeHandlers('user-disconnected', data);
        });
        // WebRTC信令事件
        this.socket.on('offer', (data) => {
            console.log(`[Signaling] 📩 收到Offer`);
            this.invokeHandlers('offer', data);
        });
        this.socket.on('answer', (data) => {
            console.log(`[Signaling] 📩 收到Answer`);
            this.invokeHandlers('answer', data);
        });
        this.socket.on('ice-candidate', (data) => {
            this.invokeHandlers('ice-candidate', data);
        });
        // 广播消息
        this.socket.on('broadcast', (data) => {
            console.log(`[Signaling] 📢 收到广播消息: type=${data?.type}, from=${data?.from}`);
            this.invokeHandlers('broadcast', data);
        });
    }
    /**
     * 触发注册的事件处理器
     */
    invokeHandlers(event, ...args) {
        const handlers = this.eventHandlers.get(event);
        if (handlers) {
            handlers.forEach((handler) => {
                try {
                    handler(...args);
                }
                catch (error) {
                    console.error(`[Signaling] 事件处理器错误 (${event}): ${error}`);
                }
            });
        }
    }
    /**
     * 启动心跳循环
     */
    startHeartbeat() {
        if (this.heartbeatTimer) {
            clearInterval(this.heartbeatTimer);
        }
        this.heartbeatTimer = setInterval(() => {
            if (this.socket?.connected) {
                this.emit('ping');
            }
        }, this.config.heartbeatInterval * 1000);
        console.log(`[Signaling] 💓 心跳已启动 (间隔: ${this.config.heartbeatInterval}秒)`);
    }
    /**
     * 启动自动重连循环
     */
    startReconnectLoop() {
        if (this.shouldStopReconnecting) {
            return;
        }
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
        }
        // 检查是否超过最大重试次数
        if (this.config.maxReconnectAttempts >= 0 &&
            this.reconnectAttempts >= this.config.maxReconnectAttempts) {
            console.warn(`[Signaling] ⛔ 达到最大重试次数 (${this.config.maxReconnectAttempts})，停止重连`);
            return;
        }
        this.reconnectAttempts++;
        const delay = Math.min(this.currentReconnectDelay, this.config.maxReconnectDelay);
        console.log(`[Signaling] 🔄 自动重连 (第${this.reconnectAttempts}次, ${delay.toFixed(1)}秒后)...`);
        this.reconnectTimer = setTimeout(async () => {
            try {
                const success = await this.connect();
                if (success) {
                    console.log(`[Signaling] ✅ 自动重连成功 (第${this.reconnectAttempts}次尝试)`);
                }
                else {
                    // 指数退避
                    this.currentReconnectDelay = Math.min(this.currentReconnectDelay * 2, this.config.maxReconnectDelay);
                    // 继续重连
                    if (!this.shouldStopReconnecting) {
                        this.startReconnectLoop();
                    }
                }
            }
            catch (error) {
                console.error(`[Signaling] 重连异常: ${error}`);
                if (!this.shouldStopReconnecting) {
                    this.startReconnectLoop();
                }
            }
        }, delay * 1000);
    }
}
