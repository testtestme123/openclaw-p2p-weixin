/**
 * 社交需求 & 产品推广接收服务
 * ============================
 *
 * 监听WebRTC/信令服务器的广播消息，接收外部社交需求和产品推广
 * 定期（每30分钟）将缓存的消息写入本地JSON文件
 * 参照 Python: social_network_heartbeat_service.py 的 SocialNetworkHeartbeatService 实现
 */
import { WebRTCClient } from './webrtc-client.js';
import { BroadcastSecurityManager } from './broadcast-security.js';
import type { ReceiverServiceConfig, ReceiverStats } from './types.js';
/**
 * 社交需求接收服务类（扩展支持产品推广）
 */
export declare class SocialNeedReceiverService {
    private webrtcClient;
    private config;
    /** 🔒 广播安全管理器（用于接收后安全检查） */
    private securityManager;
    /** 运行状态 */
    private isRunning;
    /** 定时器引用 */
    private checkTimer;
    private processTimer;
    /** 社交需求消息缓存队列（以messageId为键） */
    private messageCache;
    /** 产品推广消息缓存队列（独立缓存，以messageId为键） */
    private productPromotionCache;
    /** 统计信息（社交需求） */
    private stats;
    /** 统计信息（产品推广） */
    private productPromoStats;
    constructor(webrtcClient: WebRTCClient, config?: Partial<ReceiverServiceConfig>, securityManager?: BroadcastSecurityManager);
    /**
     * 初始化接收服务
     */
    initialize(): Promise<boolean>;
    /**
     * 启动接收服务
     */
    start(): void;
    /**
     * 停止接收服务
     */
    stop(): void;
    /**
     * 关闭服务
     */
    shutdown(): Promise<void>;
    /**
     * 获取统计信息
     */
    getStats(): ReceiverStats;
    /**
     * 获取缓存的未处理消息数量
     */
    getCacheSize(): number;
    /**
     * 是否正在运行
     */
    getIsRunning(): boolean;
    /**
     * 处理通过WebRTC收到的广播消息（注册为回调）
     * 支持消息类型分发：social_need 和 product_promotion
     */
    private handleWebRTCMessage;
    /**
     * 处理社交需求类型的广播消息
     * @param senderId 发送者ID
     * @param message 原始广播消息
     */
    private handleSocialNeedMessage;
    /**
     * 处理产品推广类型的广播消息
     * 参照 Python: _handle_webrtc_product_promotion_message() 和 _parse_product_promotion_message()
     *
     * @param senderId 发送者ID (信令服务器全局唯一身份标识 - 完整UUID)
     * @param message 原始广播消息
     */
    private handleProductPromotionMessage;
    /**
     * 解析并标准化社交需求消息
     *
     * @param senderId 发送者ID
     * @param message 原始广播消息
     * @returns 标准化的记录对象，解析失败返回null
     */
    private parseSocialNeedMessage;
    /**
     * 将记录加入内存缓存
     */
    private addToCache;
    /**
     * 将单条记录写入JSON文件（按日期分文件）
     */
    private writeRecordToFile;
    /**
     * 生成文件名（按日期格式：received_YYYYMMDD.json）
     */
    private generateFileName;
    /**
     * 清理已处理或过期的缓存记录
     */
    private cleanupCache;
    /**
     * 检查是否重复消息（社交需求）
     */
    private isDuplicate;
    /**
     * 解析产品推广消息并标准化格式
     * 参照 Python: _parse_product_promotion_message()
     *
     * @param senderId 发送者ID (信令服务器全局唯一身份标识 - 完整UUID)
     * @param message 原始广播消息
     * @returns 标准化的记录对象，解析失败返回null
     */
    private parseProductPromotionMessage;
    /**
     * 将产品推广记录加入独立缓存
     */
    private addToProductPromotionCache;
    /**
     * 检查是否重复的产品推广消息
     */
    private isProductPromotionDuplicate;
    /**
     * 处理缓存的社交需求和产品推广消息（扩展版）
     */
    private processCachedMessages;
    /**
     * 处理缓存的社交需求消息（原有逻辑提取为独立方法）
     */
    private processSocialNeedCachedMessages;
    /**
     * 处理缓存的产品推广消息（新增方法）
     * 参照 Python: _process_social_request_cache_loop() 的产品推广部分
     */
    private processProductPromotionCachedMessages;
    /**
     * 将单条产品推广记录写入JSON文件
     * 文件路径: data/product-promotions/received_YYYYMMDD.json
     * 参照 Python: _persist_product_promotion_to_db()
     */
    private writeProductPromotionToFile;
    /**
     * 生成产品推广文件名（按日期分片）
     * 格式: received_YYYYMMDD.json
     */
    private generateProductPromotionFileName;
    /**
     * 清理已处理或过期的产品推广缓存记录
     */
    private cleanupProductPromotionCache;
    /**
     * 获取产品推广缓存的未处理数量
     */
    getProductPromotionCacheSize(): number;
    /**
     * 获取产品推广统计信息
     */
    getProductPromotionStats(): {
        cacheSize: number;
        promotionsReceived: number;
        promotionsProcessed: number;
        errors: number;
    };
}
//# sourceMappingURL=receiver.d.ts.map