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
import { SecurityResult } from '../types.js';
export class XssDetector {
    /**
     * 检测XSS攻击（增强版）
     */
    static detect(paramLower, decodedLower, original) {
        // ===== 1. 危险HTML标签检测 =====
        const dangerousTags = [
            // script标签（各种变体）
            /<\s*script[^>]*>/gi,
            /<\s*\/\s*script\s*>/gi,
            /<\s*script\s+[^>]*src\s*=/gi,
            // iframe
            /<\s*iframe[^>]*>/gi,
            // object/embed
            /<\s*object[^>]*>/gi,
            /<\s*embed[^>]*>/gi,
            // svg（可能包含脚本）
            /<\s*svg[^>]*on\w+\s*=/gi,
            // math（可能包含脚本）
            /<\s*math[^>]*>/gi,
        ];
        for (const pattern of dangerousTags) {
            const match = decodedLower.match(pattern);
            if (match) {
                console.warn(`[XssDetector] 🚨 检测到XSS风险（危险标签）: ${match[0]}`);
                return SecurityResult.blocked(`检测到XSS攻击（危险HTML标签: ${match[0]}）`, ThreatType.XSS);
            }
        }
        // ===== 2. JavaScript伪协议检测 =====
        const jsProtocolPatterns = [
            /javascript\s*:/gi,
            /data\s*:\s*text\/html/gi,
            /data\s*:\s*text\/javascript/gi,
            /vbscript\s*:/gi,
            /mocha\s*:/gi,
            /livescript\s*:/gi,
        ];
        for (const pattern of jsProtocolPatterns) {
            if (pattern.test(decodedLower)) {
                console.warn(`[XssDetector] 🚨 检测到XSS风险（JS伪协议）`);
                return SecurityResult.blocked('检测到XSS攻击（JavaScript伪协议）', ThreatType.XSS);
            }
        }
        // ===== 3. 事件处理器注入检测 =====
        const eventPatterns = [
            // 通用事件处理器
            /on\w+\s*=\s*['"`]\s*javascript:/gi,
            /on\w+\s*=\s*['"`]\s*alert\s*\(/gi,
            /on\w+\s*=\s*['"`]\s*eval\s*\(/gi,
            /on\w+\s*=\s*['"`]\s*document\./gi,
            /on\w+\s*=\s*['"`]\s*window\./gi,
            /on\w+\s*=\s*['"`]\s*location\./gi,
            // 具体事件处理器
            /onerror\s*=/gi,
            /onload\s*=/gi,
            /onclick\s*=/gi,
            /onmouseover\s*=/gi,
            /onfocus\s*=/gi,
            /onblur\s*=/gi,
            /onchange\s*=/gi,
            /onsubmit\s*=/gi,
            /onkey\w+\s*=/gi,
            /onmouse\w+\s*=/gi,
            // 宽松匹配
            /on\w+\s*=\s*[^>]*alert\s*\(/gi,
            /on\w+\s*=\s*[^>]*confirm\s*\(/gi,
            /on\w+\s*=\s*[^>]*prompt\s*\(/gi,
        ];
        for (const pattern of eventPatterns) {
            const match = decodedLower.match(pattern);
            if (match) {
                console.warn(`[XssDetector] 🚨 检测到XSS风险（事件处理器）: ${match[0]}`);
                return SecurityResult.blocked('检测到XSS攻击（事件处理器注入）', ThreatType.XSS);
            }
        }
        // ===== 4. 危险JavaScript函数检测 =====
        const dangerousFunctions = [
            /eval\s*\(/gi,
            /execscript\s*\(/gi,
            /expression\s*\(/gi,
            /timeout\s*\(\s*['"`][^'"`]*['"`]\s*\)/gi,
            /function\s*\(\s*\)\s*\{[^}]*alert/gi,
            /new\s+function\s*\(\s*\)\s*\{/gi,
            // ES6相关
            /settimeout\s*\(\s*`[^`]*alert/gi,
            /setinterval\s*\(\s*`[^`]*alert/gi,
        ];
        for (const pattern of dangerousFunctions) {
            const match = decodedLower.match(pattern);
            if (match) {
                console.warn(`[XssDetector] 🚨 检测到XSS风险（危险JS函数）: ${match[0]}`);
                return SecurityResult.blocked('检测到XSS攻击（危险JavaScript函数）', ThreatType.XSS);
            }
        }
        // ===== 5. HTML实体编码绕过检测 =====
        const htmlEntityPatterns = [
            /&\s*#\s*x\s*0*5\s*c/gi,
            /&\s*#\s*9\s*2/gi,
            /&\s*#\s*x\s*0*7\s*3/gi,
            /&\s*#\s*1\s*1\s*5/gi,
            /&\s*#\s*x\s*0*6\s*6/gi,
            /&\s*#\s*1\s*0\s*2/gi,
        ];
        for (const pattern of htmlEntityPatterns) {
            if (pattern.test(original)) {
                console.warn('[XssDetector] 🚨 检测到XSS风险（HTML实体编码绕过）');
                return SecurityResult.blocked('检测到XSS攻击（HTML实体编码绕过）', ThreatType.XSS);
            }
        }
        // ===== 6. 快速路径：简单模式检测 =====
        const simpleXssPatterns = [
            '<script', 'javascript:', 'onerror=', 'onload=',
            'onclick=', 'onmouseover=', 'eval(', 'document.cookie'
        ];
        for (const pattern of simpleXssPatterns) {
            if (paramLower.includes(pattern)) {
                console.warn(`[XssDetector] ⚠️ 检测到XSS风险: ${pattern}`);
                return SecurityResult.blocked('检测到XSS攻击', ThreatType.XSS);
            }
        }
        return null; // 未检测到
    }
}
