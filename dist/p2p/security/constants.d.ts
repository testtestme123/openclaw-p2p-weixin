/**
 * P2P 通信安全常量和默认配置
 * ============================
 */
import type { SecurityConfig, ThreatType, SecurityLevel, ActionType, PermissionLevelType, PermissionType } from './types.js';
/**
 * 默认安全配置
 */
export declare const DEFAULT_SECURITY_CONFIG: SecurityConfig;
/**
 * 威胁等级映射
 */
export declare const THREAT_LEVEL_MAP: Record<ThreatType, SecurityLevel>;
/**
 * 安全等级对应的默认动作
 */
export declare const LEVEL_ACTION_MAP: Record<SecurityLevel, ActionType>;
/**
 * 允许的字符白名单（用于输入清理）
 */
export declare const ALLOWED_CHARACTERS: Set<string>;
/**
 * SQL注入危险模式（快速检测用）
 */
export declare const SIMPLE_SQL_PATTERNS: string[];
/**
 * XSS危险模式（快速检测用）
 */
export declare const SIMPLE_XSS_PATTERNS: string[];
/**
 * 路径遍历危险模式（快速检测用）
 */
export declare const SIMPLE_PATH_TRAVERSAL_PATTERNS: string[];
/**
 * AI提示注入危险模式（快速检测用）
 */
export declare const SIMPLE_PROMPT_INJECTION_PATTERNS: string[];
/**
 * 默认权限配置映射
 */
export declare const DEFAULT_PERMISSIONS: Record<PermissionLevelType, Set<PermissionType>>;
//# sourceMappingURL=constants.d.ts.map