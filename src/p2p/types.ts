/**
 * P2P 通信模块类型定义
 * ====================
 * 
 * 基于Python参考实现的TypeScript类型系统：
 * - webrtc_communication.py: WebRTC通信管理器
 * - social_need_broadcast_service_v2.py: 社交需求广播服务
 * - social_network_heartbeat_service.py: 社交网络心跳服务
 */

// ==================== 基础类型 ====================

/** 连接状态枚举 */
export type ConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting';

/** 对等节点信息 */
export interface PeerInfo {
  /** 节点ID（信令服务器分配的socket.id） */
  peerId: string;
  /** 用户ID */
  userId?: string;
  /** 连接状态 */
  status: ConnectionState;
  /** 最后活跃时间（ISO格式） */
  lastSeen: string;
  /** 元数据 */
  metadata: Record<string, unknown>;
}

// ==================== 社交需求相关类型 ====================

/** 社交需求数据模型 */
export interface SocialNeed {
  /** 需求ID */
  needId: string;
  /** 需求类型 (friendship/mentorship/collaboration/etc) */
  needType: string;
  /** 需求描述 */
  description: string;
  /** 专业领域标签 */
  expertiseAreas: string[];
  /** 兴趣爱好 */
  interests: string[];
  /** 交互风格 */
  interactionStyle?: string;
  /** 创建时间（ISO格式） */
  createdAt: string;
}

/** 广播消息模型 */
export interface BroadcastMessage {
  /** 消息ID */
  messageId: string;
  /** 发送者匿名ID */
  senderAnonymousId: string;
  /** 社交需求数据 */
  socialNeed: SocialNeed;
  /** 协议版本 */
  version: string;
  /** 操作类型 */
  action: 'broadcast';
  /** 隐私级别 */
  privacyLevel: string;
  /** 时间戳（ISO格式） */
  timestamp: string;
}

/** V2格式的广播载荷（对应Python的broadcast_content） */
export interface SocialNeedBroadcastPayload {
  /** 社交需求数据 */
  socialNeed: Omit<SocialNeed, 'createdAt'> & { created_at?: string };
  /** 匿名ID */
  anonymousId: string;
  /** 协议版本 */
  version: string;
  /** 隐私级别 */
  privacyLevel: string;
}

// ==================== 信令消息类型 ====================

/** 信令服务器发送的广播消息格式 */
export interface SignalingBroadcastMessage {
  /** 发送者userId */
  from: string;
  /** 发送者peerId */
  fromPeer?: string;
  /** 消息类型 */
  type: string;
  /** 消息载荷 */
  payload: SocialNeedBroadcastPayload;
  /** Unix时间戳（毫秒） */
  timestamp: number;
}

/** 信令事件类型 */
export type SignalingEventType =
  | 'connect'
  | 'disconnect'
  | 'connect_error'
  | 'room-users'
  | 'room-peers'
  | 'user-connected'
  | 'user-disconnected'
  | 'offer'
  | 'answer'
  | 'ice-candidate'
  | 'broadcast'
  | 'ping'
  | 'pong'
  | 'authenticated'
  | 'authenticate_error';

/** Offer/Answer消息格式（SDP交换） */
export interface SDPMessage {
  from?: string;
  fromPeer?: string;
  offer?: string;
  answer?: string;
  targetPeerId?: string;
  targetUserId?: string;
}

/** ICE候选者消息格式 */
export interface ICECandidateMessage {
  from?: string;
  fromPeer?: string;
  candidate: RTCIceCandidateInit;
  targetPeerId?: string;
  targetUserId?: string;
}

// ==================== 接收到的社交需求存储格式 ====================

/** 存储到本地JSON的社交需求记录 */
export interface ReceivedSocialNeedRecord {
  /** 消息ID */
  messageId: string;
  /** 发送者ID */
  senderId: string;
  /** 发送者名称 */
  senderName: string;
  /** 接收时间（ISO格式） */
  receivedAt: string;
  /** 标准化的社交需求数据 */
  socialNeed: SocialNeed;
  /** 原始消息 */
  rawMessage: SignalingBroadcastMessage;
  /** 是否已处理 */
  processed: boolean;
}

