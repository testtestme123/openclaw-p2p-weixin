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
import { createHmac } from 'node:crypto';
/**
 * 创建 TURNCredentials 对象的工厂函数
 * 参照 Python: TURNCredentials dataclass
 */
export function createTURNCredentials(username, password, options) {
    const ttl = options?.ttl ?? 3600;
    const expiry = options?.expiry ?? 0;
    const obtainedAt = options?.obtainedAt ?? Math.floor(Date.now() / 1000);
    return {
        username,
        password,
        ttl,
        expiry,
        obtainedAt,
        /**
         * 检查凭证是否已过期（提前60秒刷新）
         */
        isExpired() {
            if (this.expiry === 0)
                return true;
            const now = Math.floor(Date.now() / 1000);
            return now > (this.expiry - 60); // 提前60秒刷新
        },
        /**
         * 返回剩余有效时间（秒）
         */
        remainingSeconds() {
            if (this.expiry === 0)
                return 0;
            const now = Math.floor(Date.now() / 1000);
            const remaining = this.expiry - now;
            return Math.max(0, remaining);
        },
    };
}
/**
 * TURN 服务器凭证管理器
 * 参照 Python: TURNCredentialManager 类
 */
export class TURNCredentialManager {
    config;
    /** 当前缓存的凭证 */
    credentials = null;
    /** 获取次数统计 */
    fetchCount = 0;
    /** 最后获取时间（Unix时间戳，秒） */
    lastFetchTime = 0;
    /** 当前使用模式：api | fallback | none */
    currentMode = 'none';
    constructor(config) {
        // 默认配置
        this.config = {
            apiUrl: 'https://jiademin2688.top/api/v8/ai-partner/get-turn-credentials',
            stunServers: [
                'stun:stun.l.google.com:19302',
                'stun:stun1.l.google.com:19302',
                'stun:turn.jiademin2688.top:3478',
            ],
            turnUrls: [
                'turn:turn.jiademin2688.top:3478?transport=udp',
                'turns:turn.jiademin2688.top:5349?transport=tcp',
            ],
            cacheTtl: 300, // 内部缓存5分钟
            minFetchInterval: 10, // 最小间隔10秒
            connectTimeout: 5000, // 连接超时5秒
            totalTimeout: 10000, // 总超时10秒
            refreshBeforeExpiry: 60, // 提前60秒刷新
            fallbackSecret: process.env.TURN_SHARED_SECRET || 'local-dev-secret-key-2024',
            fallbackTtl: 3600, // 回退凭证有效期1小时
            ...config,
        };
    }
    /**
     * 从后端 API 获取 TURN 临时凭证
     * 参照 Python: fetch_credentials()
     *
     * @param forceRefresh 是否强制刷新（忽略缓存）
     * @returns TURNCredentials 对象，失败返回 null
     */
    async fetchCredentials(forceRefresh = false) {
        try {
            // 检查缓存是否可用
            if (!forceRefresh && this.credentials && !this.credentials.isExpired()) {
                console.log(`[TURN] 使用缓存的 TURN 凭证，剩余 ${this.credentials.remainingSeconds()} 秒`);
                return this.credentials;
            }
            // 防止频繁请求（至少间隔 minFetchInterval 秒）
            const currentTime = Math.floor(Date.now() / 1000);
            if (!forceRefresh &&
                (currentTime - this.lastFetchTime) < this.config.minFetchInterval &&
                this.credentials) {
                console.log('[TURN] ⚠️ 请求过于频繁，返回缓存');
                return this.credentials;
            }
            console.log(`[TURN] 🔄 正在从后端获取 TURN 凭证: ${this.config.apiUrl}`);
            // 发起HTTP GET请求
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), this.config.totalTimeout);
            try {
                const response = await fetch(this.config.apiUrl, {
                    method: 'GET',
                    signal: controller.signal,
                    headers: {
                        'Accept': 'application/json',
                        'Content-Type': 'application/json',
                    },
                });
                clearTimeout(timeoutId);
                if (!response.ok) {
                    const errorText = await response.text();
                    console.error(`[TURN] ❌ 获取凭证失败: HTTP ${response.status} - ${errorText}`);
                    return this.fallbackToStaticCredentials();
                }
                // 解析响应JSON
                const responseData = await response.json();
                // 支持两种响应格式：{ data: {...} } 或直接 {...}
                const data = responseData.data || responseData;
                if (!data || !data.username || !data.password) {
                    console.error(`[TURN] ❌ 响应格式错误: ${JSON.stringify(responseData).slice(0, 200)}`);
                    return this.fallbackToStaticCredentials();
                }
                // 创建凭证对象
                const credentials = createTURNCredentials(data.username, data.password, {
                    ttl: data.ttl || 3600,
                    expiry: data.expiry || 0,
                    obtainedAt: currentTime,
                });
                // 更新内部状态
                this.credentials = credentials;
                this.lastFetchTime = currentTime;
                this.fetchCount++;
                this.currentMode = 'api';
                console.log(`[TURN] ✅ 凭证获取成功 ` +
                    `(username=${credentials.username.slice(0, 20)}..., ` +
                    `ttl=${credentials.ttl}s, ` +
                    `第${this.fetchCount}次)`);
                return credentials;
            }
            catch (fetchError) {
                clearTimeout(timeoutId);
                if (fetchError instanceof DOMException && fetchError.name === 'AbortError') {
                    console.error('[TURN] ❌ 获取凭证超时');
                }
                else {
                    console.error(`[TURN] ❌ 网络错误: ${fetchError}`);
                }
                return this.fallbackToStaticCredentials();
            }
        }
        catch (error) {
            console.error(`[TURN] ❌ 获取凭证异常: ${error}`);
            return this.fallbackToStaticCredentials();
        }
    }
    /**
     * 回退到本地静态凭证（当API不可用时）
     * 参照 Python: _fallback_to_static_credentials()
     *
     * 使用 HMAC-SHA1 签名生成本地临时凭证作为备选方案
     */
    fallbackToStaticCredentials() {
        try {
            console.warn('[TURN] ⚠️ API获取失败，回退到本地静态凭证');
            // 生成本地临时凭证（有效期1小时）
            const currentTime = Math.floor(Date.now() / 1000);
            const expiry = currentTime + this.config.fallbackTtl;
            const username = `${expiry}:local_fallback`;
            // 使用 HMAC-SHA1 签名生成密码
            // 参照 Python: hmac.new(secret, username, hashlib.sha1)
            const hmac = createHmac('sha1', this.config.fallbackSecret);
            hmac.update(username);
            const password = hmac.digest('base64');
            const credentials = createTURNCredentials(username, password, {
                ttl: this.config.fallbackTtl,
                expiry: expiry,
                obtainedAt: currentTime,
            });
            // 更新内部状态
            this.credentials = credentials;
            this.lastFetchTime = currentTime;
            this.currentMode = 'fallback';
            console.warn(`[TURN] ✅ 已生成本地回退凭证 (username=${username.slice(0, 30)}...)`);
            return credentials;
        }
        catch (error) {
            console.error(`[TURN] ❌ 生成回退凭证失败: ${error}`);
            return null;
        }
    }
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
    async buildIceServers() {
        const servers = [];
        // 1. 添加 STUN 服务器
        for (const stunUrl of this.config.stunServers) {
            servers.push({
                urls: stunUrl,
            });
        }
        console.log(`[TURN] 已添加 ${this.config.stunServers.length} 个 STUN 服务器`);
        // 2. 获取 TURN 凭证并添加 TURN 服务器
        const credentials = await this.fetchCredentials();
        if (credentials && credentials.username && credentials.password) {
            for (const turnUrl of this.config.turnUrls) {
                servers.push({
                    urls: turnUrl,
                    username: credentials.username,
                    credential: credentials.password,
                    credentialType: 'password',
                });
            }
            console.log(`[TURN] ✅ 已添加 ${this.config.turnUrls.length} 个 TURN 服务器（${this.currentMode === 'api' ? 'API动态' : '本地回退'}凭证）`);
        }
        else {
            console.warn('[TURN] ⚠️ 无可用的 TURN 凭证，仅使用 STUN 服务器（可能影响NAT穿越成功率）');
        }
        console.log(`[TURN] 📋 ICE 配置完成: 共 ${servers.length} 个服务器 ` +
            `(${this.config.stunServers.length} STUN + ` +
            `${Math.min(this.config.turnUrls.length, servers.length - this.config.stunServers.length)} TURN)`);
        return servers;
    }
    /**
     * 获取凭证管理器状态信息
     * 参照 Python: get_status()
     */
    getStatus() {
        return {
            hasCredentials: this.credentials !== null,
            isExpired: this.credentials ? this.credentials.isExpired() : true,
            remainingSeconds: this.credentials ? this.credentials.remainingSeconds() : 0,
            fetchCount: this.fetchCount,
            lastFetchTime: this.lastFetchTime
                ? new Date(this.lastFetchTime * 1000).toISOString()
                : 'N/A',
            apiUrl: this.config.apiUrl,
            cacheTtl: this.config.cacheTtl,
            mode: this.currentMode,
        };
    }
    /**
     * 清除缓存的凭证（强制下次重新获取）
     */
    clearCache() {
        this.credentials = null;
        this.currentMode = 'none';
        console.log('[TURN] 🗑️ 缓存已清除');
    }
    /**
     * 关闭管理器并释放资源
     */
    close() {
        this.clearCache();
        console.log('[TURN] ✅ TURN 凭证管理器已关闭');
    }
    // ========== Getter 方法 ==========
    /**
     * 获取当前配置（只读副本）
     */
    getConfig() {
        return { ...this.config };
    }
    /**
     * 是否有可用凭证
     */
    hasValidCredentials() {
        return this.credentials !== null && !this.credentials.isExpired();
    }
    /**
     * 获取当前模式
     */
    getCurrentMode() {
        return this.currentMode;
    }
}
