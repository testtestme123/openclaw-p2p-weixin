/**
 * P2P 权限管理器（商用级）
 * ====================
 *
 * 提供分级权限控制和访问管理
 * 五级权限体系：
 * - NONE (0): 无权限
 * - READ_ONLY (1): 只读
 * - STANDARD (2): 标准
 * - ELEVATED (3): 提升
 * - ADMIN (4): 管理员
 */
import type { PermissionLevelType, PermissionType, PeerPermissions, PermissionGrant } from './types.js';
export declare class PermissionManager {
    private peerPermissions;
    private defaultLevel;
    constructor(defaultLevel?: PermissionLevelType);
    /**
     * 获取伙伴权限配置
     */
    getPeerPermissions(peerId: string): Promise<PeerPermissions>;
    /**
     * 检查权限
     */
    checkPermission(peerId: string, permissionType: PermissionType, _resource?: string): Promise<boolean>;
    /**
     * 授予权限
     */
    grantPermission(peerId: string, permissionType: PermissionType, level: PermissionLevelType, grantedBy: string, durationMs?: number, conditions?: Record<string, unknown>): Promise<PermissionGrant>;
    /**
     * 撤销权限
     */
    revokePermission(peerId: string, permissionType: PermissionType, revokedBy: string, reason?: string): Promise<boolean>;
    /**
     * 拉黑伙伴
     */
    blockPeer(peerId: string, reason: string, blockedBy: string): Promise<void>;
    /**
     * 解除拉黑
     */
    unblockPeer(peerId: string, unblockedBy: string): Promise<void>;
    /**
     * 设置默认权限等级
     */
    setDefaultLevel(peerId: string, level: PermissionLevelType): Promise<void>;
    /**
     * 更新信任分数
     */
    updateTrustScore(peerId: string, delta: number): Promise<number>;
    /**
     * 获取权限摘要
     */
    getPermissionSummary(peerId: string): Promise<{
        peerId: string;
        defaultLevel: string;
        trustScore: number;
        isBlocked: boolean;
        blockReason?: string;
        activePermissions: Array<{
            type: string;
            level: string;
            grantedBy: string;
            grantedAt: string;
            expiresAt?: string;
        }>;
    }>;
}
//# sourceMappingURL=permission-manager.d.ts.map