/**
 * P2P 通信安全类型定义
 * ===================
 * 
 * 商用级安全系统的核心类型
 */

/**
 * 安全等级（从高到低）
 */
export enum SecurityLevel {
  CRITICAL = 0,  // 严重 - 立即阻断
  HIGH = 1,      // 高危 - 需要确认
  MEDIUM = 2,    // 中危 - 记录并监控
  LOW = 3,       // 低危 - 自动通过
  SAFE = 4,      // 安全 - 无风险
}

/**
 * 处理动作类型
 */
export enum ActionType {
  BLOCK = 'block',           // 阻断
  ALLOW = 'allow',           // 允许
  CONFIRM = 'confirm',       // 需要确认
  LOG = 'log',              // 仅记录
  QUARANTINE = 'quarantine', // 隔离
}

/**
 * 威胁类型枚举
 */
export enum ThreatType {
  MALICIOUS_CODE = 'malicious_code',      // 恶意代码
  SQL_INJECTION = 'sql_injection',        // SQL注入
  XSS = 'xss',                            // 跨站脚本
  PATH_TRAVERSAL = 'path_traversal',      // 路径遍历
  COMMAND_INJECTION = 'command_injection', // 命令注入
  PROMPT_INJECTION = 'prompt_injection',   // AI提示注入（新增）
  OVERSIZED = 'oversized',                // 超大数据
  INVALID_FORMAT = 'invalid_format',      // 格式错误
  RATE_LIMIT = 'rate_limit',              // 频率限制
  UNAUTHORIZED = 'unauthorized',          // 未授权
  SUSPICIOUS = 'suspicious',              // 可疑行为
}

/**
 * 安全检查结果接口
 */
export interface SecurityResultData {
  /** 是否允许通过 */
  allowed: boolean;
  
  /** 处理动作 */
  action: ActionType;
  
  /** 安全等级 */
  level: SecurityLevel;
  
  /** 检测到的威胁类型（如果有） */
  threatType?: ThreatType;
  
  /** 拒绝原因 */
  reason?: string;
  
  /** 清理后的安全参数 */
  sanitizedParams?: Record<string, unknown>;
  
  /** 是否需要用户确认（高危操作） */
  requiresConfirmation?: boolean;
  
  /** 确认提示信息 */
  confirmationPrompt?: string;

  /** 检查时间戳 */
  timestamp?: string;
}

/**
 * SecurityResult 工厂方法类
 */
export class SecurityResult {
  static allow(sanitizedParams?: Record<string, unknown>, reason?: string): SecurityResultData {
    return {
      allowed: true,
      action: ActionType.ALLOW,
      level: SecurityLevel.SAFE,
      sanitizedParams,
      reason,
      timestamp: new Date().toISOString(),
    };
  }

  static blocked(reason: string, threatType?: ThreatType, level: SecurityLevel = SecurityLevel.CRITICAL): SecurityResultData {
    return {
      allowed: false,
      action: ActionType.BLOCK,
      level,
      threatType,
      reason,
      timestamp: new Date().toISOString(),
    };
  }

  static confirm(prompt: string, params?: Record<string, unknown>, level: SecurityLevel = SecurityLevel.HIGH): SecurityResultData {
    return {
      allowed: true,
      action: ActionType.CONFIRM,
      level,
      requiresConfirmation: true,
      confirmationPrompt: prompt,
      sanitizedParams: params,
      timestamp: new Date().toISOString(),
    };
  }