/** JSON存储文件结构 */
export interface SocialNeedsJSONFile {
  /** 文件日期 */
  date: string;
  /** 记录列表 */
  records: ReceivedSocialNeedRecord[];
  /** 总记录数 */
  totalRecords: number;
}

// ==================== 回调函数类型 ====================

/** 消息处理回调 */
export type MessageHandler = (
  peerId: string,
  message: unknown
) => Promise<void> | void;

/** 广播消息回调 */
export type BroadcastCallback = (
  fromUserId: string,
  data: SignalingBroadcastMessage
) => Promise<void> | void;

/** 连接状态变化回调 */
export type ConnectionStateCallback = (
  state: ConnectionState,
  prevState?: ConnectionState
) => void;

/** 错误处理回调 */
export type ErrorCallback = (error: Error, context?: string) => void;

// ==================== 配置接口 ====================

/** P2P客户端配置 */
export interface P2PClientConfig {
  /** 信令服务器URL */
  signalingServerUrl: string;
  /** 房间ID */
  roomId: string;
  /** 用户ID */
  userId: string;
  /** 是否启用自动重连 */
  autoReconnect: boolean;
  /** 最大重连次数 (-1表示无限) */
  maxReconnectAttempts: number;
  /** 初始重连延迟(秒) */
  reconnectDelay: number;
  /** 最大重连延迟(秒) */
  maxReconnectDelay: number;
  /** 心跳间隔(秒) */
  heartbeatInterval: number;
}

/** 默认P2P客户端配置 */
export const DEFAULT_P2P_CONFIG: P2PClientConfig = {
  signalingServerUrl: 'wss://jiademin2688.top',
  roomId: 'test_room_123',
  userId: '',
  autoReconnect: true,
  maxReconnectAttempts: -1,
  reconnectDelay: 2.0,
  maxReconnectDelay: 60.0,
  heartbeatInterval: 25,
};

/** 广播服务配置 */
export interface BroadcastServiceConfig {
  /** 广播间隔(毫秒)，默认30分钟 */
  broadcastInterval: number;
  /** 社交需求数据源提供者 */
  needsProvider: () => Promise<SocialNeed[]>;
}

/** 默认广播服务配置 */
export const DEFAULT_BROADCAST_CONFIG: Partial<BroadcastServiceConfig> = {
  broadcastInterval: 30 * 60 * 1000, // 30分钟
};

/** 接收服务配置 */
export interface ReceiverServiceConfig {
  /** 检查间隔(毫秒)，默认30分钟 */
  checkInterval: number;
  /** 存储目录路径 */
  storageDir: string;
  /** 最大缓存消息数 */
  maxCacheSize: number;
  /** 缓存过期时间(毫秒)，默认1小时 */
  cacheTTL: number;
}

/** 默认接收服务配置 */
export const DEFAULT_RECEIVER_CONFIG: Partial<ReceiverServiceConfig> = {
  checkInterval: 30 * 60 * 1000, // 30分钟
  maxCacheSize: 1000,
  cacheTTL: 3600 * 1000, // 1小时
};

// ==================== 统计信息类型 ====================

/** WebRTC客户端统计信息 */
export interface WebRTCStats {
  connectionState: ConnectionState;
  isConnected: boolean;
  peersCount: number;
  messagesSent: number;
  messagesReceived: number;
  broadcastCount: number;
  errors: number;
}

/** 广播服务统计信息 */
export interface BroadcastStats {
  messagesBroadcast: number;
  errors: number;
  webrtcBroadcasts: number;
  signalingFallback: number;
  /** 被安全检查阻止的消息数（新增） */
  securityBlocked?: number;
}

/** 接收服务统计信息 */
export interface ReceiverStats {
  messagesReceived: number;
  messagesProcessed: number;
  errors: number;
  cacheSize: number;
  /** 被安全检查阻止的消息数（新增） */
  securityBlocked?: number;
}

// ==================== 产品推广相关类型 ====================

// ==================== TURN 凭证相关类型 ====================

/**
 * TURN 服务器临时凭证
 * 参照 Python: TURNCredentials dataclass
 */
export interface TURNCredentials {
  /** 用户名（通常包含时间戳） */
  username: string;
  /** 密码（HMAC-SHA1签名生成） */
  password: string;
  /** 凭证有效期（秒），默认3600 */
  ttl?: number;
  /** 过期时间（Unix时间戳，秒） */
  expiry?: number;
  /** 获取时间（Unix时间戳，秒） */
  obtainedAt?: number;

