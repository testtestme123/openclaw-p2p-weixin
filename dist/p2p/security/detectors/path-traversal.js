/**
 * 路径遍历检测器（增强版）
 * =====================
 *
 * 检测各种路径遍历技术：
 * - 经典 ../ ..\\ 绕过
 * - URL编码绕过
 * - Unicode绕过
 * - 空字节注入
 * - 双写绕过
 */
import { SecurityResult } from '../types.js';
export class PathTraversalDetector {
    /**
     * 检测路径遍历攻击（增强版）
     */
    static detect(paramLower, decodedLower) {
        // ===== 1. 解码多层URL编码（最多5层）=====
        let fullyDecoded = decodedLower;
        try {
            for (let i = 0; i < 5; i++) {
                const newDecoded = decodeURIComponent(fullyDecoded);
                if (newDecoded === fullyDecoded)
                    break;
                fullyDecoded = newDecoded;
            }
        }
        catch {
            // 忽略解码错误
        }
        // ===== 2. 检测经典路径遍历模式 =====
        const traversalPatterns = [
            // 经典 ../ ..\ （支持多编码）
            /\.\.[/\\]/gi,
            /%2e%2e[/\\%2f%5c]/gi,
            /%252e%252e/gi,
            /\.\.\.\.[/\\]/gi,
            /\.{2,}[/\\]/gi,
            // Unicode编码
            /%c0%ae%c0%ae/gi,
            /%ef%bc%8e%ef%bc%8e/gi, // 全角点号
            // 空字节绕过（针对旧系统）
            /\x00/gi,
            /%00/gi,
        ];
        for (const pattern of traversalPatterns) {
            // 在原始参数中检测
            const match1 = paramLower.match(pattern);
            if (match1) {
                console.warn(`[PathTraversal] 🚨 检测到路径遍历风险: ${match1[0]}`);
                return SecurityResult.blocked('检测到路径遍历攻击', ThreatType.PATH_TRAVERSAL);
            }
            // 在完全解码后的字符串中检测
            const match2 = fullyDecoded.match(pattern);
            if (match2) {
                console.warn(`[PathTraversal] 🚨 检测到路径遍历风险（解码后）: ${match2[0]}`);
                return SecurityResult.blocked('检测到路径遍历攻击（编码绕过）', ThreatType.PATH_TRAVERSAL);
            }
        }
        // ===== 3. 检测敏感系统文件访问 =====
        const sensitiveFiles = [
            // Unix/Linux
            /\/etc\/passwd/gi,
            /\/etc\/shadow/gi,
            /\/etc\/hosts/gi,
            /\/proc\/self\//gi,
            /\/proc\/\d+\//gi,
            /\.ssh\//gi,
            /\.bash_history/gi,
            /\/var\/log\//gi,
            // Windows
            /[a-z]:[/\\]windows/gi,
            /[a-z]:[/\\]winnt/gi,
            /[a-z]:[/\\]system32/gi,
            /config\\sam/gi,
            /config\\system/gi,
            /config\\software/gi,
            /\\\\?\\globalroot/gi, // Windows设备路径
            // Web服务器敏感文件
            /web\.config/gi,
            /\.htaccess/gi,
            /\.htpasswd/gi,
            /\.git\//gi,
            /\.svn\//gi,
            /\.env/gi,
        ];
        for (const pattern of sensitiveFiles) {
            const match = fullyDecoded.match(pattern);
            if (match) {
                console.warn(`[PathTraversal] 🚨 检测到敏感文件访问: ${match[0]}`);
                return SecurityResult.blocked('检测到敏感系统文件访问', ThreatType.PATH_TRAVERSAL);
            }
        }
        // ===== 4. 快速路径：简单模式检测 =====
        const simplePathPatterns = [
            '../', '..\\', '/etc/passwd', 'c:\\windows', '/proc/'
        ];
        for (const pattern of simplePathPatterns) {
            if (paramLower.includes(pattern)) {
                console.warn(`[PathTraversal] ⚠️ 检测到路径遍历风险: ${pattern}`);
                return SecurityResult.blocked('检测到路径遍历攻击', ThreatType.PATH_TRAVERSAL);
            }
        }
        return null; // 未检测到
    }
}
