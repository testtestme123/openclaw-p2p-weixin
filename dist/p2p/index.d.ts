/**
 * P2P 通信模块 - 统一导出入口
 * ==========================
 *
 * 导出所有P2P通信相关的类、类型和接口
 * 包括：社交需求、产品推广、信令通信、TURN凭证管理等功能
 * 便于微信插件主程序集成使用
 */
export type { ConnectionState, PeerInfo, SocialNeed, BroadcastMessage, SocialNeedBroadcastPayload, SignalingBroadcastMessage, SignalingEventType, SDPMessage, ICECandidateMessage, ReceivedSocialNeedRecord, SocialNeedsJSONFile, MessageHandler, BroadcastCallback, ConnectionStateCallback, ErrorCallback, P2PClientConfig, BroadcastServiceConfig, ReceiverServiceConfig, WebRTCStats, BroadcastStats, ReceiverStats, } from './types.js';
export type { ProductPromotion, ContactInfo, ProductMetadata, ProductPromotionBroadcastPayload, ReceivedProductPromotionRecord, ProductPromotionsJSONFile, ProductPromotionReceiverConfig, ProductPromotionReceiverStats, } from './types.js';
export type { TURNCredentials, TURNAPIResponse, ICEServerConfig, TURNCredentialManagerStatus, TURNCredentialManagerConfig, } from './types.js';
export type { ContactSource, ContactStatus, P2PConnectionStatusForContact, SocialContactProfile, SocialContact, SocialContactManagerConfig, ContactNotifierConfig, P2PSessionConfig, P2PSessionMessage, P2PSessionStats, } from './types.js';
export { DEFAULT_P2P_CONFIG, DEFAULT_BROADCAST_CONFIG, DEFAULT_RECEIVER_CONFIG, DEFAULT_PRODUCT_PROMOTION_RECEIVER_CONFIG, // 产品推广
DEFAULT_TURN_CONFIG, // TURN凭证管理器
DEFAULT_CONTACT_MANAGER_CONFIG, // 社交联系人管理器
DEFAULT_CONTACT_NOTIFIER_CONFIG, // 推送通知服务
DEFAULT_P2P_SESSION_CONFIG, } from './types.js';
export { SignalingClient } from './signaling-client.js';
export { WebRTCClient } from './webrtc-client.js';
export { SocialNeedBroadcastService } from './broadcast.js';
export { SocialNeedReceiverService } from './receiver.js';
export { createTURNCredentials, // 工厂函数
TURNCredentialManager, } from './turn-credential-manager.js';
export { SocialContactManager } from './contact-manager.js';
export { ContactNotifier, type WeChatSenderInterface } from './contact-notifier.js';
export { P2PSession, type MessageCallback as P2PMessageCallback, type StateChangeCallback as P2PStateChangeCallback } from './p2p-session.js';
export { P2PSessionManager, type P2PSessionManagerConfig } from './p2p-session-manager.js';
export { SecurityLevel, ActionType, ThreatType, PermissionLevelType, PermissionType, CircuitState, AuditEventType, AuditEventSeverity, SecurityResultData, SecurityResult, ViolationRecord, SecurityContext, SecurityConfig, PeerPermissions, PermissionGrant, CircuitBreakerConfig, CircuitBreakerStats, AuditLogEntry, } from './security/types.js';
export { DEFAULT_SECURITY_CONFIG, THREAT_LEVEL_MAP, LEVEL_ACTION_MAP } from './security/constants.js';
export { SecurityGateway, SecurityException } from './security/security-gateway.js';
export { SqlInjectionDetector } from './security/detectors/sql-injection.js';
export { XssDetector } from './security/detectors/xss-detector.js';
export { PathTraversalDetector } from './security/detectors/path-traversal.js';
export { PromptInjectionDetector } from './security/detectors/prompt-injection.js';
export { PermissionManager } from './security/permission-manager.js';
export { CircuitBreaker } from './security/circuit-breaker.js';
export { P2PSecurityManager } from './security/p2p-security-manager.js';
export { P2PChatMode, BroadcastIsolationMode, // 新增导出
type P2PChatModeInfo, type GatewayInterceptionResult, } from './p2p-chat-mode-manager.js';
export { P2PChatModeManager } from './p2p-chat-mode-manager.js';
export { BroadcastSecurityConfig, BroadcastSecurityResult, } from './broadcast-security.js';
export { BroadcastSecurityManager } from './broadcast-security.js';
//# sourceMappingURL=index.d.ts.map