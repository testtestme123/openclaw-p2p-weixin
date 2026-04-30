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
export class CircuitBreaker {
    name;
    config;
    state = CircuitState.CLOSED;
    failureCount = 0;
    successCount = 0;
    halfOpenCalls = 0;
    lastFailureTime = null;
    lastSuccessTime = null;
    openedAt = null;
    totalCalls = 0;
    blockedCalls = 0;
    constructor(name, config) {
        this.name = name;
        this.config = {
            failureThreshold: 5,
            successThreshold: 3,
            timeoutSeconds: 60,
            halfOpenMaxCalls: 3,
            cooldownSeconds: 7200,
            ...config,
        };
        console.log(`[CircuitBreaker:${this.name}] ✅ 已初始化`);
    }
    get currentState() {
        return this.state;
    }
    /**
     * 记录成功调用
     */
    async recordSuccess() {
        if (this.state === CircuitState.HALF_OPEN) {
            this.successCount++;
            if (this.successCount >= this.config.successThreshold) {
                this.transitionTo(CircuitState.CLOSED);
                console.log(`[CircuitBreaker:${this.name}] ✅ 熔断器已恢复`);
            }
        }
        else if (this.state === CircuitState.CLOSED) {
            this.lastSuccessTime = new Date();
        }
    }
    /**
     * 记录失败调用
     */
    async recordFailure(reason) {
        this.failureCount++;
        this.lastFailureTime = new Date();
        if (this.state === CircuitState.CLOSED) {
            if (this.failureCount >= this.config.failureThreshold) {
                this.transitionTo(CircuitState.OPEN);
                console.error(`[CircuitBreaker:${this.name}] 🚨 熔断触发: 连续失败 ${this.failureCount} 次` +
                    (reason ? ` (${reason})` : ''));
            }
        }
        else if (this.state === CircuitState.HALF_OPEN) {
            this.transitionTo(CircuitState.OPEN); // 半开状态失败直接回到打开
        }
    }
    /**
     * 检查是否允许请求通过
     */
    canPass() {
        this.totalCalls++;
        switch (this.state) {
            case CircuitState.CLOSED:
                return true;
            case CircuitState.OPEN:
                // 检查是否超时，可以进入半开状态
                if (this.openedAt) {
                    const elapsed = (Date.now() - this.openedAt.getTime()) / 1000;
                    if (elapsed >= this.config.timeoutSeconds) {
                        this.transitionTo(CircuitState.HALF_OPEN);
                        return true; // 允许一次测试请求
                    }
                }
                this.blockedCalls++;
                return false; // 仍在熔断中
            case CircuitState.HALF_OPEN:
                // 限制半开状态的请求数量
                if (this.halfOpenCalls < this.config.halfOpenMaxCalls) {
                    this.halfOpenCalls++;
                    return true;
                }
                this.blockedCalls++;
                return false;
            default:
                this.blockedCalls++;
                return false;
        }
    }
    /**
     * 状态转换
     */
    transitionTo(newState) {
        const oldState = this.state;
        this.state = newState;
        switch (newState) {
            case CircuitState.OPEN:
                this.openedAt = new Date();
                break;
            case CircuitState.CLOSED:
                this.failureCount = 0;
                this.successCount = 0;
                this.halfOpenCalls = 0;
                this.openedAt = null;
                break;
            case CircuitState.HALF_OPEN:
                this.successCount = 0;
                this.halfOpenCalls = 0;
                break;
        }
        console.log(`[CircuitBreaker:${this.name}] 🔄 状态变化: ` +
            `${CircuitState[oldState]} → ${CircuitState[newState]}`);
    }
    /**
     * 获取统计信息
     */
    getStats() {
        return {
            state: this.state,
            failureCount: this.failureCount,
            successCount: this.successCount,
            lastFailureTime: this.lastFailureTime,
            lastSuccessTime: this.lastSuccessTime,
            totalCalls: this.totalCalls,
            blockedCalls: this.blockedCalls,
            openedAt: this.openedAt,
            halfOpenCalls: this.halfOpenCalls,
        };
    }
    /**
     * 重置熔断器状态
     */
    reset() {
        this.state = CircuitState.CLOSED;
        this.failureCount = 0;
        this.successCount = 0;
        this.halfOpenCalls = 0;
        this.lastFailureTime = null;
        this.lastSuccessTime = null;
        this.openedAt = null;
        this.totalCalls = 0;
        this.blockedCalls = 0;
        console.log(`[CircuitBreaker:${this.name}] ♻️ 熔断器已重置`);
    }
}
