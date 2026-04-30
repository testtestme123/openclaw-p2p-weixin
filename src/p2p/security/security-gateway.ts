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

import type {
  SecurityConfig,
  SecurityResultData,
  ThreatType,
  ViolationRecord,
  SecurityContext,
} from './types.js';
import { DEFAULT_SECURITY_CONFIG } from './constants.js';
import { SecurityResult, SecurityLevel, ActionType } from './types.js';

// 导入专业检测器
import { SqlInjectionDetector } from './detectors/sql-injection.js';
import { XssDetector } from './detectors/xss-detector.js';
import { PathTraversalDetector } from './detectors/path-traversal.js';
import { PromptInjectionDetector } from './detectors/prompt-injection.js';

export class SecurityException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SecurityException';
  }
}

export class SecurityGateway {
  private config: SecurityConfig;
  
  /** 违规计数 */
  private violationCount = 0;
  
  /** 违规历史记录 */
  private violationHistory: ViolationRecord[] = [];
  
  /** 临时禁用的用户 {peerId: blockedAt} */
  private temporarilyBlockedUsers: Map<string, Date> = new Map();
  
  /** 熔断冷却时间（秒），默认2小时 */
  private readonly CIRCUIT_BREAK_COOLDOWN_SECONDS: number;

  constructor(config?: Partial<SecurityConfig>) {
    this.config = { ...DEFAULT_SECURITY_CONFIG, ...config };
    this.CIRCUIT_BREAK_COOLDOWN_SECONDS = this.config.circuitBreakCooldownSeconds || 7200;
    
    console.log(`[SecurityGateway] ✅ 已初始化 (熔断冷却时间: ${this.CIRCUIT_BREAK_COOLDOWN_SECONDS}秒)`);
  }

  /**
   * 处理入站消息（全流程安检）- 核心方法
   */
  async processInboundMessage(
    peerId: string,
    data: string,
    context?: SecurityContext
  ): Promise<SecurityResultData> {
    try {
      // ===== 第0步：临时禁用检查（熔断冷却期）=====
      const blockCheck = this.checkTemporaryBlock(peerId);
      if (blockCheck.blocked) {
        return SecurityResult.blocked(
          `用户处于安全熔断冷却期，剩余 ${blockCheck.remainingSeconds} 秒`,
          ThreatType.SUSPICIOUS,
          SecurityLevel.CRITICAL
        );
      }

      // ===== 第1步：消息大小检查 =====
      if (!this.checkSize(data)) {
        await this.recordViolation(peerId, '消息超长', ThreatType.OVERSIZED);
        return SecurityResult.blocked(
          `消息大小超过限制 ${this.config.maxMessageSize} bytes`,
          ThreatType.OVERSIZED,
          SecurityLevel.CRITICAL
        );
      }

      // ===== 第2步：格式验证 =====
      let messageObj: any;
      try {
        messageObj = JSON.parse(data);
      } catch {
        messageObj = { action: 'chat', params: { text: data } };
      }

      // ===== 第3步：动作白名单检查 =====
      const action = messageObj.action || 'chat';
      if (!this.config.allowedActions.has(action)) {
        await this.recordViolation(peerId, `非法动作: ${action}`, ThreatType.UNAUTHORIZED);
        return SecurityResult.blocked(
          `动作 '${action}' 不在白名单中`,
          ThreatType.UNAUTHORIZED,
          SecurityLevel.CRITICAL
        );
      }

      // ===== 第4步：参数校验 =====
      const params = messageObj.params || {};
      if (!this.validateParams(action, params)) {
        return SecurityResult.blocked(
          '参数校验失败',
          ThreatType.INVALID_FORMAT,
          SecurityLevel.HIGH
        );
      }

      // ===== 第5步：内容安全检查（核心！）=====
      const contentCheck = await this.checkContentSecurity(params);
      if (!contentCheck.allowed) {
        await this.recordViolation(
          peerId,
          contentCheck.reason!,
          contentCheck.threatType!
        );
        return contentCheck;
      }

      // ===== 第6步：高危操作确认 =====
      if (this.config.highRiskActions.has(action)) {
        return SecurityResult.confirm(
          `收到来自 ${peerId} 的高危操作请求: ${action}`,
          params
        );
      }

      // ===== 第7步：通过所有检查 =====
      console.log(`[SecurityGateway] ✅ 消息通过安检: ${action} from ${peerId}`);
      
      return SecurityResult.allow(params);

    } catch (error) {
      console.error(`[SecurityGateway] ❌ 安检过程异常: ${error}`);
      
      if (error instanceof SecurityException) {
        throw error;
      }
      
      await this.recordViolation(peerId, `安检异常: ${error}`, ThreatType.SUSPICIOUS);
      
      return SecurityResult.blocked(
        `安全检查异常: ${error}`,
        ThreatType.SUSPICIOUS,
        SecurityLevel.CRITICAL
      );
    }
  }

