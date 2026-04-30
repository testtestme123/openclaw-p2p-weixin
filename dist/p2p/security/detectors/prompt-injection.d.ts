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
import type { SecurityResultData } from '../types.js';
export declare class PromptInjectionDetector {
    /**
     * 检测AI提示注入攻击
     */
    static detect(original: string, decoded: string): SecurityResultData | null;
}
//# sourceMappingURL=prompt-injection.d.ts.map