/**
 * P2P 安全网关（商用级核心）
 * ======================
 *
 * 所有入站消息的单一安检入口
 * 全流程安检：
 * 0. 临时禁用检查（熔断冷却期）
 * 1. 消息大小检查
 * 2. 格式验证（JSON/文本）
 * 3. 动作白名单检查
 * 4. 参数校验（Schema验证）
 * 5. 内容安全检查（调用专业检测器）
 * 6. 高危操作确认
 * 7. 通过所有检查
 */
import type { SecurityConfig, SecurityResultData, ThreatType, ViolationRecord, SecurityContext } from './types.js';
export declare class SecurityException extends Error {
    constructor(message: string);
}
export declare class SecurityGateway {
    private config;
    /** 违规计数 */
    private violationCount;
    /** 违规历史记录 */
    private violationHistory;
    /** 临时禁用的用户 {peerId: blockedAt} */
    private temporarilyBlockedUsers;
    /** 熔断冷却时间（秒），默认2小时 */
    private readonly CIRCUIT_BREAK_COOLDOWN_SECONDS;
    constructor(config?: Partial<SecurityConfig>);
    /**
     * 处理入站消息（全流程安检）- 核心方法
     */
    processInboundMessage(peerId: string, data: string, context?: SecurityContext): Promise<SecurityResultData>;
    /**
     * 内容安全检查（调用各专业检测器）
     */
    private checkContentSecurity;
    /**
     * 检查消息大小
     */
    private checkSize;
    /**
     * 校验参数（简化版Schema验证）
     */
    private validateParams;
    /**
     * 解码混淆的内容
     */
    private decodeObfuscatedContent;
    /**
     * 检查临时禁用状态
     */
    private checkTemporaryBlock;
    /**
     * 记录违规行为
     */
    recordViolation(peerId: string, reason: string, threatType: ThreatType): Promise<boolean>;
    /**
     * 获取违规统计摘要
     */
    getViolationSummary(): {
        totalViolations: number;
        recentViolations: ViolationRecord[];
        threshold: number;
        temporarilyBlockedUsers: number;
        blockedUserIds: string[];
    };
    /**
     * 重置违规计数
     */
    resetViolations(): void;
    /**
     * 手动解除用户禁用（管理员操作）
     */
    manuallyUnblockUser(peerId: string): boolean;
    /**
     * 获取所有被临时禁用的用户及其状态
     */
    getAllBlockedUsers(): Record<string, {
        blockedAt: string;
        elapsedSeconds: number;
        remainingSeconds: number;
        remainingMinutes: number;
    }>;
}
//# sourceMappingURL=security-gateway.d.ts.map