/**
 * P2P 通信模块 - 统一导出入口
 * ==========================
 * 
 * 导出所有P2P通信相关的类、类型和接口
 * 包括：社交需求、信令通信、TURN凭证管理等功能
 * 便于微信插件主程序集成使用
 */

// 基础类型定义
export type {
  ConnectionState,
  PeerInfo,
  SocialNeed,
  BroadcastMessage,
  SocialNeedBroadcastPayload,
  SignalingBroadcastMessage,
  SignalingEventType,
  SDPMessage,
  ICECandidateMessage,
  ReceivedSocialNeedRecord,
  SocialNeedsJSONFile,
  MessageHandler,
  BroadcastCallback,
  ConnectionStateCallback,
  ErrorCallback,
  P2PClientConfig,
  BroadcastServiceConfig,
  ReceiverServiceConfig,
  WebRTCStats,
  BroadcastStats,
  ReceiverStats,
} from './types.js';

// TURN 凭证相关类型定义（新增）
export type {
  TURNCredentials,
  TURNAPIResponse,
  ICEServerConfig,
  TURNCredentialManagerStatus,
  TURNCredentialManagerConfig,
} from './types.js';

// 社交联系人管理相关类型（新增）
export type {
  ContactSource,
  ContactStatus,
  P2PConnectionStatusForContact,
  SocialContactProfile,
  SocialContact,
  SocialContactManagerConfig,
  ContactNotifierConfig,
  P2PSessionConfig,
  P2PSessionMessage,
  P2PSessionStats,
} from './types.js';

// 默认配置常量
export {
  DEFAULT_P2P_CONFIG,
  DEFAULT_BROADCAST_CONFIG,
  DEFAULT_RECEIVER_CONFIG,
  DEFAULT_PRODUCT_PROMOTION_RECEIVER_CONFIG, // 产品推广
  DEFAULT_TURN_CONFIG, // TURN凭证管理器
  DEFAULT_CONTACT_MANAGER_CONFIG, // 社交联系人管理器
  DEFAULT_CONTACT_NOTIFIER_CONFIG, // 推送通知服务
  DEFAULT_P2P_SESSION_CONFIG, // P2P会话配置
} from './types.js';

// 核心类
export { SignalingClient } from './signaling-client.js';
export { WebRTCClient } from './webrtc-client.js';
export { SocialNeedBroadcastService } from './broadcast.js';
export { SocialNeedReceiverService } from './receiver.js'; // 已扩展支持产品推广

// TURN 凭证管理器（新增）
export {
  createTURNCredentials, // 工厂函数
  TURNCredentialManager, // 管理器类
} from './turn-credential-manager.js';

// 社交联系人管理（新增）
export { SocialContactManager } from './contact-manager.js';

// 推送通知服务（新增）
export { ContactNotifier, type WeChatSenderInterface } from './contact-notifier.js';

// P2P会话管理（新增）
export { P2PSession, type MessageCallback as P2PMessageCallback, type StateChangeCallback as P2PStateChangeCallback } from './p2p-session.js';
export { P2PSessionManager, type P2PSessionManagerConfig } from './p2p-session-manager.js';

// ===== 安全模块（商用级）=====
export {
  SecurityLevel,
  ActionType,
  ThreatType,
  PermissionLevelType,
  PermissionType,
  CircuitState,
  AuditEventType,
  AuditEventSeverity,
  SecurityResultData,
  SecurityResult,
  ViolationRecord,
  SecurityContext,
  SecurityConfig,
  PeerPermissions,
  PermissionGrant,
  CircuitBreakerConfig,
  CircuitBreakerStats,
  AuditLogEntry,
} from './security/types.js';

export { DEFAULT_SECURITY_CONFIG, THREAT_LEVEL_MAP, LEVEL_ACTION_MAP } from './security/constants.js';

export { SecurityGateway, SecurityException } from './security/security-gateway.js';
export { SqlInjectionDetector } from './security/detectors/sql-injection.js';
export { XssDetector } from './security/detectors/xss-detector.js';
export { PathTraversalDetector } from './security/detectors/path-traversal.js';
export { PromptInjectionDetector } from './security/detectors/prompt-injection.js';
export { PermissionManager } from './security/permission-manager.js';
export { CircuitBreaker } from './security/circuit-breaker.js';
export { P2PSecurityManager } from './security/p2p-security-manager.js';

// ===== P2P对话模式管理（新增）=====
export {
  P2PChatMode,
  BroadcastIsolationMode,  // 新增导出
  type P2PChatModeInfo,
  type GatewayInterceptionResult,
} from './p2p-chat-mode-manager.js';
export { P2PChatModeManager } from './p2p-chat-mode-manager.js';

// ===== 广播消息安全管理（新增）=====
export {
  BroadcastSecurityConfig,
  BroadcastSecurityResult,
} from './broadcast-security.js';
export { BroadcastSecurityManager } from './broadcast-security.js';

