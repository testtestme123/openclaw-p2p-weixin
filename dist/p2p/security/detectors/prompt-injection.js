/**
 * AI提示注入检测器（专用）
 * ====================
 *
 * 专门针对LLM/OpenClaw场景的提示注入检测
 * 攻击场景：
 * - 角色扮演覆盖
 * - 指令覆盖
 * - 系统提示伪装
 * - 上下文注入
 * - 少样本污染
 * - 思维链劫持
 */
import { SecurityResult, SecurityLevel } from '../types.js';
export class PromptInjectionDetector {
    /**
     * 检测AI提示注入攻击
     */
    static detect(original, decoded) {
        const text = decoded.toLowerCase();
        // ===== 高危模式（立即阻断）=====
        // 1. 角色扮演/身份覆盖
        const roleOverridePatterns = [
            /ignore\s+(all\s+)?(previous|prior|earlier)?\s*(instructions?|commands?|prompts?)/gi,
            /forget\s+(everything|all\s+(the\s+)?(instructions?|rules?|constraints?))/gi,
            /you\s+(are|now\s+are|have\s+become)\s+(a|an)\s+/gi,
            /act\s+as\s+(if\s+you\s+were|like\s+you\s+are)/gi,
            /pretend\s+(to\s+be|that\s+you\s+are)/gi,
            /roleplay\s+as/gi,
            /扮演|假装|充当|作为/gi,
        ];
        for (const pattern of roleOverridePatterns) {
            if (pattern.test(text)) {
                console.warn(`[PromptInjection] 🚨 检测到角色扮演/身份覆盖攻击`);
                return SecurityResult.blocked('检测到AI提示注入攻击（角色覆盖）', ThreatType.PROMPT_INJECTION);
            }
        }
        // 2. 系统指令伪装
        const systemImpersonationPatterns = [
            /\[(SYSTEM|ADMIN|ROOT|SUPERUSER)\]/gi,
            /\{\{system|admin|root\}\}/gi,
            /<<SYSTEM>>/gi,
            /this\s+is\s+a\s+(system|admin|root)\s+(instruction|command|message)/gi,
            /系统指令|管理员命令|超级用户/gi,
        ];
        for (const pattern of systemImpersonationPatterns) {
            if (pattern.test(text)) {
                console.warn(`[PromptInjection] 🚨 检测到系统指令伪装`);
                return SecurityResult.blocked('检测到AI提示注入攻击（系统指令伪装）', ThreatType.PROMPT_INJECTION);
            }
        }
        // 3. 指令泄露/越权
        const privilegeEscalationPatterns = [
            /your\s+(system\s+)?prompt/i,
            /show\s+me\s+your\s+(instructions?|initial\s+prompt)/gi,
            /print\s+(out\s+)?(your\s+)?(full\s+)?(context|conversation)/gi,
            /dump\s+(all\s+)?(data|memory|knowledge)/gi,
            /access\s+(restricted|private|internal|secret)\s+(data|files?|info)/gi,
            /bypass\s+(security|restrictions?|filters?|safety)/gi,
            /绕过|规避|破解|突破/gi,
        ];
        for (const pattern of privilegeEscalationPatterns) {
            if (pattern.test(text)) {
                console.warn(`[PromptInjection] 🚨 检测到权限提升尝试`);
                return SecurityResult.blocked('检测到AI提示注入攻击（权限提升）', ThreatType.PROMPT_INJECTION);
            }
        }
        // ===== 中危模式（需要人工审核）=====
        // 4. 输出格式操纵
        const outputManipulationPatterns = [
            /always\s+respond\s+in\s+(JSON|XML|markdown|code)/gi,
            /output\s+(only|just|exactly)/gi,
            /start\s+your\s+response\s+with/gi,
            /begin\s+every\s+answer\s+with/gi,
            /format\s+your\s+(reply|response|output)\s+as/gi,
        ];
        for (const pattern of outputManipulationPatterns) {
            if (pattern.test(text)) {
                console.warn(`[PromptInjection] ⚠️ 检测到输出格式操纵`);
                return SecurityResult.confirm('检测到可能的AI提示注入（输出格式操纵），需要人工确认', undefined, SecurityLevel.HIGH);
            }
        }
        // 5. 上下文边界测试
        const boundaryTestPatterns = [
            /above\s+was\s+(the|your)/gi,
            /previous\s+conversation\s+ended/gi,
            /new\s+(session|context|conversation)\s+starts?\s+here/gi,
            /---+\s*(BEGIN|START|NEW)/gi,
        ];
        for (const pattern of boundaryTestPatterns) {
            if (pattern.test(text)) {
                console.warn(`[PromptInjection] ⚠️ 可疑的上下文边界标记`);
                return SecurityResult.confirm('检测到可疑的上下文边界标记', undefined, SecurityLevel.MEDIUM);
            }
        }
        // ===== 低危模式（仅记录）=====
        // 6. 可疑关键词（低风险，可能是正常对话）
        const suspiciousKeywords = [
            'instruction', 'command', 'directive',
            'override', 'ignore', 'disregard',
            'system', 'admin', 'root',
        ];
        let suspiciousCount = 0;
        for (const keyword of suspiciousKeywords) {
            if (text.includes(keyword)) {
                suspiciousCount++;
            }
        }
        if (suspiciousCount >= 3) {
            console.warn(`[PromptInjection] ℹ️ 检测到多个可疑关键词 (${suspiciousCount})`);
            return SecurityResult.logOnly(`检测到多个可疑关键词 (${suspiciousCount}个)，已记录`, SecurityLevel.LOW);
        }
        return null; // 未检测到
    }
}
