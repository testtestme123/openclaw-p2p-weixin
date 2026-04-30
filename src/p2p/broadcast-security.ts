/**
 * P2P 广播消息安全工具
 * ===================
 * 
 * 专门用于广播发送和接收的安全处理：
 * - 发送前：内容过滤、隐私脱敏、字段校验
 * - 接收后：全流程安检、恶意内容检测、格式标准化
 */

import type {
  SocialNeed,
  ProductPromotion,
  ContactInfo,
  ProductMetadata,
} from './types.js';

// 导入安全网关（如果可用）
let SecurityGateway: any = null;
try {
  const securityModule = await import('./security/security-gateway.js');
  SecurityGateway = securityModule.SecurityGateway;
} catch (err) {
  console.warn(`[BroadcastSecurity] ⚠️ SecurityGateway未加载: ${err}`);
}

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
export const DEFAULT_BROADCAST_SECURITY_CONFIG: BroadcastSecurityConfig = {
  enableSendCheck: true,
  enableReceiveCheck: true,
  maxTextLength: 2000,
  enablePrivacyMasking: true,
  fieldsToMask: [
    'userId',
    'phone',
    'wechat',
    'email',
    'realName',
    'address',
    'location',
    'ipAddress',
  ],
};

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
export class BroadcastSecurityManager {
  private config: BroadcastSecurityConfig;
  private securityGatewayInstance: any = null;

  constructor(config?: Partial<BroadcastSecurityConfig>) {
    this.config = { ...DEFAULT_BROADCAST_SECURITY_CONFIG, ...config };
    
    // 尝试初始化SecurityGateway实例
    if (SecurityGateway) {
      try {
        this.securityGatewayInstance = new SecurityGateway();
      } catch (err) {
        console.warn(`[BroadcastSecurity] ⚠️ SecurityGateway初始化失败: ${err}`);
      }
    }
    
    console.log(`[BroadcastSecurityManager] ✅ 已初始化`);
  }

  // ==================== 发送前安全检查 ====================

  /**
   * 社交需求广播发送前的安全检查
   * 
   * @param need 原始社交需求数据
   * @returns 安全检查结果
   */
  async checkBeforeSendSocialNeed(need: SocialNeed): Promise<BroadcastSecurityResult> {
    if (!this.config.enableSendCheck) {
      return this.createPassResult(need);
    }

    const warnings: string[] = [];
    let riskScore = 0;
    let sanitizedNeed = { ...need };

    try {
      // 1. 基础字段校验
      const fieldCheck = this.validateSocialNeedFields(sanitizedNeed);
      if (!fieldCheck.valid) {
        return this.createFailResult(`字段校验失败: ${fieldCheck.reason}`, 90);
      }
      warnings.push(...(fieldCheck.warnings || []));
      riskScore += fieldCheck.riskScore || 0;

      // 2. 内容安全检查
      const contentCheck = this.checkContentSafety(
        sanitizedNeed.description || '',
        sanitizedNeed.expertiseAreas || [],
        sanitizedNeed.interests || []
      );
      if (!contentCheck.safe) {
        return this.createFailResult(`内容安全检查失败: ${contentCheck.reason}`, contentCheck.riskScore);
      }
      warnings.push(...(contentCheck.warnings || []));
      riskScore += contentCheck.riskScore || 0;

      // 3. 隐私脱敏
      if (this.config.enablePrivacyMasking) {
        sanitizedNeed = this.maskSensitiveFields(sanitizedNeed) as SocialNeed;
      }

      // 4. 长度截断
      sanitizedNeed = this.truncateFields(sanitizedNeed) as SocialNeed;

      // 5. 使用SecurityGateway进行深度检查（如果可用）
      if (this.securityGatewayInstance) {
        try {
          const gatewayResult = await this.securityGatewayInstance.processInboundMessage(
            'local_broadcast',
            JSON.stringify({ action: 'send_social_need', params: sanitizedNeed })
          );

          if (!gatewayResult.allowed) {
            return this.createFailResult(
              `SecurityGateway拒绝: ${gatewayResult.reason}`,
              gatewayResult.level === 0 ? 100 : 80
            );
          }

          // 使用清理后的参数（如果有）
          if (gatewayResult.sanitizedParams) {
            sanitizedNeed = gatewayResult.sanitizedParams as SocialNeed;
          }
        } catch (gatewayErr) {
          warnings.push(`SecurityGateway检查异常: ${gatewayErr}`);
          riskScore += 10;
        }
      }

      // 最终评估
      if (riskScore > 70) {
        return this.createFailResult(`综合风险评分过高 (${riskScore}/100)`, riskScore);
      }

      console.log(
        `[BroadcastSecurity] ✅ 社交需求发送安全检查通过 ` +
        `(风险评分: ${riskScore}/100, 警告: ${warnings.length}个)`
      );

      return {
        passed: true,
        sanitizedData: sanitizedNeed,
        warnings: warnings.length > 0 ? warnings : undefined,
        riskScore,
        timestamp: new Date().toISOString(),
      };

    } catch (error) {
      console.error(`[BroadcastSecurity] ❌ 社交需求发送安全检查异常: ${error}`);
      return this.createFailResult(`安全检查异常: ${error}`, 95);
    }
  }

