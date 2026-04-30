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

import type {
  PermissionLevelType,
  PermissionType,
  PeerPermissions,
  PermissionGrant,
} from './types.js';
import { DEFAULT_PERMISSIONS } from './constants.js';

export class PermissionManager {
  private peerPermissions: Map<string, PeerPermissions> = new Map();
  private defaultLevel: PermissionLevelType = PermissionLevelType.STANDARD;

  constructor(defaultLevel?: PermissionLevelType) {
    if (defaultLevel !== undefined) {
      this.defaultLevel = defaultLevel;
    }
    
    console.log(`[PermissionManager] ✅ 已初始化，默认等级: ${PermissionLevelType[this.defaultLevel]}`);
  }

  /**
   * 获取伙伴权限配置
   */
  async getPeerPermissions(peerId: string): Promise<PeerPermissions> {
    if (!this.peerPermissions.has(peerId)) {
      this.peerPermissions.set(peerId, {
        peerId,
        defaultLevel: this.defaultLevel,
        permissions: new Map(),
        trustScore: 0.5,
        isBlocked: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
    
    return this.peerPermissions.get(peerId)!;
  }

  /**
   * 检查权限
   */
  async checkPermission(
    peerId: string,
    permissionType: PermissionType,
    _resource?: string
  ): Promise<boolean> {
    const perms = await this.getPeerPermissions(peerId);

    // 检查是否被拉黑
    if (perms.isBlocked) {
      console.warn(`[PermissionManager] ⛔ 伙伴 ${peerId} 已被拉黑`);
      return false;
    }

    // 检查特定权限授予
    const grant = perms.permissions.get(permissionType);
    if (grant && !grant.revoked) {
      if (!grant.expiresAt || grant.expiresAt > new Date()) {
        return true;
      }
    }

    // 回退到默认权限等级
    const allowedPermissions = DEFAULT_PERMISSIONS[perms.defaultLevel];
    return allowedPermissions.has(permissionType);
  }

  /**
   * 授予权限
   */
  async grantPermission(
    peerId: string,
    permissionType: PermissionType,
    level: PermissionLevelType,
    grantedBy: string,
    durationMs?: number,
    conditions?: Record<string, unknown>
  ): Promise<PermissionGrant> {
    const perms = await this.getPeerPermissions(peerId);
    
    const grant: PermissionGrant = {
      permissionType,
      level,
      grantedBy,
      grantedAt: new Date(),
      expiresAt: durationMs ? new Date(Date.now() + durationMs) : undefined,
      conditions: conditions || {},
      revoked: false,
    };
    
    perms.permissions.set(permissionType, grant);
    perms.updatedAt = new Date();
    
    // 提升信任分数
    perms.trustScore = Math.min(1.0, perms.trustScore + 0.1);

    console.log(
      `[PermissionManager] ✅ 已授予权限 ${permissionType} 给 ${peerId}，` +
      `等级: ${PermissionLevelType[level]}，有效期: ${durationMs ? `${durationMs / 1000}秒` : '永久'}`
    );
    
    return grant;
  }

  /**
   * 撤销权限
   */
  async revokePermission(
    peerId: string,
    permissionType: PermissionType,
    revokedBy: string,
    reason?: string
  ): Promise<boolean> {
    const perms = await this.getPeerPermissions(peerId);
    
    const grant = perms.permissions.get(permissionType);
    if (!grant) {
      console.warn(`[PermissionManager] ℹ️ 伙伴 ${peerId} 没有权限 ${permissionType}，无法撤销`);
      return false;
    }
    
    grant.revoked = true;
    grant.revokedAt = new Date();
    grant.revokedBy = revokedBy;
    
    perms.updatedAt = new Date();
    
    // 降低信任分数
    perms.trustScore = Math.max(0.0, perms.trustScore - 0.1);

    console.log(
      `[PermissionManager] ✅ 已撤销权限 ${permissionType} 从 ${peerId}，` +
      `原因: ${reason || '未提供'}`
    );
    
    return true;
  }

  /**
   * 拉黑伙伴
   */
  async blockPeer(peerId: string, reason: string, blockedBy: string): Promise<void> {
    const perms = await this.getPeerPermissions(peerId);
    perms.isBlocked = true;
    perms.blockReason = reason;
    perms.blockedAt = new Date();
    perms.trustScore = 0.0;

    console.warn(`[PermissionManager] 🚫 伙伴 ${peerId} 已被拉黑，原因: ${reason}`);
  }

  /**
   * 解除拉黑
   */
  async unblockPeer(peerId: string, unblockedBy: string): Promise<void> {
    const perms = await this.getPeerPermissions(peerId);
    perms.isBlocked = false;
    perms.blockReason = undefined;
    perms.blockedAt = undefined;
    perms.trustScore = 0.1; // 给予最低信任分数

    console.log(`[PermissionManager] 🔓 伙伴 ${peerId} 已解除拉黑`);
  }

  /**
   * 设置默认权限等级
   */
  async setDefaultLevel(peerId: string, level: PermissionLevelType): Promise<void> {
    const perms = await this.getPeerPermissions(peerId);
    perms.defaultLevel = level;
    perms.updatedAt = new Date();

    console.log(`[PermissionManager] 📊 伙伴 ${peerId} 的默认权限等级已设置为 ${PermissionLevelType[level]}`);
  }

  /**
   * 更新信任分数
   */
  async updateTrustScore(peerId: string, delta: number): Promise<number> {
    const perms = await this.getPeerPermissions(peerId);
    perms.trustScore = Math.max(0.0, Math.min(1.0, perms.trustScore + delta));

    console.debug(`[PermissionManager] 📈 伙伴 ${peerId} 的信任分数更新为 ${perms.trustScore.toFixed(2)}`);
    
    return perms.trustScore;
  }

  /**
   * 获取权限摘要
   */
  async getPermissionSummary(peerId: string): Promise<{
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
  }> {
    const perms = await this.getPeerPermissions(peerId);
    
    const activePermissions: any[] = [];
    for (const [permType, grant] of perms.permissions.entries()) {
      if (!grant.revoked && (!grant.expiresAt || grant.expiresAt > new Date())) {
        activePermissions.push({
          type: permType,
          level: PermissionLevelType[grant.level],
          grantedBy: grant.grantedBy,
          grantedAt: grant.grantedAt.toISOString(),
          expiresAt: grant.expiresAt?.toISOString(),
        });
      }
    }

    return {
      peerId: perms.peerId,
      defaultLevel: PermissionLevelType[perms.defaultLevel],
      trustScore: perms.trustScore,
      isBlocked: perms.isBlocked,
      blockReason: perms.blockReason,
      activePermissions,
    };
  }
}
