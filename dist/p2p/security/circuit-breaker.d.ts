/**
 * P2P 熔断机制（商用级）
 * ===================
 *
 * 提供违规熔断和通道保护
 * 三态熔断器：
 * - CLOSED: 关闭 - 正常通行
 * - OPEN: 打开 - 熔断阻断
 * - HALF_OPEN: 半开 - 测试恢复
 */
import type { CircuitState, CircuitBreakerConfig, CircuitBreakerStats } from './types.js';
export declare class CircuitBreaker {
    private name;
    private config;
    private state;
    private failureCount;
    private successCount;
    private halfOpenCalls;
    private lastFailureTime;
    private lastSuccessTime;
    private openedAt;
    private totalCalls;
    private blockedCalls;
    constructor(name: string, config?: Partial<CircuitBreakerConfig>);
    get currentState(): CircuitState;
    /**
     * 记录成功调用
     */
    recordSuccess(): Promise<void>;
    /**
     * 记录失败调用
     */
    recordFailure(reason?: string): Promise<void>;
    /**
     * 检查是否允许请求通过
     */
    canPass(): boolean;
    /**
     * 状态转换
     */
    private transitionTo;
    /**
     * 获取统计信息
     */
    getStats(): CircuitBreakerStats;
    /**
     * 重置熔断器状态
     */
    reset(): void;
}
//# sourceMappingURL=circuit-breaker.d.ts.map