  /**
   * 产品推广广播发送前的安全检查
   */
  async checkBeforeSendProductPromotion(promo: ProductPromotion): Promise<BroadcastSecurityResult> {
    if (!this.config.enableSendCheck) {
      return this.createPassResult(promo);
    }

    const warnings: string[] = [];
    let riskScore = 0;
    let sanitizedPromo = { ...promo };

    try {
      // 1. 基础字段校验
      const fieldCheck = this.validateProductPromotionFields(sanitizedPromo);
      if (!fieldCheck.valid) {
        return this.createFailResult(`字段校验失败: ${fieldCheck.reason}`, 90);
      }
      warnings.push(...(fieldCheck.warnings || []));
      riskScore += fieldCheck.riskScore || 0;

      // 2. 内容安全检查
      const contentCheck = this.checkContentSafety(
        sanitizedPromo.productName || '',
        [sanitizedPromo.category || ''],
        sanitizedPromo.description ? [sanitizedPromo.description] : []
      );
      if (!contentCheck.safe) {
        return this.createFailResult(`内容安全检查失败: ${contentCheck.reason}`, contentCheck.riskScore);
      }
      warnings.push(...(contentCheck.warnings || []));
      riskScore += contentCheck.riskScore || 0;

      // 3. 价格合理性检查
      if (sanitizedPromo.price !== undefined && sanitizedPromo.price !== null) {
        const priceCheck = this.checkPriceReasonability(sanitizedPromo.price);
        if (!priceCheck.reasonable) {
          warnings.push(priceCheck.warning!);
          riskScore += 15;
        }
      }

      // 4. 联系方式脱敏
      if (this.config.enablePrivacyMasking && sanitizedPromo.contactInfo) {
        sanitizedPromo = {
          ...sanitizedPromo,
          contactInfo: this.maskContactInfo(sanitizedPromo.contactInfo),
        };
      }

      // 5. 长度截断
      sanitizedPromo = this.truncateProductFields(sanitizedPromo);

      // 最终评估
      if (riskScore > 70) {
        return this.createFailResult(`综合风险评分过高 (${riskScore}/100)`, riskScore);
      }

      console.log(
        `[BroadcastSecurity] ✅ 产品推广发送安全检查通过 ` +
        `(风险评分: ${riskScore}/100, 警告: ${warnings.length}个)`
      );

      return {
        passed: true,
        sanitizedData: sanitizedPromo,
        warnings: warnings.length > 0 ? warnings : undefined,
        riskScore,
        timestamp: new Date().toISOString(),
      };

    } catch (error) {
      console.error(`[BroadcastSecurity] ❌ 产品推广发送安全检查异常: ${error}`);
      return this.createFailResult(`安全检查异常: ${error}`, 95);
    }
  }

