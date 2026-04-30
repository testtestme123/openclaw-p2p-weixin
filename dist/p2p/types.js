/**
 * P2P 通信模块类型定义
 * ====================
 *
 * 基于Python参考实现的TypeScript类型系统：
 * - webrtc_communication.py: WebRTC通信管理器
 * - social_need_broadcast_service_v2.py: 社交需求广播服务
 * - social_network_heartbeat_service.py: 社交网络心跳服务
 */
/** 默认P2P客户端配置 */
export const DEFAULT_P2P_CONFIG = {
    signalingServerUrl: 'wss://jiademin2688.top/socket.io/',
    roomId: 'test_room_123',
    userId: '',
    autoReconnect: true,
    maxReconnectAttempts: -1,
    reconnectDelay: 2.0,
    maxReconnectDelay: 60.0,
    heartbeatInterval: 25,
};
/** 默认广播服务配置 */
export const DEFAULT_BROADCAST_CONFIG = {
    broadcastInterval: 30 * 60 * 1000, // 30分钟
};
/** 默认接收服务配置 */
export const DEFAULT_RECEIVER_CONFIG = {
    checkInterval: 30 * 60 * 1000, // 30分钟
    maxCacheSize: 1000,
    cacheTTL: 3600 * 1000, // 1小时
};
/** 默认TURN凭证管理器配置 */
export const DEFAULT_TURN_CONFIG = {
    apiUrl: 'https://jiademin2688.top/api/v8/ai-partner/get-turn-credentials',
    stunServers: [
        'stun:stun.l.google.com:19302',
        'stun:stun1.l.google.com:19302',
        'stun:turn.jiademin2688.top:3478', // 自定义STUN
    ],
    turnUrls: [
        'turn:turn.jiademin2688.top:3478?transport=udp', // UDP中继
        'turns:turn.jiademin2688.top:5349?transport=tcp', // TLS+TCP中继
    ],
    cacheTtl: 300, // 内部缓存5分钟
    minFetchInterval: 10, // 最小间隔10秒
    connectTimeout: 5000, // 连接超时5秒
    totalTimeout: 10000, // 总超时10秒
    refreshBeforeExpiry: 60, // 提前60秒刷新
    fallbackSecret: process.env.TURN_SHARED_SECRET || 'local-dev-secret-key-2024',
    fallbackTtl: 3600, // 回退凭证有效期1小时
};
/** 默认联系人管理器配置 */
export const DEFAULT_CONTACT_MANAGER_CONFIG = {
    storageDir: './data/social-contacts',
    maxContacts: 1000,
    autoCleanupDays: 90, // 90天后自动清理未联系的联系人
};
/** 默认推送通知配置 */
export const DEFAULT_CONTACT_NOTIFIER_CONFIG = {
    notifyInterval: 60 * 60 * 1000, // 1小时
    maxContactsPerPush: 5,
    pushOnlyNew: true,
    activeHours: { start: 9, end: 22 }, // 9:00-22:00
};
/** 默认P2P会话配置 */
export const DEFAULT_P2P_SESSION_CONFIG = {
    sessionTimeout: 30 * 60 * 1000, // 30分钟
    autoReconnect: true,
    heartbeatInterval: 30 * 1000, // 30秒
    maxMessageHistory: 100,
};
