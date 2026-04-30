/**
 * P2P 通信安全类型定义
 * ===================
 *
 * 商用级安全系统的核心类型
 */
/**
 * 安全等级（从高到低）
 */
export var SecurityLevel;
(function (SecurityLevel) {
    SecurityLevel[SecurityLevel["CRITICAL"] = 0] = "CRITICAL";
    SecurityLevel[SecurityLevel["HIGH"] = 1] = "HIGH";
    SecurityLevel[SecurityLevel["MEDIUM"] = 2] = "MEDIUM";
    SecurityLevel[SecurityLevel["LOW"] = 3] = "LOW";
    SecurityLevel[SecurityLevel["SAFE"] = 4] = "SAFE";
})(SecurityLevel || (SecurityLevel = {}));
/**
 * 处理动作类型
 */
export var ActionType;
(function (ActionType) {
    ActionType["BLOCK"] = "block";
    ActionType["ALLOW"] = "allow";
    ActionType["CONFIRM"] = "confirm";
    ActionType["LOG"] = "log";
    ActionType["QUARANTINE"] = "quarantine";
})(ActionType || (ActionType = {}));
/**
 * 威胁类型枚举
 */
export var ThreatType;
(function (ThreatType) {
    ThreatType["MALICIOUS_CODE"] = "malicious_code";
    ThreatType["SQL_INJECTION"] = "sql_injection";
    ThreatType["XSS"] = "xss";
    ThreatType["PATH_TRAVERSAL"] = "path_traversal";
    ThreatType["COMMAND_INJECTION"] = "command_injection";
    ThreatType["PROMPT_INJECTION"] = "prompt_injection";
    ThreatType["OVERSIZED"] = "oversized";
    ThreatType["INVALID_FORMAT"] = "invalid_format";
    ThreatType["RATE_LIMIT"] = "rate_limit";
    ThreatType["UNAUTHORIZED"] = "unauthorized";
    ThreatType["SUSPICIOUS"] = "suspicious";
})(ThreatType || (ThreatType = {}));
/**
 * SecurityResult 工厂方法类
 */
export class SecurityResult {
    static allow(sanitizedParams, reason) {
        return {
            allowed: true,
            action: ActionType.ALLOW,
            level: SecurityLevel.SAFE,
            sanitizedParams,
            reason,
            timestamp: new Date().toISOString(),
        };
    }
    static blocked(reason, threatType, level = SecurityLevel.CRITICAL) {
        return {
            allowed: false,
            action: ActionType.BLOCK,
            level,
            threatType,
            reason,
            timestamp: new Date().toISOString(),
        };
    }
    static confirm(prompt, params, level = SecurityLevel.HIGH) {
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
    static logOnly(reason, level = SecurityLevel.MEDIUM) {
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
 * 权限等级枚举
 */
export var PermissionLevelType;
(function (PermissionLevelType) {
    PermissionLevelType[PermissionLevelType["NONE"] = 0] = "NONE";
    PermissionLevelType[PermissionLevelType["READ_ONLY"] = 1] = "READ_ONLY";
    PermissionLevelType[PermissionLevelType["STANDARD"] = 2] = "STANDARD";
    PermissionLevelType[PermissionLevelType["ELEVATED"] = 3] = "ELEVATED";
    PermissionLevelType[PermissionLevelType["ADMIN"] = 4] = "ADMIN";
})(PermissionLevelType || (PermissionLevelType = {}));
/**
 * 权限类型枚举
 */
export var PermissionType;
(function (PermissionType) {
    PermissionType["SEND_MESSAGE"] = "send_message";
    PermissionType["RECEIVE_MESSAGE"] = "receive_message";
    PermissionType["INITIATE_CHAT"] = "initiate_chat";
    PermissionType["NEGOTIATE"] = "negotiate";
    PermissionType["ACCESS_RESOURCE"] = "access_resource";
    PermissionType["EXECUTE_ACTION"] = "execute_action";
    PermissionType["ADMIN_MANAGE"] = "admin_manage";
})(PermissionType || (PermissionType = {}));
/**
 * 熔断器状态枚举
 */
export var CircuitState;
(function (CircuitState) {
    CircuitState["CLOSED"] = "closed";
    CircuitState["OPEN"] = "open";
    CircuitState["HALF_OPEN"] = "half_open";
})(CircuitState || (CircuitState = {}));
/**
 * 审计事件类型
 */
export var AuditEventType;
(function (AuditEventType) {
    AuditEventType["SECURITY_CHECK"] = "security_check";
    AuditEventType["PERMISSION_DENIED"] = "permission_denied";
    AuditEventType["VIOLATION_RECORDED"] = "violation_recorded";
    AuditEventType["CIRCUIT_BREAKER_TRIGGERED"] = "circuit_breaker_triggered";
    AuditEventType["USER_BLOCKED"] = "user_blocked";
    AuditEventType["USER_UNBLOCKED"] = "user_unblocked";
})(AuditEventType || (AuditEventType = {}));
/**
 * 审计事件严重程度
 */
export var AuditEventSeverity;
(function (AuditEventSeverity) {
    AuditEventSeverity["INFO"] = "info";
    AuditEventSeverity["WARNING"] = "warning";
    AuditEventSeverity["ERROR"] = "error";
    AuditEventSeverity["CRITICAL"] = "critical";
})(AuditEventSeverity || (AuditEventSeverity = {}));