  static logOnly(reason: string, level: SecurityLevel = SecurityLevel.MEDIUM): SecurityResultData {
    return {
      allowed: true,
      action: ActionType.LOG,
      level,
      reason,
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * 违规记录接口
 */
export interface ViolationRecord {
  peerId: string;
  reason: string;
  threatType: ThreatType;
  timestamp: string;
  count: number;
}

/**
 * 安全上下文信息
 */
export interface SecurityContext {
  sourceIP?: string;
  userAgent?: string;
  sessionId?: string;
  metadata?: Record<string, unknown>;
}

/**
 * 安全配置接口
 */
export interface SecurityConfig {
  /** 消息大小限制 (bytes) */
  maxMessageSize: number;
  
  /** 最大文本长度 */
  maxTextLength: number;
  
  /** 最大元数据大小 (bytes) */
  maxMetadataSize: number;
  
  /** 违规阈值（触发熔断的违规次数） */
  violationLimit: number;
  
  /** 熔断冷却时间（秒），默认2小时 */
  circuitBreakCooldownSeconds: number;
  
  /** 频率限制窗口（秒） */
  rateLimitWindowSeconds: number;
  
  /** 窗口内最大请求数 */
  rateLimitMaxRequests: number;
  
  /** 突发请求数 */
  rateLimitBurst: number;
  
  /** 审计日志保留天数 */
  auditLogRetentionDays: number;
  
  /** 审计日志批量写入大小 */
  auditLogBatchSize: number;
  
  /** 审计日志刷新间隔（秒） */
  auditLogFlushInterval: number;
  
  /** 默认权限等级 */
  defaultPermissionLevel: PermissionLevelType;
  
  /** 权限缓存时间（秒） */
  permissionCacheTTL: number;
  
  /** 危险关键词黑名单 */
  blockedKeywords: Set<string>;
  
  /** 允许的内容类型 */
  allowedContentTypes: Set<string>;
  
  /** 动作白名单 */
  allowedActions: Set<string>;
  
  /** 高危动作列表 */
  highRiskActions: Set<string>;
}

/**
 * 权限等级枚举
 */
export enum PermissionLevelType {
  NONE = 0,        // 无权限
  READ_ONLY = 1,   // 只读
  STANDARD = 2,    // 标准
  ELEVATED = 3,    // 提升
  ADMIN = 4,       // 管理员
}

/**
 * 权限类型枚举
 */
export enum PermissionType {
  SEND_MESSAGE = 'send_message',
  RECEIVE_MESSAGE = 'receive_message',
  INITIATE_CHAT = 'initiate_chat',
  NEGOTIATE = 'negotiate',
  ACCESS_RESOURCE = 'access_resource',
  EXECUTE_ACTION = 'execute_action',
  ADMIN_MANAGE = 'admin_manage',
}

/**
 * 权限授予记录
 */
export interface PermissionGrant {
  permissionType: PermissionType;
  level: PermissionLevelType;
  grantedBy: string;
  grantedAt: Date;
  expiresAt?: Date;
  conditions?: Record<string, unknown>;
  revoked: boolean;
  revokedAt?: Date;
  revokedBy?: string;
}

/**
 * 伙伴权限配置
 */
export interface PeerPermissions {
  peerId: string;
  defaultLevel: PermissionLevelType;
  permissions: Map<PermissionType, PermissionGrant>;
  trustScore: number;  // 0.0 - 1.0
  isBlocked: boolean;
  blockReason?: string;
  blockedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * 熔断器状态枚举
 */
export enum CircuitState {
  CLOSED = 'closed',       // 关闭 - 正常通行
  OPEN = 'open',           // 打开 - 熔断阻断
  HALF_OPEN = 'half_open', // 半开 - 测试恢复
}

/**
 * 熔断器配置
 */
export interface CircuitBreakerConfig {
  failureThreshold: number;    // 失败阈值
  successThreshold: number;    // 恢复成功阈值
  timeoutSeconds: number;      // 熔断超时(秒)
  halfOpenMaxCalls: number;    // 半开状态最大测试请求
  cooldownSeconds: number;     // 冷却时间(秒)
}

/**
 * 熔断器统计信息
 */
export interface CircuitBreakerStats {
  state: CircuitState;
  failureCount: number;
  successCount: number;
  lastFailureTime: Date | null;
  lastSuccessTime: Date | null;
  totalCalls: number;
  blockedCalls: number;
  openedAt: Date | null;
  halfOpenCalls: number;
}

/**
 * 审计事件类型
 */
export enum AuditEventType {
  SECURITY_CHECK = 'security_check',
  PERMISSION_DENIED = 'permission_denied',
  VIOLATION_RECORDED = 'violation_recorded',
  CIRCUIT_BREAKER_TRIGGERED = 'circuit_breaker_triggered',
  USER_BLOCKED = 'user_blocked',
  USER_UNBLOCKED = 'user_unblocked',
}

/**
 * 审计事件严重程度
 */
export enum AuditEventSeverity {
  INFO = 'info',
  WARNING = 'warning',
  ERROR = 'error',
  CRITICAL = 'critical',
}

/**
 * 审计日志条目
 */
export interface AuditLogEntry {
  id: string;
  timestamp: string;
  eventType: AuditEventType;
  severity: AuditEventSeverity;
  peerId?: string;
  message: string;
  details?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}
