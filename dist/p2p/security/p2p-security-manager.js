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
import { SecurityGateway } from './security-gateway.js';
import { PermissionManager } from './permission-manager.js';
import { CircuitBreaker } from './circuit-breaker.js';
export class P2PSecurityManager {
    securityGateway = null;
    permissionManager = null;
    auditLogger = null;
    circuitBreaker = null;
    initialized = false;
    async initialize() {
        try {
            console.log('='.repeat(60));
            console.log('开始初始化 P2P 安全管理服务...');
            console.log('='.repeat(60));
            // 1. 初始化安全网关
            console.log('>>> 初始化：安全网关 (SecurityGateway)');
            this.securityGateway = new SecurityGateway();
            console.log('✅ 安全网关初始化完成');
            // 2. 初始化权限管理器
            console.log('>>> 初始化：权限管理器 (PermissionManager)');
            this.permissionManager = new PermissionManager();
            console.log('✅ 权限管理器初始化完成');
            // 3. 初始化审计日志
            console.log('>>> 初始化：审计日志 (AuditLogger)');
            this.auditLogger = new AuditLogger();
            await this.auditLogger.start();
            console.log('✅ 审计日志初始化完成');
            // 4. 初始化熔断器
            console.log('>>> 初始化：熔断器 (CircuitBreaker)');
            this.circuitBreaker = new CircuitBreaker('p2p_security');
            console.log('✅ 熔断器初始化完成');
            this.initialized = true;
            console.log('='.repeat(60));
            console.log('✅ P2P 安全管理服务初始化完成');
            console.log('='.repeat(60));
        }
        catch (error) {
            console.error(`❌ P2P 安全管理服务初始化失败: ${error}`);
            throw error;
        }
    }
    async shutdown() {
        if (!this.initialized)
            return;
        console.log('关闭 P2P 安全管理服务...');
        try {
            if (this.auditLogger) {
                await this.auditLogger.stop();
                console.log('✅ 审计日志已停止');
            }
            this.initialized = false;
            console.log('✅ P2P 安全管理服务已关闭');
        }
        catch (error) {
            console.error(`❌ 关闭 P2P 安全管理服务失败: ${error}`);
        }
    }
    /**
     * 执行安全检查（统一入口）
     */
    async securityCheck(peerId, data) {
        if (!this.initialized || !this.securityGateway) {
            console.warn('[P2PSecurityManager] ⚠️ 未初始化，跳过安全检查');
            return { allowed: true, action: 'allow', level: 4, reason: '安全检查未启用', timestamp: new Date().toISOString() };
        }
        // 1. 熔断器检查
        if (this.circuitBreaker && !this.circuitBreaker.canPass()) {
            console.warn(`[P2PSecurityManager] 🔒 熔断器打开，拒绝请求 from ${peerId}`);
            const result = {
                allowed: false,
                action: 'block',
                level: 0,
                threatType: 9,
                reason: '服务熔断中，请稍后再试',
                timestamp: new Date().toISOString(),
            };
            if (this.auditLogger) {
                await this.auditLogger.logSecurityEvent({
                    peerId,
                    action: 'security_check',
                    allowed: false,
                    reason: result.reason,
                });
            }
            return result;
        }
        // 2. 安全网关检查
        const result = await this.securityGateway.processInboundMessage(peerId, data);
        // 3. 记录审计日志
        if (this.auditLogger) {
            await this.auditLogger.logSecurityEvent({
                peerId,
                action: 'security_check',
                allowed: result.allowed,
                reason: result.reason,
                details: {
                    threatType: result.threatType,
                    level: result.level,
                },
            });
        }
        // 4. 更新熔断器状态
        if (this.circuitBreaker) {
            if (result.allowed) {
                await this.circuitBreaker.recordSuccess();
            }
            else {
                await this.circuitBreaker.recordFailure(result.reason);
            }
        }
        return result;
    }
    /**
     * 检查权限
     */
    async checkPermission(peerId, permissionType) {
        if (!this.initialized || !this.permissionManager)
            return true;
        const hasPermission = await this.permissionManager.checkPermission(peerId, permissionType);
        if (!hasPermission && this.auditLogger) {
            await this.auditLogger.logPermissionDenied({
                peerId,
                permission: permissionType,
            });
        }
        return hasPermission;
    }
    /**
     * 获取统计信息
     */
    getStats() {
        if (!this.initialized) {
            return { status: 'not_initialized' };
        }
        return {
            status: 'initialized',
            securityGateway: this.securityGateway?.getViolationSummary(),
            circuitBreaker: this.circuitBreaker?.getStats(),
        };
    }
}
// 简化的审计日志实现
class AuditLogger {
    logPath = './data/p2p-audit-logs';
    constructor(logPath) {
        if (logPath)
            this.logPath = logPath;
    }
    async start() {
        console.log(`[AuditLogger] ✅ 审计日志已启动 (路径: ${this.logPath})`);
    }
    async stop() {
        console.log('[AuditLogger] ✅ 审计日志已停止');
    }
    async logSecurityEvent(event) {
        console.log(`[AuditLog] [${event.allowed ? '✅' : '🚫'}] ` +
            `${event.action} | 来源: ${event.peerId || 'unknown'} | ` +
            `${event.reason || ''}`);
    }
    async logPermissionDenied(event) {
        console.warn(`[AuditLog] ⛔ 权限拒绝 | 用户: ${event.peerId} | 权限: ${event.permission}`);
    }
}
