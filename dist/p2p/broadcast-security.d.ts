/**
 * P2P 广播消息安全工具
 * ===================
 *
 * 专门用于广播发送和接收的安全处理：
 * - 发送前：内容过滤、隐私脱敏、字段校验
 * - 接收后：全流程安检、恶意内容检测、格式标准化
 */
import type { SocialNeed, ProductPromotion } from './types.js';
/**
 * 广播消息安全配置
 */
export interface BroadcastSecurityConfig {
    /** 是否启用发送前安全检查 */
    enableSendCheck: boolean;
    /** 是否启用接收后安全检查 */
    enableReceiveCheck: boolean;
    /** 最大文本长度限制 */
    maxTextLength: number;
    /** 是否自动脱敏敏感字段 */
    enablePrivacyMasking: boolean;
    /** 需要脱敏的字段列表 */
    fieldsToMask: string[];
    /** 允许的兴趣标签白名单（可选，为空则不限制） */
    allowedInterestTags?: string[];
    /** 禁止的关键词（补充） */
    additionalBlockedKeywords?: string[];
}
/** 默认配置 */
export declare const DEFAULT_BROADCAST_SECURITY_CONFIG: BroadcastSecurityConfig;
/**
 * 安全检查结果
 */
export interface BroadcastSecurityResult {
    /** 是否通过安全检查 */
    passed: boolean;
    /** 处理后的安全数据 */
    sanitizedData?: SocialNeed | ProductPromotion;
    /** 拒绝原因（如果不通过） */
    reason?: string;
    /** 警告信息（通过但有警告） */
    warnings?: string[];
    /** 风险评分 (0-100) */
    riskScore: number;
    /** 检查时间戳 */
    timestamp: string;
}
/**
 * P2P 广播消息安全管理器
 */
export declare class BroadcastSecurityManager {
    private config;
    private securityGatewayInstance;
    constructor(config?: Partial<BroadcastSecurityConfig>);
    /**
     * 社交需求广播发送前的安全检查
     *
     * @param need 原始社交需求数据
     * @returns 安全检查结果
     */
    checkBeforeSendSocialNeed(need: SocialNeed): Promise<BroadcastSecurityResult>;
    /**
     * 产品推广广播发送前的安全检查
     */
    checkBeforeSendProductPromotion(promo: ProductPromotion): Promise<BroadcastSecurityResult>;
    /**
     * 接收到社交需求后的安全检查（严格模式）
     */
    checkAfterReceiveSocialNeed(rawNeed: any, fromPeerId?: string): Promise<BroadcastSecurityResult>;
    /**
     * 接收到产品推广后的安全检查（严格模式）
     */
    checkAfterReceiveProductPromotion(rawPromo: any, fromPeerId?: string): Promise<BroadcastSecurityResult>;
    /**
     * 校验社交需求字段
     */
    private validateSocialNeedFields;
    /**
     * 校验产品推广字段
     */
    private validateProductPromotionFields;
    /**
     * 内容安全性检查
     */
    private checkContentSafety;
    /**
     * 基础内容检查（降级方案）
     */
    private basicContentCheck;
    /**
     * 脱敏敏感字段
     */
    private maskSensitiveFields;
    /**
     * 脱敏联系方式
     */
    private maskContactInfo;
    /**
     * 单值脱敏方法
     */
    private maskValue;
    private maskPhoneNumber;
    private maskWechatId;
    private maskEmail;
    private maskName;
    /**
     * 字段截断
     */
    private truncateFields;
    private truncateProductFields;
    /**
     * 价格合理性检查
     */
    private checkPriceReasonability;
    /**
     * 清洗接收到的社交需求数据
     */
    private sanitizeReceivedSocialNeed;
    /**
     * 清洗接收到的产品推广数据
     */
    private sanitizeReceivedProductPromotion;
    private createPassResult;
    private createFailResult;
    /**
     * 获取统计信息
     */
    getStats(): {
        config: BroadcastSecurityConfig;
        hasSecurityGateway: boolean;
        initialized: boolean;
    };
    /**
     * 更新配置
     */
    updateConfig(newConfig: Partial<BroadcastSecurityConfig>): void;
}
//# sourceMappingURL=broadcast-security.d.ts.map