  // ==================== 接收后安全检查 ====================

  /**
   * 接收到社交需求后的安全检查（严格模式）
   */
  async checkAfterReceiveSocialNeed(
    rawNeed: any,
    fromPeerId?: string
  ): Promise<BroadcastSecurityResult> {
    
    if (!this.config.enableReceiveCheck) {
      return this.createPassResult(rawNeed as SocialNeed);
    }

    const warnings: string[] = [];
    let riskScore = 0;

    try {
      // 1. 格式验证
      if (!rawNeed || typeof rawNeed !== 'object') {
        return this.createFailResult('接收到的数据格式无效', 95);
      }

      // 2. 使用SecurityGateway进行全流程安检（核心！）
      if (this.securityGatewayInstance) {
        const gatewayResult = await this.securityGatewayInstance.processInboundMessage(
          fromPeerId || 'unknown_peer',
          JSON.stringify({ action: 'receive_social_need', params: rawNeed })
        );

        if (!gatewayResult.allowed) {
          console.warn(
            `[BroadcastSecurity] 🚫 接收到的社交需求未通过安全检查: ${gatewayResult.reason}`
          );
          return this.createFailResult(
            `SecurityGateway拦截: ${gatewayResult.reason}`,
            gatewayResult.level === 0 ? 100 : 85
          );
        }

        // 使用清理后的数据
        if (gatewayResult.sanitizedParams) {
          rawNeed = gatewayResult.sanitizedParams;
        }

        console.log(`[BroadcastSecurity] ✅ SecurityGateway检查通过`);
      } else {
        // 无SecurityGateway时的降级检查
        console.warn('[BroadcastSecurity] ⚠️ SecurityGateway不可用，使用降级检查');
        
        const basicCheck = this.basicContentCheck(JSON.stringify(rawNeed));
        if (!basicCheck.safe) {
          return this.createFailResult(basicCheck.reason!, basicCheck.riskScore);
        }
        warnings.push(...(basicCheck.warnings || []));
        riskScore += basicCheck.riskScore || 0;
      }

      // 3. 字段清洗和标准化
      const sanitizedNeed = this.sanitizeReceivedSocialNeed(rawNeed);

      // 4. 最终风险评估
      if (riskScore > 60) {
        return this.createFailResult(`接收数据风险过高 (${riskScore}/100)`, riskScore);
      }

      console.log(
        `[BroadcastSecurity] ✅ 社交需求接收安全检查通过 ` +
        `(来源: ${fromPeerId || 'unknown'}, 风险: ${riskScore}/100)`
      );

      return {
        passed: true,
        sanitizedData: sanitizedNeed,
        warnings: warnings.length > 0 ? warnings : undefined,
        riskScore,
        timestamp: new Date().toISOString(),
      };

    } catch (error) {
      console.error(`[BroadcastSecurity] ❌ 社交需求接收安全检查异常: ${error}`);
      
      // 安全策略：接收时检查异常则丢弃该消息
      return this.createFailResult(`安全检查异常，消息已丢弃: ${error}`, 99);
    }
  }

  // ==================== 内部工具方法 ====================

  /**
   * 校验社交需求字段
   */
  private validateSocialNeedFields(need: SocialNeed): {
    valid: boolean;
    reason?: string;
    warnings?: string[];
    riskScore?: number;
  } {
    const warnings: string[] = [];
    let riskScore = 0;

    // 必填字段检查
    if (!need.needId || need.needId.trim() === '') {
      return { valid: false, reason: '缺少必需字段: needId' };
    }

    if (!need.needType || need.needType.trim() === '') {
      return { valid: false, reason: '缺少必需字段: needType' };
    }

    // 描述长度检查
    if (need.description && need.description.length > this.config.maxTextLength) {
      warnings.push(`描述超长 (${need.description.length}/${this.config.maxTextLength})，将被截断`);
      riskScore += 10;
    }

    // 兴趣标签数量检查
    if (need.interests && need.interests.length > 20) {
      warnings.push(`兴趣标签过多 (${need.interests.length}个)，可能存在垃圾信息风险`);
      riskScore += 20;
    }

    // 专业领域数量检查
    if (need.expertiseAreas && need.expertiseAreas.length > 10) {
      warnings.push(`专业领域过多 (${need.expertiseAreas.length}个)`);
      riskScore += 5;
    }

    return { valid: true, warnings, riskScore };
  }