  /**
   * 检查凭证是否已过期（提前60秒刷新）
   */
  isExpired(): boolean;

  /**
   * 返回剩余有效时间（秒）
   */
  remainingSeconds(): number;
}

/**
 * TURN API 响应数据格式
 * 参照 Python: fetch_credentials() 的响应解析
 */
export interface TURNAPIResponse {
  /** 用户名 */
  username: string;
  /** 密码 */
  password: string;
  /** 有效期（秒） */
  ttl?: number;
  /** 过期时间戳 */
  expiry?: number;
}

/**
 * ICE 服务器配置项
 * 对应 WebRTC RTCIceServer 接口
 */
export interface ICEServerConfig {
  /** STUN/TURN 服务器URL列表 */
  urls: string | string[];
  /** 用户名（仅TURN需要） */
  username?: string;
  /** 凭证密码（仅TURN需要） */
  credential?: string;
  /** 凭证类型（默认 "password"） */
  credentialType?: 'password';
}

/**
 * TURN 凭证管理器状态信息
 * 参照 Python: get_status() 返回值
 */
export interface TURNCredentialManagerStatus {
  /** 是否有可用凭证 */
  hasCredentials: boolean;
  /** 是否已过期 */
  isExpired: boolean;
  /** 剩余有效时间（秒） */
  remainingSeconds: number;
  /** 获取次数统计 */
  fetchCount: number;
  /** 最后获取时间 (ISO格式) */
  lastFetchTime: string;
  /** API端点URL */
  apiUrl: string;
  /** 内部缓存TTL（秒） */
  cacheTtl: number;
  /** 当前使用模式：api | fallback | none */
  mode: 'api' | 'fallback' | 'none';
}

/**
 * TURN 凭证管理器配置
 */
export interface TURNCredentialManagerConfig {
  /** TURN凭证API端点URL */
  apiUrl: string;
  /** 默认STUN服务器列表 */
  stunServers: string[];
  /** 默认TURN服务器列表 */
  turnUrls: string[];
  /** 内部缓存TTL（秒），小于TURN凭证TTL */
  cacheTtl: number;
  /** 最小请求间隔（秒），防止频繁调用 */
  minFetchInterval: number;
  /** HTTP连接超时（毫秒） */
  connectTimeout: number;
  /** HTTP总超时（毫秒） */
  totalTimeout: number;
  /** 提前刷新时间（秒），在过期前多久刷新 */
  refreshBeforeExpiry: number;
  /** 回退模式的共享密钥（用于HMAC-SHA1签名） */
  fallbackSecret: string;
  /** 回退模式凭证有效期（秒） */
  fallbackTtl: number;
}

