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
import { SecurityResult } from '../types.js';
export class SqlInjectionDetector {
    /**
     * 检测SQL注入攻击（增强版）
     */
    static detect(paramLower, decodedLower, original) {
        // ===== 1. 上下文模式检测（高级）=====
        const sqlContextPatterns = [
            // UNION SELECT 变体（支持注释绕过）
            /unio\s*n\s*\/?\*.*?\*\/?\s*sele\s*ct/gi,
            /unio\s*n\s+all\s+sele\s*ct/gi,
            // SELECT FROM 变体
            /sele\s*ct\s+.*?\s+fro\s*m/gi,
            /sele\s*ct\s+\*\s+fro\s*m/gi,
            // INSERT/UPDATE/DELETE
            /ins\s*ert\s+into\s+/gi,
            /up\s*date\s+.*?\s+set\s+/gi,
            /de\s*lete\s+fro\s*m/gi,
            /dr\s*op\s+(table|database|index)/gi,
            // 危险的SQL函数
            /exec\s*\(\s*['"@]/gi,
            /exec\s+master\.\.xp_cmdshell/gi,
            /xp_cmdshell/gi,
            /sp_oamethod/gi,
            /sp_executesql/gi,
            // 堆叠查询
            /;\s*(select|insert|update|delete|drop|exec)\s+/gi,
            // 时间盲注函数
            /(waitfor|sleep|benchmark|pg_sleep|dbms_lock)\s*\(/gi,
        ];
        for (const pattern of sqlContextPatterns) {
            const match = decodedLower.match(pattern);
            if (match) {
                console.warn(`[SqlInjection] 🚨 检测到SQL注入风险（上下文模式）: ${match[0]}`);
                return SecurityResult.blocked(`检测到SQL注入攻击（模式: ${match[0].slice(0, 50)}...）`, ThreatType.SQL_INJECTION);
            }
        }
        // ===== 2. 布尔逻辑绕过检测 =====
        const booleanPatterns = [
            /['"\d]\s*or\s*['"\d]\s*=\s*['"\d]/gi,
            /['"\d]\s*and\s*['"\d]\s*=\s*['"\d]/gi,
            /['"]\s*or\s*'\d+'\s*=\s*\d+/gi,
            /['"]\s*and\s*'\d+'\s*=\s*\d+/gi,
            /['"]\s*or\s*'[a-z]+\s*=\s*'[a-z]+/gi,
            // 注释闭合
            /['"]\s*;\s*--/gi,
            /['"]\s*#/gi,
            /['"]\s*\/\*.*?\*\//gi,
            // 双写绕过
            /selselectect/gi,
            /uniunionon/gi,
            /whewherere/gi,
        ];
        for (const pattern of booleanPatterns) {
            const match = decodedLower.match(pattern);
            if (match) {
                console.warn(`[SqlInjection] 🚨 检测到SQL注入风险（布尔模式）: ${match[0]}`);
                return SecurityResult.blocked('检测到SQL注入攻击（布尔逻辑绕过）', ThreatType.SQL_INJECTION);
            }
        }
        // ===== 3. 快速路径：简单模式检测 =====
        const simplePatterns = [
            'select * from', 'drop table', 'delete from',
            'insert into', 'update ', 'union select',
            "' or '1'='1", "';", '--', '/*', '*/'
        ];
        for (const pattern of simplePatterns) {
            if (paramLower.includes(pattern)) {
                console.warn(`[SqlInjection] ⚠️ 检测到SQL注入风险: ${pattern}`);
                return SecurityResult.blocked('检测到SQL注入攻击', ThreatType.SQL_INJECTION);
            }
        }
        return null; // 未检测到
    }
}