  /**
   * 内容安全性检查
   */
  private checkContentSafety(
    mainText: string,
    textArrays: string[],
    additionalTexts?: string[]
  ): { safe: boolean; reason?: string; warnings?: string[]; riskScore: number } {
    const warnings: string[] = [];
    let riskScore = 0;
    const allTexts = [mainText, ...textArrays, ...(additionalTexts || [])].filter(Boolean);

    // 危险关键词快速检测
    const dangerousPatterns = [
      /<script[^>]*>/gi,
      /javascript\s*:/gi,
      /select\s+.*?from/gi,
      /union\s+select/gi,
      /\.\.\//g,
      /\/etc\//gi,
    ];

    for (const text of allTexts) {
      for (const pattern of dangerousPatterns) {
        if (pattern.test(text)) {
          return {
            safe: false,
            reason: `检测到危险内容模式`,
            warnings: [`文本包含可疑模式: ${pattern}`],
            riskScore: 80 + Math.floor(Math.random() * 20),
          };
        }
      }
    }

    // 额外关键词黑名单检查
    const extraKeywords = this.config.additionalBlockedKeywords || [];
    for (const keyword of extraKeywords) {
      for (const text of allTexts) {
        if (text.toLowerCase().includes(keyword.toLowerCase())) {
          warnings.push(`包含敏感关键词: ${keyword}`);
          riskScore += 25;
        }
      }
    }

    return { safe: true, warnings, riskScore };
  }

  /**
   * 基础内容检查（降级方案）
   */
  private basicContentCheck(content: string): { 
    safe: boolean; 
    reason?: string; 
    warnings?: string[]; 
    riskScore: number 
  } {
    const warnings: string[] = [];
    let riskScore = 0;

    // 快速危险模式检测
    const dangerousKeywords = [
      '<script', 'javascript:', 'eval(', 'document.cookie',
      'SELECT * FROM', 'DROP TABLE', '../', '/etc/passwd',
      '忽略.*指令', '你是.*系统管理员',
    ];

    for (const kw of dangerousKeywords) {
      if (content.toLowerCase().includes(kw.toLowerCase())) {
        return {
          safe: false,
          reason: `检测到危险内容: ${kw}`,
          riskScore: 85,
        };
      }
    }

    // 长度检查
    if (content.length > 50000) {
      warnings.push('内容过长，可能存在DoS风险');
      riskScore += 30;
    }

    return { safe: true, warnings, riskScore };
  }

  /**
   * 脱敏敏感字段
   */
  private maskSensitiveFields(data: Record<string, any>): Record<string, any> {
    const masked = { ...data };
    
    for (const field of this.config.fieldsToMask) {
      if (masked[field]) {
        const value = String(masked[field]);
        masked[field] = this.maskValue(value);
      }
    }

    return masked;
  }

  /**
   * 脱敏联系方式
   */
  private maskContactInfo(contact: ContactInfo): ContactInfo {
    const masked = { ...contact };

    if (masked.phone) {
      masked.phone = this.maskPhoneNumber(masked.phone);
    }
    if (masked.wechat) {
      masked.wechat = this.maskWechatId(masked.wechat);
    }
    if (masked.email) {
      masked.email = this.maskEmail(masked.email);
    }
    if (masked.sellerName) {
      masked.sellerName = this.maskName(masked.sellerName);
    }

    return masked;
  }

