/**
 * 社交联系人推送通知服务
 * ====================
 *
 * 定时检查新联系人，格式化后通过微信发送给用户
 * 功能：
 * - 定时轮询（可配置间隔）
 * - 智能过滤（只推送新联系人、时间窗口控制）
 * - 友好的消息格式化（Markdown支持）
 * - 推送频率限制
 */
import { DEFAULT_CONTACT_NOTIFIER_CONFIG } from './types.js';
/**
 * 社交联系人推送通知服务类
 */
export class ContactNotifier {
    config;
    contactManager;
    wechatSender = null;
    /** 定时器引用 */
    notifyTimer = null;
    /** 运行状态 */
    isRunning = false;
    /** 上次推送时间戳 */
    lastNotifyTime = 0;
    /** 统计信息 */
    stats = {
        totalPushes: 0,
        totalContactsPushed: 0,
        errors: 0,
        lastPushAt: null,
    };
    constructor(contactManager, config) {
        this.contactManager = contactManager;
        this.config = {
            ...DEFAULT_CONTACT_NOTIFIER_CONFIG,
            ...config,
        };
    }
    /**
     * 初始化推送服务
     */
    async initialize() {
        try {
            console.log('[ContactNotifier] 正在初始化...');
            if (!this.wechatSender) {
                console.warn('[ContactNotifier] ⚠️ 未设置微信发送器，将使用模拟模式');
            }
            console.log(`[ContactNotifier] ✅ 初始化成功 (推送间隔: ${this.config.notifyInterval / 1000 / 60}分钟)`);
            return true;
        }
        catch (error) {
            console.error(`[ContactNotifier] ❌ 初始化失败: ${error}`);
            return false;
        }
    }
    /**
     * 设置微信发送器（依赖注入）
     */
    setWeChatSender(sender) {
        this.wechatSender = sender;
    }
    /**
     * 启动定时推送任务
     */
    start() {
        if (this.isRunning) {
            console.warn('[ContactNotifier] ℹ️ 已在运行中，忽略重复启动');
            return;
        }
        this.isRunning = true;
        // 立即执行一次检查
        this.checkAndNotify().catch(err => {
            console.error(`[ContactNotifier] 首次检查失败: ${err}`);
        });
        // 设置定时器
        this.notifyTimer = setInterval(() => {
            this.checkAndNotify().catch(err => {
                console.error(`[ContactNotifier] 定时检查失败: ${err}`);
                this.stats.errors++;
            });
        }, this.config.notifyInterval);
        console.log(`[ContactNotifier] 🚀 已启动定时推送任务 (间隔: ${this.config.notifyInterval / 1000 / 60}分钟)`);
    }
    /**
     * 停止推送任务
     */
    stop() {
        if (this.notifyTimer) {
            clearInterval(this.notifyTimer);
            this.notifyTimer = null;
        }
        this.isRunning = false;
        console.log('[ContactNotifier] ⏹️ 已停止定时推送任务');
    }
    /**
     * 关闭服务
     */
    async shutdown() {
        this.stop();
        console.log('[ContactNotifier] ✅ 已关闭');
    }
    // ==================== 核心逻辑 ====================
    /**
     * 检查并推送新联系人
     */
    async checkAndNotify() {
        try {
            // 1. 检查时间窗口
            if (!this.isActiveHours()) {
                return { pushed: false, count: 0 };
            }
            // 2. 获取待推送的联系人
            let contactsToPush;
            if (this.config.pushOnlyNew) {
                contactsToPush = this.contactManager.getContactsByStatus('new');
            }
            else {
                // 获取最近24小时内添加的所有联系人
                const allRecent = this.contactManager.getAllContacts();
                const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
                contactsToPush = allRecent.filter(c => new Date(c.addedAt).getTime() > oneDayAgo);
            }
            // 3. 应用数量限制
            if (this.config.maxContactsPerPush && contactsToPush.length > this.config.maxContactsPerPush) {
                contactsToPush = contactsToPush.slice(0, this.config.maxContactsPerPush);
            }
            // 4. 如果没有待推送的联系人，直接返回
            if (contactsToPush.length === 0) {
                return { pushed: false, count: 0 };
            }
            // 5. 格式化推送消息
            const message = this.formatPushMessage(contactsToPush);
            // 6. 发送消息
            await this.sendNotification(message);
            // 7. 更新联系人状态为已通知
            for (const contact of contactsToPush) {
                this.contactManager.updateStatus(contact.contactId, 'contacted');
            }
            // 8. 更新统计
            this.stats.totalPushes++;
            this.stats.totalContactsPushed += contactsToPush.length;
            this.stats.lastPushAt = new Date().toISOString();
            this.lastNotifyTime = Date.now();
            console.log(`[ContactNotifier] 📬 推送完成: ${contactsToPush.length} 位新联系人 (总计: ${this.stats.totalPushes}次)`);
            return { pushed: true, count: contactsToPush.length };
        }
        catch (error) {
            console.error(`[ContactNotifier] ❌ 推送失败: ${error}`);
            this.stats.errors++;
            throw error;
        }
    }
    /**
     * 检查当前是否在活跃时间窗口内
     */
    isActiveHours() {
        if (!this.config.activeHours) {
            return true; // 未设置则始终活跃
        }
        const now = new Date();
        const currentHour = now.getHours();
        const { start, end } = this.config.activeHours;
        if (start <= end) {
            // 同一天内 (如 9:00-22:00)
            return currentHour >= start && currentHour < end;
        }
        else {
            // 跨天情况 (如 22:00-9:00)
            return currentHour >= start || currentHour < end;
        }
    }
    /**
     * 格式化推送消息（支持自定义模板或默认模板）
     */
    formatPushMessage(contacts) {
        // 如果有自定义模板，使用模板引擎（简单实现）
        if (this.config.messageTemplate) {
            return this.renderTemplate(this.config.messageTemplate, contacts);
        }
        // 默认格式化
        const now = new Date().toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
        });
        let message = `📬 **新的社交联系人推荐**\n`;
        message += `🕐 ${now}\n\n`;
        contacts.forEach((contact, index) => {
            const statusEmoji = this.getSourceEmoji(contact.source);
            const sourceLabel = contact.source === 'social_need' ? '社交需求' :
                contact.source === 'product_promotion' ? '产品推广' : '手动添加';
            message += `${index + 1}. **${contact.profile.displayName}**\n`;
            message += `   ${statusEmoji} 来源: ${sourceLabel}\n`;
            if (contact.socialNeed) {
                message += `   🔸 需求: ${contact.socialNeed.description?.slice(0, 40)}...\n`;
                if (contact.socialNeed.interests?.length) {
                    message += `   🏷️ 兴趣: ${contact.socialNeed.interests.slice(0, 3).join(', ')}\n`;
                }
            }
            else if (contact.productPromotion) {
                message += `   🛒 产品: ${contact.productPromotion.productName}\n`;
                message += `   💰 价格: ¥${contact.productPromotion.price}\n`;
            }
            message += `   ⏰ 添加于: ${new Date(contact.addedAt).toLocaleString('zh-CN')}\n\n`;
        });
        message += `─`.repeat(28) + `\n`;
        message += `💡 **共 ${contacts.length} 位新联系人**\n\n`;
        message += `📝 操作提示:\n`;
        message += `- 回复 **/p2p 选择 <序号>** 开始P2P聊天\n`;
        message += `- 回复 **/p2p 列表** 查看全部联系人\n`;
        message += `- 回复 **/p2p 详情 <序号>** 查看详细信息\n`;
        return message;
    }
    /**
     * 简单模板渲染（支持 {{变量}} 占位符）
     */
    renderTemplate(template, contacts) {
        // 基础变量替换
        let result = template
            .replace(/\{\{count\}\}/g, String(contacts.length))
            .replace(/\{\{time\}\}/g, new Date().toLocaleString('zh-CN'))
            .replace(/\{\{date\}\}/g, new Date().toLocaleDateString('zh-CN'));
        // 联系人列表替换（简化版）
        const listItems = contacts.map((c, i) => `${i + 1}. ${c.profile.displayName} (${c.source})`).join('\n');
        result = result.replace(/\{\{list\}\}/g, listItems);
        return result;
    }
    /**
     * 获取来源对应的emoji
     */
    getSourceEmoji(source) {
        switch (source) {
            case 'social_need': return '🤝';
            case 'product_promotion': return '🛍️';
            case 'manual_add': return '✏️';
            default: return '👤';
        }
    }
    /**
     * 发送通知消息
     */
    async sendNotification(message) {
        if (!this.wechatSender) {
            // 无发送器时仅打印日志（开发模式）
            console.log('\n' + '='.repeat(50));
            console.log('[ContactNotifier] 📧 模拟推送消息:');
            console.log('-'.repeat(50));
            console.log(message);
            console.log('='.repeat(50) + '\n');
            return;
        }
        const targetUserId = this.wechatSender.getCurrentUserId();
        if (!targetUserId) {
            throw new Error('无法获取当前用户ID，推送失败');
        }
        try {
            await this.wechatSender.sendText(targetUserId, message);
            console.log(`[ContactNotifier] ✅ 消息已推送到用户: ${targetUserId}`);
        }
        catch (error) {
            console.error(`[ContactNotifier] ❌ 消息发送失败: ${error}`);
            throw error;
        }
    }
    // ==================== 公共API ====================
    /**
     * 手动触发一次推送（用于测试或即时通知）
     */
    async pushNow() {
        return this.checkAndNotify();
    }
    /**
     * 获取统计信息
     */
    getStats() {
        return { ...this.stats };
    }
    /**
     * 重置统计信息
     */
    resetStats() {
        this.stats = {
            totalPushes: 0,
            totalContactsPushed: 0,
            errors: 0,
            lastPushAt: null,
        };
    }
    /**
     * 是否正在运行
     */
    getIsRunning() {
        return this.isRunning;
    }
}