/** 默认TURN凭证管理器配置 */
export const DEFAULT_TURN_CONFIG: TURNCredentialManagerConfig = {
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

// ==================== 社交联系人管理相关类型 ====================

/**
 * 联系人来源类型
 */
export type ContactSource = 'social_need' | 'product_promotion' | 'manual_add';

/**
 * 联系人状态枚举
 */
export type ContactStatus = 'new' | 'contacted' | 'blocked' | 'favorite';

/**
 * P2P连接状态（用于联系人在线状态）
 */
export type P2PConnectionStatusForContact = 'disconnected' | 'connecting' | 'connected' | 'offline';

/**
 * 社交联系人基本信息
 */
export interface SocialContactProfile {
  /** 显示名称（可匿名） */
  displayName?: string;
  /** 匿名ID (来自广播消息的 anonymous_id) */
  anonymousId?: string;
  /** 信令服务器分配的peerId */
  peerId?: string;
  /** 真实用户ID（如果有，来自信令服务器的userId） */
  userId?: string;
  /** 头像URL（可选） */
  avatarUrl?: string;
}

/**
 * 社交联系人完整数据模型
 * 整合了社交需求和产品推广信息
 */
export interface SocialContact {
  /** 唯一标识符 (优先使用 need_id 或 product_id，否则生成UUID) */
  contactId: string;

  /** 来源类型 */
  source: ContactSource;

  /** 联系人基本信息 */
  profile: SocialContactProfile;

  /** 社交需求详情（如果来源是 social_need） */
  socialNeed?: SocialNeed;

  /** 产品推广详情（如果来源是 product_promotion） */
  productPromotion?: ProductPromotion;

  /** 联系方式信息（产品推广场景） */
  contactInfo?: ContactInfo;

  /** 元数据（产品推广场景） */
  metadata?: ProductMetadata;

  /** 联系状态 */
  status: ContactStatus;

  /** 添加时间 (ISO格式) */
  addedAt: string;

  /** 最后联系时间 (ISO格式) */
  lastContactedAt?: string;

  /** P2P连接状态 */
  p2pConnectionStatus: P2PConnectionStatusForContact;

  /** 备注/标签（用户自定义） */
  notes?: string;

  /** 原始消息（用于调试和追溯） */
  rawMessage?: Record<string, unknown>;
}

/**
 * 社交联系人管理器配置
 */
export interface SocialContactManagerConfig {
  /** 存储目录路径 */
  storageDir: string;
  /** 最大联系人数量限制 */
  maxContacts?: number;
  /** 自动清理过期联系人的天数 */
  autoCleanupDays?: number;
}

/** 默认联系人管理器配置 */
export const DEFAULT_CONTACT_MANAGER_CONFIG: SocialContactManagerConfig = {
  storageDir: './data/social-contacts',
  maxContacts: 1000,
  autoCleanupDays: 90, // 90天后自动清理未联系的联系人
};

/**
 * 社交联系人推送通知服务配置
 */
export interface ContactNotifierConfig {
  /** 推送间隔（毫秒），默认1小时 */
  notifyInterval: number;
  /** 每次最大推送数量 */
  maxContactsPerPush: number;
  /** 是否只推送新联系人（status='new'） */
  pushOnlyNew: boolean;
  /** 推送时间窗口（可选，如只在9:00-22:00推送） */
  activeHours?: { start: number; end: number };
  /** 推送消息模板（支持自定义格式） */
  messageTemplate?: string;
}

/** 默认推送通知配置 */
export const DEFAULT_CONTACT_NOTIFIER_CONFIG: Partial<ContactNotifierConfig> = {
  notifyInterval: 60 * 60 * 1000, // 1小时
  maxContactsPerPush: 5,
  pushOnlyNew: true,
  activeHours: { start: 9, end: 22 }, // 9:00-22:00
};

/**
 * P2P会话配置
 */
export interface P2PSessionConfig {
  /** 会话超时时间（毫秒），默认30分钟 */
  sessionTimeout: number;
  /** 是否自动重连 */
  autoReconnect: boolean;
  /** 心跳间隔（毫秒），用于保持连接活跃 */
  heartbeatInterval: number;
  /** 消息历史记录最大条数 */
  maxMessageHistory: number;
}

/** 默认P2P会话配置 */
export const DEFAULT_P2P_SESSION_CONFIG: P2PSessionConfig = {
  sessionTimeout: 30 * 60 * 1000, // 30分钟
  autoReconnect: true,
  heartbeatInterval: 30 * 1000, // 30秒
  maxMessageHistory: 100,
};

/**
 * P2P会话消息记录
 */
export interface P2PSessionMessage {
  /** 消息唯一ID */
  messageId: string;
  /** 发送方 ('local' | 'remote') */
  direction: 'outgoing' | 'incoming';
  /** 消息内容 */
  content: string;
  /** 消息类型 ('text' | 'file' | 'image') */
  messageType: 'text' | 'file' | 'image';
  /** 时间戳 (ISO格式) */
  timestamp: string;
  /** 是否已读 */
  isRead: boolean;
}

/**
 * P2P会话统计信息
 */
export interface P2PSessionStats {
  /** 会话ID */
  sessionId: string;
  /** 目标联系人ID */
  targetContactId: string;
  /** 会话开始时间 */
  startedAt: string;
  /** 最后活动时间 */
  lastActivityAt: string;
  /** 连接状态 */
  connectionState: ConnectionState;
  /** 发送消息数 */
  messagesSent: number;
  /** 接收消息数 */
  messagesReceived: number;
  /** 错误数 */
  errors: number;
  /** 会话持续时间（秒） */
  durationSeconds: number;
}