  /**
   * 内容安全检查（调用各专业检测器）
   */
  private async checkContentSecurity(params: Record<string, any>): Promise<SecurityResultData> {
    const paramStr = JSON.stringify(params);
    const paramStrLower = paramStr.toLowerCase();

    // 解码混淆内容（URL编码、HTML实体等）
    const decodedStr = this.decodeObfuscatedContent(paramStr);
    const decodedLower = decodedStr.toLowerCase();

    // 1. SQL注入检测（增强版）
    const sqlResult = SqlInjectionDetector.detect(paramStrLower, decodedLower, paramStr);
    if (sqlResult) return sqlResult;

    // 2. XSS检测（增强版）
    const xssResult = XssDetector.detect(paramStrLower, decodedLower, paramStr);
    if (xssResult) return xssResult;

    // 3. 路径遍历检测（增强版）
    const pathResult = PathTraversalDetector.detect(paramStrLower, decodedLower);
    if (pathResult) return pathResult;

    // 4. AI提示注入检测（新增！专门针对OpenClaw场景）
    const promptResult = PromptInjectionDetector.detect(paramStr, decodedStr);
    if (promptResult) return promptResult;

    // 5. 关键词黑名单（支持解码后检测）
    for (const keyword of this.config.blockedKeywords) {
      const kwLower = keyword.toLowerCase();
      if (paramStrLower.includes(kwLower)) {
        console.warn(`[SecurityGateway] ⚠️ 检测到危险关键词: ${keyword}`);
        return SecurityResult.blocked(
          `检测到危险内容: ${keyword}`,
          ThreatType.MALICIOUS_CODE,
          SecurityLevel.CRITICAL
        );
      }
      if (decodedLower.includes(kwLower)) {
        console.warn(`[SecurityGateway] ⚠️ 检测到危险关键词（编码绕过）: ${keyword}`);
        return SecurityResult.blocked(
          `检测到危险内容（编码绕过）: ${keyword}`,
          ThreatType.MALICIOUS_CODE,
          SecurityLevel.CRITICAL
        );
      }
    }

    // 所有检查通过
    return SecurityResult.allow();
  }

  /**
   * 检查消息大小
   */
  private checkSize(data: string): boolean {
    const size = new Blob([data]).size;
    return size <= this.config.maxMessageSize;
  }

  /**
   * 校验参数（简化版Schema验证）
   */
  private validateParams(action: string, params: Record<string, any>): boolean {
    // 基础参数类型和范围检查
    for (const [key, value] of Object.entries(params)) {
      if (typeof value === 'string' && value.length > this.config.maxTextLength) {
        console.warn(`[SecurityGateway] ⚠️ 参数超长: ${key} (${value.length})`);
        return false;
      }
    }
    
    return true;
  }

