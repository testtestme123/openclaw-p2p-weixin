/**
 * P2P 安全管理器（统一协调层）
 * ===========================
 *
 * 功能：
 * 1. 安全网关检查
 * 2. 权限管理
 * 3. 审计日志
 * 4. 熔断器
 */
import type { SecurityResultData, PermissionType } from './types.js';
export declare class P2PSecurityManager {
    private securityGateway;
    private permissionManager;
    private auditLogger;
    private circuitBreaker;
    private initialized;
    initialize(): Promise<void>;
    shutdown(): Promise<void>;
    /**
     * 执行安全检查（统一入口）
     */
    securityCheck(peerId: string, data: string): Promise<SecurityResultData>;
    /**
     * 检查权限
     */
    checkPermission(peerId: string, permissionType: PermissionType): Promise<boolean>;
    /**
     * 获取统计信息
     */
    getStats(): {
        status: string;
        securityGateway?: undefined;
        circuitBreaker?: undefined;
    } | {
        status: string;
        securityGateway: {
            totalViolations: number;
            recentViolations: import("./types.js").ViolationRecord[];
            threshold: number;
            temporarilyBlockedUsers: number;
            blockedUserIds: string[];
        };
        circuitBreaker: import("./types.js").CircuitBreakerStats;
    };
}
//# sourceMappingURL=p2p-security-manager.d.ts.map