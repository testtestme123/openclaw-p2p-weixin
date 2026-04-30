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
import type { SocialContact, SocialContactProfile, ContactSource, ContactStatus, P2PConnectionStatusForContact, SocialContactManagerConfig } from './types.js';
/**
 * 社交联系人管理器类
 */
export declare class SocialContactManager {
    private config;
    /** 内存中的联系人映射 (contactId -> SocialContact) */
    private contacts;
    /** 存储文件路径 */
    private storageFilePath;
    /** 是否已初始化 */
    private initialized;
    constructor(config?: Partial<SocialContactManagerConfig>);
    /**
     * 初始化管理器
     * 创建存储目录并加载已有数据
     */
    initialize(): Promise<boolean>;
    /**
     * 关闭管理器
     * 保存数据到文件并清理资源
     */
    shutdown(): Promise<void>;
    /**
     * 添加新联系人（自动去重）
     *
     * @param contactData 联系人数据（至少包含 source 和 profile）
     * @returns 添加后的完整联系人对象
     */
    addContact(contactData: Partial<SocialContact> & {
        source: ContactSource;
        profile?: Partial<SocialContactProfile>;
    }): SocialContact;
    /**
     * 根据来源数据自动解析联系人ID
     */
    private resolveContactId;
    /**
     * 移除联系人
     */
    removeContact(contactId: string): boolean;
    /**
     * 更新联系人状态
     */
    updateStatus(contactId: string, status: ContactStatus): boolean;
    /**
     * 更新P2P连接状态
     */
    updateP2PConnectionStatus(contactId: string, status: P2PConnectionStatusForContact): boolean;
    /**
     * 更新联系人备注
     */
    updateNotes(contactId: string, notes: string): boolean;
    /**
     * 获取所有联系人（按添加时间倒序）
     */
    getAllContacts(): SocialContact[];
    /**
     * 根据状态筛选联系人
     */
    getContactsByStatus(status: ContactStatus): SocialContact[];
    /**
     * 根据来源类型筛选
     */
    getContactsBySource(source: ContactSource): SocialContact[];
    /**
     * 搜索联系人（模糊匹配：名称、描述、备注）
     */
    searchContacts(query: string): SocialContact[];
    /**
     * 获取最近添加的联系人
     */
    getRecentContacts(limit?: number): SocialContact[];
    /**
     * 获取单个联系人详情
     */
    getContact(contactId: string): SocialContact | undefined;
    /**
     * 统计信息
     */
    getStats(): {
        total: number;
        byStatus: Record<ContactStatus, number>;
        bySource: Record<ContactSource, number>;
        byConnectionStatus: Record<P2PConnectionStatusForContact, number>;
    };
    /**
     * 格式化联系人列表（用于微信消息展示）
     */
    formatContactList(contacts?: SocialContact[]): string;
    /**
     * 格式化单个联系人详情
     */
    formatContactDetail(contactId: string): string;
    /**
     * 获取状态对应的emoji
     */
    private getStatusEmoji;
    /**
     * 获取连接状态对应的emoji
     */
    private getConnectionEmoji;
    /**
     * 保存到文件
     */
    saveToFile(): Promise<void>;
    /**
     * 从文件加载
     */
    loadFromFile(): Promise<void>;
    /**
     * 移除最旧的联系人（用于空间清理）
     */
    private removeOldestContact;
    /**
     * 自动清理过期联系人
     * 清理超过 autoCleanupDays 天未联系的 'new' 或 'contacted' 状态联系人
     */
    cleanupExpiredContacts(): Promise<number>;
}
//# sourceMappingURL=contact-manager.d.ts.map