  /**
   * 解码混淆的内容
   */
  private decodeObfuscatedContent(content: string): string {
    let decoded = content;
    
    // URL解码（多次尝试，最多3次）
    for (let i = 0; i < 3; i++) {
      try {
        const newDecoded = decodeURIComponent(decoded);
        if (newDecoded === decoded) break;
        decoded = newDecoded;
      } catch {
        break;
      }
    }

    // HTML实体解码
    try {
      const textArea = document ? document.createElement('textarea') : null;
      if (textArea) {
        textArea.innerHTML = decoded;
        decoded = textArea.value;
      }
    } catch {
      // 忽略错误
    }

    // 移除注释（SQL注释、JS注释等）
    decoded = decoded.replace(/\/\*.*?\*\//gs, '');
    decoded = decoded.replace(/--[^\n]*/g, '');
    decoded = decoded.replace(/#\s*[^\n]*/g, '');

    return decoded;
  }

  /**
   * 检查临时禁用状态
   */
  private checkTemporaryBlock(peerId: string): { blocked: boolean; remainingSeconds: number } {
    const blockedAt = this.temporarilyBlockedUsers.get(peerId);
    
    if (!blockedAt) {
      return { blocked: false, remainingSeconds: 0 };
    }

    const now = new Date();
    const elapsed = (now.getTime() - blockedAt.getTime()) / 1000;

    if (elapsed < this.CIRCUIT_BREAK_COOLDOWN_SECONDS) {
      const remaining = Math.floor(this.CIRCUIT_BREAK_COOLDOWN_SECONDS - elapsed);
      console.warn(
        `[SecurityGateway] 🔒 用户 ${peerId} 仍处于禁用状态 | ` +
        `剩余 ${remaining} 秒 (${Math.floor(remaining / 60)}分钟${remaining % 60}秒)`
      );
      return { blocked: true, remainingSeconds: remaining };
    } else {
      // 冷却期已过，自动恢复
      this.temporarilyBlockedUsers.delete(peerId);
      this.violationCount = 0;
      this.violationHistory = [];
      console.info(
        `[SecurityGateway] 🔓 用户 ${peerId} 的冷却期已结束，通道已重新开放 ` +
        `(禁用时长: ${Math.floor(elapsed)}秒)`
      );
      return { blocked: false, remainingSeconds: 0 };
    }
  }

  /**
   * 记录违规行为
   */
  async recordViolation(
    peerId: string,
    reason: string,
    threatType: ThreatType
  ): Promise<boolean> {
    let shouldCircuitBreak = false;

    this.violationCount++;

    const violationRecord: ViolationRecord = {
      peerId,
      reason,
      threatType,
      timestamp: new Date().toISOString(),
      count: this.violationCount,
    };
    this.violationHistory.push(violationRecord);

    // 检查熔断条件
    if (this.violationCount >= this.config.violationLimit) {
      shouldCircuitBreak = true;
    }

    console.warn(
      `[SecurityGateway] 🚨 [安全拦截] ${reason} | 来源: ${peerId} | ` +
      `累计违规: ${this.violationCount}`
    );

    if (shouldCircuitBreak) {
      this.temporarilyBlockedUsers.set(peerId, new Date());
      const cooldownMinutes = Math.floor(this.CIRCUIT_BREAK_COOLDOWN_SECONDS / 60);
      console.critical(
        `[SecurityGateway] 💥 安全熔断触发: 连续违规 ${this.violationCount} 次 | ` +
        `用户 ${peerId} 已被临时禁用 ${cooldownMinutes} 分钟`
      );
      throw new SecurityException(
        `安全熔断：来自 ${peerId} 的连续违规，已临时禁用（${cooldownMinutes}分钟后自动恢复）`
      );
    }

    return shouldCircuitBreak;
  }

  /**
   * 获取违规统计摘要
   */
  getViolationSummary(): {
    totalViolations: number;
    recentViolations: ViolationRecord[];
    threshold: number;
    temporarilyBlockedUsers: number;
    blockedUserIds: string[];
  } {
    return {
      totalViolations: this.violationCount,
      recentViolations: this.violationHistory.slice(-10),
      threshold: this.config.violationLimit,
      temporarilyBlockedUsers: this.temporarilyBlockedUsers.size,
      blockedUserIds: Array.from(this.temporarilyBlockedUsers.keys()),
    };
  }

  /**
   * 重置违规计数
   */
  resetViolations(): void {
    this.violationCount = 0;
    this.violationHistory = [];
    console.log('[SecurityGateway] ♻️ 违规计数已重置');
  }

  /**
   * 手动解除用户禁用（管理员操作）
   */
  manuallyUnblockUser(peerId: string): boolean {
    if (this.temporarilyBlockedUsers.has(peerId)) {
      this.temporarilyBlockedUsers.delete(peerId);
      this.violationCount = 0;
      this.violationHistory = [];
      console.log(`[SecurityGateway] 🔓 [手动解禁] 用户 ${peerId} 已被手动解除禁用`);
      return true;
    }

    console.warn(`[SecurityGateway] ℹ️ [手动解禁] 用户 ${peerId} 不在禁用列表中，无需操作`);
    return false;
  }

  /**
   * 获取所有被临时禁用的用户及其状态
   */
  getAllBlockedUsers(): Record<string, {
    blockedAt: string;
    elapsedSeconds: number;
    remainingSeconds: number;
    remainingMinutes: number;
  }> {
    const result: Record<string, any> = {};
    const now = new Date();

    for (const [user_id, blockedAt] of this.temporarilyBlockedUsers.entries()) {
      const elapsed = (now.getTime() - blockedAt.getTime()) / 1000;

      if (elapsed >= this.CIRCUIT_BREAK_COOLDOWN_SECONDS) {
        this.temporarilyBlockedUsers.delete(user_id);
        continue;
      }

      result[user_id] = {
        blockedAt: blockedAt.toISOString(),
        elapsedSeconds: Math.floor(elapsed),
        remainingSeconds: Math.floor(this.CIRCUIT_BREAK_COOLDOWN_SECONDS - elapsed),
        remainingMinutes: Math.floor((this.CIRCUIT_BREAK_COOLDOWN_SECONDS - elapsed) / 60),
      };
    }

    return result;
  }
}
