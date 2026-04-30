/**
 * TURN 凭证管理器
 * ==============
 *
 * 动态获取和管理 WebRTC TURN 服务器临时凭证
 * 参照 Python: webrtc_communication.py 的 TURNCredentialManager 类
 *
 * 核心功能：
 * - 从后端 API 获取临时凭证（带缓存和频率限制）
 * - HMAC-SHA1 签名验证
 * - 自动过期刷新（提前60秒）
 * - 回退到本地静态凭证机制
 * - 构建 ICE 服务器配置列表（STUN + TURN）
 */
import type { TURNCredentials, ICEServerConfig, TURNCredentialManagerStatus, TURNCredentialManagerConfig } from './types.js';
/**
 * 创建 TURNCredentials 对象的工厂函数
 * 参照 Python: TURNCredentials dataclass
 */
export declare function createTURNCredentials(username: string, password: string, options?: {
    ttl?: number;
    expiry?: number;
    obtainedAt?: number;
}): TURNCredentials;
/**
 * TURN 服务器凭证管理器
 * 参照 Python: TURNCredentialManager 类
 */
export declare class TURNCredentialManager {
    private config;
    /** 当前缓存的凭证 */
    private credentials;
    /** 获取次数统计 */
    private fetchCount;
    /** 最后获取时间（Unix时间戳，秒） */
    private lastFetchTime;
    /** 当前使用模式：api | fallback | none */
    private currentMode;
    constructor(config?: Partial<TURNCredentialManagerConfig>);
    /**
     * 从后端 API 获取 TURN 临时凭证
     * 参照 Python: fetch_credentials()
     *
     * @param forceRefresh 是否强制刷新（忽略缓存）
     * @returns TURNCredentials 对象，失败返回 null
     */
    fetchCredentials(forceRefresh?: boolean): Promise<TURNCredentials | null>;
    /**
     * 回退到本地静态凭证（当API不可用时）
     * 参照 Python: _fallback_to_static_credentials()
     *
     * 使用 HMAC-SHA1 签名生成本地临时凭证作为备选方案
     */
    fallbackToStaticCredentials(): TURNCredentials | null;
    /**
     * 构建 ICE 服务器配置列表
     * 参照 Python: build_ice_servers()
     *
     * 包含：
     * 1. STUN 服务器（用于NAT穿透）
     * 2. TURN 服务器（使用动态凭证，用于中继）
     *
     * @returns ICEServerConfig 列表
     */
    buildIceServers(): Promise<ICEServerConfig[]>;
    /**
     * 获取凭证管理器状态信息
     * 参照 Python: get_status()
     */
    getStatus(): TURNCredentialManagerStatus;
    /**
     * 清除缓存的凭证（强制下次重新获取）
     */
    clearCache(): void;
    /**
     * 关闭管理器并释放资源
     */
    close(): void;
    /**
     * 获取当前配置（只读副本）
     */
    getConfig(): Readonly<TURNCredentialManagerConfig>;
    /**
     * 是否有可用凭证
     */
    hasValidCredentials(): boolean;
    /**
     * 获取当前模式
     */
    getCurrentMode(): 'api' | 'fallback' | 'none';
}
//# sourceMappingURL=turn-credential-manager.d.ts.map