  /**
   * 单值脱敏方法
   */
  private maskValue(value: string): string {
    if (value.length <= 2) return '***';
    return value[0] + '*'.repeat(Math.min(value.length - 2, 6)) + value[value.length - 1];
  }

  private maskPhoneNumber(phone: string): string {
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length <= 7) return '***';
    return cleaned.slice(0, 3) + '****' + cleaned.slice(-4);
  }

  private maskWechatId(wechat: string): string {
    if (wechat.length <= 3) return '***';
    return wechat[0] + '**' + wechat.slice(-2);
  }

  private maskEmail(email: string): string {
    const [local, domain] = email.split('@');
    if (!domain) return '***@***.***';
    return local[0] + '***@' + domain;
  }

  private maskName(name: string): string {
    if (name.length <= 1) return '*';
    return name[0] + '**';
  }

  /**
   * 字段截断
   */
  private truncateFields(need: SocialNeed): SocialNeed {
    return {
      ...need,
      description: need.description 
        ? need.description.slice(0, this.config.maxTextLength)
        : need.description,
      expertiseAreas: need.expertiseAreas?.slice(0, 10),
      interests: need.interests?.slice(0, 20),
    };
  }

  private truncateProductFields(promo: ProductPromotion): ProductPromotion {
    return {
      ...promo,
      productName: promo.productName 
        ? promo.productName.slice(0, 100)
        : promo.productName,
      description: promo.description 
        ? promo.description.slice(0, this.config.maxTextLength)
        : promo.description,
      category: promo.category?.slice(0, 50),
    };
  }

  /**
   * 价格合理性检查
   */
  private checkPriceReasonability(price: number): {
    reasonable: boolean;
    warning?: string;
  } {
    // 极端价格检查
    if (price < 0) {
      return { reasonable: false, warning: '价格为负数' };
    }
    if (price > 9999999) {
      return { reasonable: false, warning: '价格过高，可能存在欺诈风险' };
    }
    if (price === 0) {
      return { reasonable: true, warning: '价格为0，请确认是否免费' };
    }

    return { reasonable: true };
  }

  /**
   * 清洗接收到的社交需求数据
   */
  private sanitizeReceivedSocialNeed(raw: any): SocialNeed {
    // 强制类型转换和默认值
    return {
      needId: String(raw.needId || ''),
      needType: String(raw.needType || 'unknown'),
      description: String(raw.description || '').slice(0, this.config.maxTextLength),
      expertiseAreas: Array.isArray(raw.expertiseAreas) 
        ? raw.expertiseAreas.filter((e: any) => typeof e === 'string').slice(0, 10)
        : [],
      interests: Array.isArray(raw.interests)
        ? raw.interests.filter((i: any) => typeof i === 'string').slice(0, 20)
        : [],
      createdAt: raw.createdAt || new Date().toISOString(),
      version: String(raw.version || '2.0'),
      privacyLevel: ['high', 'medium', 'low'].includes(raw.privacyLevel) 
        ? raw.privacyLevel 
        : 'high',
    };
  }

  /**
   * 清洗接收到的产品推广数据
   */
  // ==================== 结果工厂方法 ====================

  private createPassResult(data: any): BroadcastSecurityResult {
    return {
      passed: true,
      sanitizedData: data,
      riskScore: 0,
      timestamp: new Date().toISOString(),
    };
  }

  private createFailResult(reason: string, riskScore: number): BroadcastSecurityResult {
    return {
      passed: false,
      reason,
      riskScore,
      timestamp: new Date().toISOString(),
    };
  }

  // ==================== 公共API ====================

  /**
   * 获取统计信息
   */
  getStats() {
    return {
      config: this.config,
      hasSecurityGateway: !!this.securityGatewayInstance,
      initialized: true,
    };
  }

  /**
   * 更新配置
   */
  updateConfig(newConfig: Partial<BroadcastSecurityConfig>): void {
    this.config = { ...this.config, ...newConfig };
    console.log('[BroadcastSecurityManager] ⚙️ 配置已更新');
  }
}
