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
import type { SecurityResultData } from '../types.js';
export declare class PathTraversalDetector {
    /**
     * 检测路径遍历攻击（增强版）
     */
    static detect(paramLower: string, decodedLower: string): SecurityResultData | null;
}
//# sourceMappingURL=path-traversal.d.ts.map