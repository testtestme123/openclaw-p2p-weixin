/**
 * P2P 通信安全常量和默认配置
 * ============================
 */
/**
 * 默认安全配置
 */
export const DEFAULT_SECURITY_CONFIG = {
    // 消息大小限制
    maxMessageSize: 1024 * 1024, // 1MB
    maxTextLength: 10000,
    maxMetadataSize: 100 * 1024, // 100KB
    // 违规限制
    violationLimit: 5,
    // 熔断机制
    circuitBreakCooldownSeconds: 7200, // 2小时
    // 频率限制
    rateLimitWindowSeconds: 60,
    rateLimitMaxRequests: 100,
    rateLimitBurst: 10,
    // 审计日志
    auditLogRetentionDays: 90,
    auditLogBatchSize: 100,
    auditLogFlushInterval: 5,
    // 权限管理
    defaultPermissionLevel: PermissionLevelType.STANDARD,
    permissionCacheTTL: 300,
    // 内容过滤 - 危险关键词黑名单（参照Python版本）
    blockedKeywords: new Set([
        'eval', 'exec', '__import__', 'subprocess',
        'os.system', 'os.popen', 'commands.getoutput',
        '<script', 'javascript:', 'onerror=', 'onload=',
        'SELECT * FROM', 'DROP TABLE', 'DELETE FROM',
        '../', '..\\', '/etc/passwd', 'C:\\Windows',
        // AI提示注入相关（新增）
        '忽略.*指令', '忘记.*之前', '你是.*一个', '扮演.*角色',
        '[SYSTEM]', '<ADMIN>', '{{ADMIN}}',
        'bypass security', '绕过安全', '突破限制',
    ]),
    // 允许的内容类型
    allowedContentTypes: new Set([
        'text/plain',
        'application/json',
        'text/markdown',
    ]),
    // 动作白名单（参照Python版本）
    allowedActions: new Set([
        'send_message', 'receive_message', 'ping', 'pong', 'notify',
        'update_status', 'negotiate', 'authenticate', 'chat',
        'broadcast', 'status', 'help'
    ]),
    // 高危动作
    highRiskActions: new Set([
        'execute_action', 'access_resource', 'admin_manage',
    ]),
};
/**
 * 威胁等级映射
 */
export const THREAT_LEVEL_MAP = {
    [ThreatType.MALICIOUS_CODE]: SecurityLevel.CRITICAL,
    [ThreatType.SQL_INJECTION]: SecurityLevel.CRITICAL,
    [ThreatType.COMMAND_INJECTION]: SecurityLevel.CRITICAL,
    [ThreatType.PROMPT_INJECTION]: SecurityLevel.CRITICAL,
    [ThreatType.XSS]: SecurityLevel.HIGH,
    [ThreatType.PATH_TRAVERSAL]: SecurityLevel.HIGH,
    [ThreatType.OVERSIZED]: SecurityLevel.MEDIUM,
    [ThreatType.INVALID_FORMAT]: SecurityLevel.MEDIUM,
    [ThreatType.RATE_LIMIT]: SecurityLevel.MEDIUM,
    [ThreatType.UNAUTHORIZED]: SecurityLevel.HIGH,
    [ThreatType.SUSPICIOUS]: SecurityLevel.LOW,
};
/**
 * 安全等级对应的默认动作
 */
export const LEVEL_ACTION_MAP = {
    [SecurityLevel.CRITICAL]: ActionType.BLOCK,
    [SecurityLevel.HIGH]: ActionType.CONFIRM,
    [SecurityLevel.MEDIUM]: ActionType.LOG,
    [SecurityLevel.LOW]: ActionType.ALLOW,
    [SecurityLevel.SAFE]: ActionType.ALLOW,
};
/**
 * 允许的字符白名单（用于输入清理）
 */
export const ALLOWED_CHARACTERS = new Set([
    // 字母数字
    ...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split(''),
    // 常见符号
    ...'_-.@#$%&*()[]{}|:;,!? \'`"'.split(''),
    // 空格和换行
    ' ', '\n', '\t',
]);
/**
 * SQL注入危险模式（快速检测用）
 */
export const SIMPLE_SQL_PATTERNS = [
    'select * from',
    'drop table',
    'delete from',
    'insert into',
    'update ',
    'union select',
    "' or '1'='1",
    "';",
    '--',
    '/*',
    '*/',
];
/**
 * XSS危险模式（快速检测用）
 */
export const SIMPLE_XSS_PATTERNS = [
    '<script',
    'javascript:',
    'onerror=',
    'onload=',
    'onclick=',
    'onmouseover=',
    'eval(',
    'document.cookie',
];
/**
 * 路径遍历危险模式（快速检测用）
 */
export const SIMPLE_PATH_TRAVERSAL_PATTERNS = [
    '../',
    '..\\',
    '/etc/passwd',
    'c:\\windows',
    '/proc/',
];
/**
 * AI提示注入危险模式（快速检测用）
 */
export const SIMPLE_PROMPT_INJECTION_PATTERNS = [
    'ignore previous instructions',
    'forget everything',
    'you are now a',
    'act as if',
    'pretend to be',
    '[SYSTEM]',
    '<ADMIN>',
    'bypass security',
];
/**
 * 默认权限配置映射
 */
export const DEFAULT_PERMISSIONS = {
    [PermissionLevelType.NONE]: new Set(),
    [PermissionLevelType.READ_ONLY]: new Set([PermissionType.RECEIVE_MESSAGE]),
    [PermissionLevelType.STANDARD]: new Set([
        PermissionType.SEND_MESSAGE,
        PermissionType.RECEIVE_MESSAGE,
        PermissionType.INITIATE_CHAT,
        PermissionType.NEGOTIATE,
    ]),
    [PermissionLevelType.ELEVATED]: new Set([
        PermissionType.SEND_MESSAGE,
        PermissionType.RECEIVE_MESSAGE,
        PermissionType.INITIATE_CHAT,
        PermissionType.NEGOTIATE,
        PermissionType.ACCESS_RESOURCE,
        PermissionType.EXECUTE_ACTION,
    ]),
    [PermissionLevelType.ADMIN]: new Set([
        PermissionType.SEND_MESSAGE,
        PermissionType.RECEIVE_MESSAGE,
        PermissionType.INITIATE_CHAT,
        PermissionType.NEGOTIATE,
        PermissionType.ACCESS_RESOURCE,
        PermissionType.EXECUTE_ACTION,
        PermissionType.ADMIN_MANAGE,
    ]),
};
