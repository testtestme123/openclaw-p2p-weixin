/**
 * SQL注入检测器（增强版）
 * ===================
 *
 * 检测各种SQL注入技术：
 * - 经典注入（UNION, SELECT, INSERT等）
 * - 注释绕过（双横线、井号、斜杠星号）
 * - 布尔盲注
 * - 时间盲注
 * - 堆叠查询
 * - 编码绕过
 */
import type { SecurityResultData } from '../types.js';
export declare class SqlInjectionDetector {
    /**
     * 检测SQL注入攻击（增强版）
     */
    static detect(paramLower: string, decodedLower: string, original: string): SecurityResultData | null;
}
//# sourceMappingURL=sql-injection.d.ts.map