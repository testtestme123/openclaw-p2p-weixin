/**
 * 社交联系人管理器
 * ================
 *
 * 管理从P2P网络接收到的所有社交联系人
 * 功能：去重、状态跟踪、分类、持久化存储
 *
 * 数据来源：
 * - social_need: 来自 SocialNeedReceiverService 的社交需求广播
 * - product_promotion: 来自 SocialNeedReceiverService 的产品推广
 * - manual_add: 用户手动添加的联系人
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DEFAULT_CONTACT_MANAGER_CONFIG } from './types.js';
import { logger } from '../util/logger.js';
/**
 * 社交联系人管理器类
 */
export class SocialContactManager {
    config;
    /** 内存中的联系人映射 (contactId -> SocialContact) */
    contacts = new Map();
    /** 存储文件路径 */
    storageFilePath;
    /** 是否已初始化 */
    initialized = false;
    constructor(config) {
        this.config = {
            ...DEFAULT_CONTACT_MANAGER_CONFIG,
            ...config,
        };
        this.storageFilePath = path.join(this.config.storageDir, 'contacts.json');
    }
    /**
     * 初始化管理器
     * 创建存储目录并加载已有数据
     */
    async initialize() {
        try {
            console.log('[ContactManager] 正在初始化...');
            // 确保存储目录存在
            await fs.mkdir(this.config.storageDir, { recursive: true });
            // 加载已有数据
            await this.loadFromFile();
            this.initialized = true;
            console.log(`[ContactManager] ✅ 初始化成功 (已加载 ${this.contacts.size} 个联系人)`);
            return true;
        }
        catch (error) {
            console.error(`[ContactManager] ❌ 初始化失败: ${error}`);
            logger.error(`[ContactManager] 初始化失败: ${error}`);
            return false;
        }
    }
    /**
     * 关闭管理器
     * 保存数据到文件并清理资源
     */
    async shutdown() {
        try {
            await this.saveToFile();
            this.contacts.clear();
            this.initialized = false;
            console.log('[ContactManager] ✅ 已关闭');
        }
        catch (error) {
            console.error(`[ContactManager] 关闭时出错: ${error}`);
        }
    }
    // ==================== CRUD 操作 ====================
    /**
     * 添加新联系人（自动去重）
     *
     * @param contactData 联系人数据（至少包含 source 和 profile）
     * @returns 添加后的完整联系人对象
     */
    addContact(contactData) {
        if (!this.initialized) {
            throw new Error('ContactManager 未初始化');
        }
        // 生成唯一ID（优先使用业务ID）
        const contactId = this.resolveContactId(contactData);
        // 检查是否已存在（基于 contactId 去重）
        if (this.contacts.has(contactId)) {
            const existing = this.contacts.get(contactId);
            console.log(`[ContactManager] ℹ️ 联系人已存在: ${contactId}, 更新信息`);
            // 更新现有联系人的部分字段（合并策略）
            if (contactData.profile?.displayName && !existing.profile.displayName) {
                existing.profile.displayName = contactData.profile.displayName;
            }
            if (contactData.socialNeed && !existing.socialNeed) {
                existing.socialNeed = contactData.socialNeed;
            }
            if (contactData.productPromotion && !existing.productPromotion) {
                existing.productPromotion = contactData.productPromotion;
            }
            if (contactData.contactInfo && !existing.contactInfo) {
                existing.contactInfo = contactData.contactInfo;
            }
            if (contactData.metadata && !existing.metadata) {
                existing.metadata = contactData.metadata;
            }
            if (contactData.rawMessage) {
                existing.rawMessage = contactData.rawMessage;
            }
            this.contacts.set(contactId, existing);
            return existing;
        }
        // 检查是否超过最大数量限制
        if (this.config.maxContacts && this.contacts.size >= this.config.maxContacts) {
            console.warn(`[ContactManager] ⚠️ 已达到最大联系人数量限制 (${this.config.maxContacts})`);
            // 可以选择删除最旧的联系人或抛出异常
            this.removeOldestContact();
        }
        // 构建完整的联系人对象
        const now = new Date().toISOString();
        const contact = {
            contactId,
            source: contactData.source,
            profile: {
                displayName: contactData.profile?.displayName ||
                    contactData.socialNeed?.description?.slice(0, 20) ||
                    contactData.productPromotion?.productName ||
                    '匿名用户',
                anonymousId: contactData.profile?.anonymousId,
                peerId: contactData.profile?.peerId,
                userId: contactData.profile?.userId,
                avatarUrl: contactData.profile?.avatarUrl,
            },
            socialNeed: contactData.socialNeed,
            productPromotion: contactData.productPromotion,
            contactInfo: contactData.contactInfo,
            metadata: contactData.metadata,
            status: 'new',
            addedAt: now,
            p2pConnectionStatus: 'disconnected',
            notes: contactData.notes,
            rawMessage: contactData.rawMessage,
        };
        this.contacts.set(contactId, contact);
        console.log(`[ContactManager] ✅ 新联系人添加: ${contactId} (${contact.source})`);
        return contact;
    }
    /**
     * 根据来源数据自动解析联系人ID
     */
    resolveContactId(contactData) {
        // 优先级：need_id > product_id > anonymousId > peerId > UUID
        if (contactData.socialNeed?.needId) {
            return `sn_${contactData.socialNeed.needId}`;
        }
        if (contactData.productPromotion?.productId) {
            return `pp_${contactData.productPromotion.productId}`;
        }
        if (contactData.profile?.anonymousId) {
            return `anon_${contactData.profile.anonymousId}`;
        }
        if (contactData.profile?.peerId) {
            return `peer_${contactData.profile.peerId}`;
        }
        if (contactData.profile?.userId) {
            return `user_${contactData.profile.userId}`;
        }
        // 如果都没有，生成UUID
        return `uuid_${randomUUID()}`;
    }
    /**
     * 移除联系人
     */
    removeContact(contactId) {
        if (this.contacts.has(contactId)) {
            this.contacts.delete(contactId);
            console.log(`[ContactManager] 🗑️ 已移除联系人: ${contactId}`);
            return true;
        }
        return false;
    }
    /**
     * 更新联系人状态
     */
    updateStatus(contactId, status) {
        const contact = this.contacts.get(contactId);
        if (contact) {
            contact.status = status;
            if (status === 'contacted') {
                contact.lastContactedAt = new Date().toISOString();
            }
            console.log(`[ContactManager] 📝 状态更新: ${contactId} → ${status}`);
            return true;
        }
        return false;
    }
    /**
     * 更新P2P连接状态
     */
    updateP2PConnectionStatus(contactId, status) {
        const contact = this.contacts.get(contactId);
        if (contact) {
            contact.p2pConnectionStatus = status;
            return true;
        }
        return false;
    }
    /**
     * 更新联系人备注
     */
    updateNotes(contactId, notes) {
        const contact = this.contacts.get(contactId);
        if (contact) {
            contact.notes = notes;
            return true;
        }
        return false;
    }
    // ==================== 查询方法 ====================
    /**
     * 获取所有联系人（按添加时间倒序）
     */
    getAllContacts() {
        return Array.from(this.contacts.values())
            .sort((a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime());
    }
    /**
     * 根据状态筛选联系人
     */
    getContactsByStatus(status) {
        return this.getAllContacts().filter(c => c.status === status);
    }
    /**
     * 根据来源类型筛选
     */
    getContactsBySource(source) {
        return this.getAllContacts().filter(c => c.source === source);
    }
    /**
     * 搜索联系人（模糊匹配：名称、描述、备注）
     */
    searchContacts(query) {
        const lowerQuery = query.toLowerCase();
        return this.getAllContacts().filter(c => {
            const nameMatch = c.profile.displayName?.toLowerCase().includes(lowerQuery);
            const descMatch = c.socialNeed?.description?.toLowerCase().includes(lowerQuery);
            const productNameMatch = c.productPromotion?.productName?.toLowerCase().includes(lowerQuery);
            const notesMatch = c.notes?.toLowerCase().includes(lowerQuery);
            const interestMatch = c.socialNeed?.interests?.some(i => i.toLowerCase().includes(lowerQuery));
            return nameMatch || descMatch || productNameMatch || notesMatch || interestMatch;
        });
    }
    /**
     * 获取最近添加的联系人
     */
    getRecentContacts(limit = 10) {
        return this.getAllContacts().slice(0, limit);
    }
    /**
     * 获取单个联系人详情
     */
    getContact(contactId) {
        return this.contacts.get(contactId);
    }
    /**
     * 统计信息
     */
    getStats() {
        const all = this.getAllContacts();
        return {
            total: all.length,
            byStatus: {
                new: all.filter(c => c.status === 'new').length,
                contacted: all.filter(c => c.status === 'contacted').length,
                blocked: all.filter(c => c.status === 'blocked').length,
                favorite: all.filter(c => c.status === 'favorite').length,
            },
            bySource: {
                social_need: all.filter(c => c.source === 'social_need').length,
                product_promotion: all.filter(c => c.source === 'product_promotion').length,
                manual_add: all.filter(c => c.source === 'manual_add').length,
            },
            byConnectionStatus: {
                disconnected: all.filter(c => c.p2pConnectionStatus === 'disconnected').length,
                connecting: all.filter(c => c.p2pConnectionStatus === 'connecting').length,
                connected: all.filter(c => c.p2pConnectionStatus === 'connected').length,
                offline: all.filter(c => c.p2pConnectionStatus === 'offline').length,
            },
        };
    }
    // ==================== 格式化输出 ====================
    /**
     * 格式化联系人列表（用于微信消息展示）
     */
    formatContactList(contacts) {
        const list = contacts || this.getRecentContacts(20);
        if (list.length === 0) {
            return '📭 暂无社交联系人\n\n💡 系统会自动接收来自P2P网络的社交需求和产品推广';
        }
        const header = `📇 **社交联系人列表** (${list.length}位)\n`;
        const divider = '─'.repeat(30) + '\n';
        const items = list.map((c, i) => {
            const statusEmoji = this.getStatusEmoji(c.status);
            const sourceLabel = c.source === 'social_need' ? '社交需求' :
                c.source === 'product_promotion' ? '产品推广' : '手动添加';
            let detail = '';
            if (c.socialNeed) {
                detail = `${c.socialNeed.description?.slice(0, 30)}...`;
                if (c.socialNeed.interests?.length) {
                    detail += `\n   🏷️ ${c.socialNeed.interests.slice(0, 3).join(', ')}`;
                }
            }
            else if (c.productPromotion) {
                detail = `${c.productPromotion.productName} (¥${c.productPromotion.price})`;
            }
            return `${i + 1}. ${statusEmoji} **${c.profile.displayName}**\n` +
                `   🔹 来源: ${sourceLabel}\n` +
                `   🔸 详情: ${detail}\n` +
                `   ⏰ 添加: ${new Date(c.addedAt).toLocaleString('zh-CN')}\n`;
        }).join('\n');
        const footer = `\n─`.repeat(30) +
            `\n💡 回复 **/p2p 选择 <序号>** 开始聊天 | **/p2p 列表** 刷新`;
        return header + divider + items + footer;
    }
    /**
     * 格式化单个联系人详情
     */
    formatContactDetail(contactId) {
        const contact = this.contacts.get(contactId);
        if (!contact) {
            return '❌ 联系人不存在';
        }
        const statusEmoji = this.getStatusEmoji(contact.status);
        const connectionEmoji = this.getConnectionEmoji(contact.p2pConnectionStatus);
        let detail = `👤 **联系人详情**\n\n`;
        detail += `**基本信息**\n`;
        detail += `- 名称: ${contact.profile.displayName}\n`;
        detail += `- ID: ${contact.contactId}\n`;
        detail += `- 状态: ${statusEmoji} ${contact.status}\n`;
        detail += `- P2P连接: ${connectionEmoji} ${contact.p2pConnectionStatus}\n`;
        detail += `- 来源: ${contact.source}\n`;
        detail += `- 添加时间: ${new Date(contact.addedAt).toLocaleString('zh-CN')}\n`;
        if (contact.lastContactedAt) {
            detail += `- 最后联系: ${new Date(contact.lastContactedAt).toLocaleString('zh-CN')}\n`;
        }
        if (contact.notes) {
            detail += `\n**备注**\n${contact.notes}\n`;
        }
        if (contact.socialNeed) {
            detail += `\n**社交需求**\n`;
            detail += `- 类型: ${contact.socialNeed.needType}\n`;
            detail += `- 描述: ${contact.socialNeed.description}\n`;
            if (contact.socialNeed.expertiseAreas?.length) {
                detail += `- 专业领域: ${contact.socialNeed.expertiseAreas.join(', ')}\n`;
            }
            if (contact.socialNeed.interests?.length) {
                detail += `- 兴趣爱好: ${contact.socialNeed.interests.join(', ')}\n`;
            }
        }
        if (contact.productPromotion) {
            detail += `\n**产品推广**\n`;
            detail += `- 产品名: ${contact.productPromotion.productName}\n`;
            detail += `- 价格: ¥${contact.productPromotion.price}\n`;
            detail += `- 分类: ${contact.productPromotion.category}\n`;
            if (contact.contactInfo) {
                detail += `- 卖家: ${contact.contactInfo.sellerName || '未知'}\n`;
                if (contact.contactInfo.phone) {
                    detail += `- 电话: ${contact.contactInfo.phone}\n`;
                }
                if (contact.contactInfo.wechat) {
                    detail += `- 微信: ${contact.contactInfo.wechat}\n`;
                }
            }
        }
        return detail;
    }
    /**
     * 获取状态对应的emoji
     */
    getStatusEmoji(status) {
        switch (status) {
            case 'new': return '🆕';
            case 'contacted': return '✅';
            case 'blocked': return '🚫';
            case 'favorite': return '⭐';
            default: return '❓';
        }
    }
    /**
     * 获取连接状态对应的emoji
     */
    getConnectionEmoji(status) {
        switch (status) {
            case 'connected': return '🟢';
            case 'connecting': return '🟡';
            case 'disconnected': return '⚪';
            case 'offline': return '⚫';
            default: return '❓';
        }
    }
    // ==================== 持久化 ====================
    /**
     * 保存到文件
     */
    async saveToFile() {
        try {
            const data = {
                version: '1.0.0',
                updatedAt: new Date().toISOString(),
                contacts: Array.from(this.contacts.values()),
            };
            await fs.writeFile(this.storageFilePath, JSON.stringify(data, null, 2), 'utf-8');
            console.log(`[ContactManager] 💾 已保存 ${this.contacts.size} 个联系人到文件`);
        }
        catch (error) {
            console.error(`[ContactManager] ❌ 保存失败: ${error}`);
            logger.error(`[ContactManager] 保存失败: ${error}`);
            throw error;
        }
    }
    /**
     * 从文件加载
     */
    async loadFromFile() {
        try {
            if (!require('node:fs').existsSync(this.storageFilePath)) {
                console.log('[ContactManager] ℹ️ 存储文件不存在，将创建新文件');
                return;
            }
            const raw = await fs.readFile(this.storageFilePath, 'utf-8');
            const data = JSON.parse(raw);
            if (!Array.isArray(data.contacts)) {
                throw new Error('无效的存储文件格式');
            }
            this.contacts.clear();
            for (const contact of data.contacts) {
                this.contacts.set(contact.contactId, contact);
            }
            console.log(`[ContactManager] ✅ 已从文件加载 ${this.contacts.size} 个联系人`);
        }
        catch (error) {
            console.warn(`[ContactManager] ⚠️ 加载文件失败（将使用空数据）: ${error}`);
            logger.warn(`[ContactManager] 加载文件失败: ${error}`);
            this.contacts.clear();
        }
    }
    /**
     * 移除最旧的联系人（用于空间清理）
     */
    removeOldestContact() {
        const sorted = Array.from(this.contacts.entries())
            .sort((a, b) => new Date(a[1].addedAt).getTime() - new Date(b[1].addedAt).getTime());
        if (sorted.length > 0) {
            const [oldestId] = sorted[0];
            this.contacts.delete(oldestId);
            console.log(`[ContactManager] 🗑️ 已清理最旧联系人: ${oldestId}`);
        }
    }
    /**
     * 自动清理过期联系人
     * 清理超过 autoCleanupDays 天未联系的 'new' 或 'contacted' 状态联系人
     */
    async cleanupExpiredContacts() {
        if (!this.config.autoCleanupDays)
            return 0;
        const now = Date.now();
        const expiryMs = this.config.autoCleanupDays * 24 * 60 * 60 * 1000;
        let cleanedCount = 0;
        for (const [id, contact] of this.contacts.entries()) {
            const lastActivity = new Date(contact.lastContactedAt || contact.addedAt).getTime();
            const daysSinceActivity = (now - lastActivity) / (24 * 60 * 60 * 1000);
            // 只清理非 favorite 和 blocked 的联系人
            if (daysSinceActivity > this.config.autoCleanupDays &&
                contact.status !== 'favorite' &&
                contact.status !== 'blocked') {
                this.contacts.delete(id);
                cleanedCount++;
                console.log(`[ContactManager] 🧹 清理过期联系人: ${id} (${daysSinceActivity.toFixed(1)}天未活动)`);
            }
        }
        if (cleanedCount > 0) {
            await this.saveToFile();
            console.log(`[ContactManager] ✅ 清理完成: 已移除 ${cleanedCount} 个过期联系人`);
        }
        return cleanedCount;
    }
}
