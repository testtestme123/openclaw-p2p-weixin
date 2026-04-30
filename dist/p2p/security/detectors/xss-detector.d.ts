/**
 * XSS跨站脚本检测器（增强版）
 * ==========================
 *
 * 检测各种XSS技术：
 * - 反射型XSS
 * - 存储型XSS
 * - DOM型XSS
 * - 编码绕过（HTML实体、URL编码、Unicode等）
 * - 事件处理器注入
 */
import type { SecurityResultData } from '../types.js';
export declare class XssDetector {
    /**
     * 检测XSS攻击（增强版）
     */
    static detect(paramLower: string, decodedLower: string, original: string): SecurityResultData | null;
}
//# sourceMappingURL=xss-detector.d.ts.map