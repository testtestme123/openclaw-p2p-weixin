/**
 * 广播消息接收节点
 * ================
 *
 * 运行方式: npx tsx src/p2p/__tests__/broadcast-receiver.ts
 *
 * 功能：
 * - 连接到信令服务器（与发送节点相同的房间）
 * - 初始化 WebRTC 客户端并注册广播回调
 * - 接收并解析社交需求广播消息
 * - 显示接收统计信息和消息详情
 * - 将接收到的消息保存到本地文件（可选）
 */

import { SignalingClient } from '../signaling-client.js';
import { WebRTCClient } from '../webrtc-client.js';
import type {
  SignalingBroadcastMessage,
  SocialNeed,
  ReceiverStats,
  ReceivedSocialNeedRecord,
} from '../types.js';
import { promises as fs } from 'node:fs';
import path from 'node:path';

// ==================== 配置 ====================

const SIGNALING_URL = 'wss://jiademin2688.top';
const TEST_ROOM = 'test_room_broadcast'; // 必须与发送节点使用相同房间！
const RECEIVER_USER_ID = `receiver_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
const SAVE_TO_FILE = true; // 是否将收到的消息保存到本地文件
const STORAGE_DIR = path.join(process.cwd(), 'data', 'received-broadcasts');

// ==================== 广播接收器类 ====================

class BroadcastReceiver {
  private signalingClient: SignalingClient;
  private webrtcClient: WebRTCClient;
  private isRunning = false;
  private receivedMessages: ReceivedSocialNeedRecord[] = [];
  private messageCache: Map<string, ReceivedSocialNeedRecord> = new Map();
  private stats: ReceiverStats = {
    messagesReceived: 0,
    messagesProcessed: 0,
    errors: 0,
    cacheSize: 0,
    securityBlocked: 0,
  };

  constructor() {
    console.log(`🔧 [Receiver] 正在初始化广播接收节点...`);
    console.log(`   用户ID: ${RECEIVER_USER_ID}`);

    this.signalingClient = new SignalingClient({
      signalingServerUrl: SIGNALING_URL,
      roomId: TEST_ROOM,
      userId: RECEIVER_USER_ID,
      autoReconnect: true,
      maxReconnectAttempts: -1,
      reconnectDelay: 2.0,
      maxReconnectDelay: 60.0,
      heartbeatInterval: 25,
    });

    this.webrtcClient = new WebRTCClient(this.signalingClient);
  }

  /**
   * 启动接收节点
   */
  async start(): Promise<boolean> {
    try {
      console.log('\n' + '='.repeat(70));
      console.log('🎧 广播消息接收节点启动');
      console.log('='.repeat(70));
      console.log(`\n📍 信令服务器: ${SIGNALING_URL}`);
      console.log(`📍 测试房间: ${TEST_ROOM}`);
      console.log(`📍 用户ID: ${RECEIVER_USER_ID}`);
      console.log(`💾 消息保存: ${SAVE_TO_FILE ? '已启用 (' + STORAGE_DIR + ')' : '已禁用'}\n`);

      // 步骤1: 初始化信令客户端
      console.log('━'.repeat(70));
      console.log('📍 步骤1: 连接信令服务器');
      console.log('━'.repeat(70));

      const connected = await this.signalingClient.connect();
      if (!connected) {
        throw new Error('信令服务器连接失败');
      }
      console.log('✅ 信令服务器连接成功');

      // 步骤2: 初始化 WebRTC 客户端
      console.log('\n' + '━'.repeat(70));
      console.log('📍 步骤2: 初始化 WebRTC 客户端');
      console.log('━'.repeat(70));

      const initialized = await this.webrtcClient.initialize();
      if (!initialized) {
        throw new Error('WebRTC 客户端初始化失败');
      }
      console.log('✅ WebRTC 客户端初始化成功');

      // 步骤3: 注册广播消息回调
      console.log('\n' + '━'.repeat(70));
      console.log('📍 步骤3: 注册广播消息监听器');
      console.log('━'.repeat(70));

      this.webrtcClient.registerBroadcastCallback(
        this.handleBroadcastMessage.bind(this)
      );
      console.log('✅ 广播消息监听器已注册');

      // 步骤4: 确保存储目录存在
      if (SAVE_TO_FILE) {
        await fs.mkdir(STORAGE_DIR, { recursive: true });
        console.log(`\n✅ 存储目录已准备: ${STORAGE_DIR}`);
      }

      this.isRunning = true;

      console.log('\n' + '━'.repeat(70));
      console.log('🎉 广播接收节点已就绪！');
      console.log('   正在监听社交需求广播消息...\n');
      console.log('   等待接收来自发送节点的广播消息...\n');

      return true;

    } catch (error) {
      console.error(`\n❌ [Receiver] 启动失败: ${error}`);
      return false;
    }
  }

  /**
   * 处理收到的广播消息（注册为回调）
   */
  private async handleBroadcastMessage(
    fromUserId: string,
    data: SignalingBroadcastMessage
  ): Promise<void> {
    try {
      const timestamp = new Date().toISOString();

      console.log(`\n${'─'.repeat(70)}`);
      console.log(`📩 [Receiver] 收到广播消息!`);
      console.log(`${'─'.repeat(70)}`);
      console.log(`   时间: ${timestamp}`);
      console.log(`   来源: ${fromUserId}`);
      console.log(`   类型: ${data.type}`);
      console.log(`   时间戳: ${new Date(data.timestamp).toISOString()}`);

      // 仅处理 social_need 类型的消息
      if (data.type !== 'social_need') {
        console.log(`   ℹ️ 忽略非社交需求类型消息: ${data.type}`);
        return;
      }

      await this.handleSocialNeedBroadcast(fromUserId, data);

    } catch (error) {
      console.error(`❌ [Receiver] 处理广播消息失败: ${error}`);
      this.stats.errors++;
    }
  }

  /**
   * 处理社交需求类型的广播消息
   */
  private async handleSocialNeedBroadcast(
    senderId: string,
    message: SignalingBroadcastMessage
  ): Promise<void> {
    try {
      console.log(`\n   👤 [Receiver] 处理社交需求广播:`);

      const payload = message.payload;
      if (!payload || !payload.socialNeed) {
        console.warn(`   ⚠️ 消息缺少 socialNeed 数据，跳过`);
        return;
      }

      const needData = payload.socialNeed;

      // 解析社交需求
      const socialNeed: SocialNeed = {
        needId: needData.needId || '',
        needType: needData.needType || '',
        description: needData.description || '',
        expertiseAreas: needData.expertiseAreas || [],
        interests: needData.interests || [],
        interactionStyle: needData.interactionStyle,
        createdAt:
          needData.created_at ||
          needData.createdAt ||
          new Date().toISOString(),
      };

      // 验证必需字段
      if (!socialNeed.needId || !socialNeed.needType) {
        console.warn(`   ⚠️ 社交需求缺少必要字段，跳过`);
        return;
      }

      // 生成唯一消息ID
      const messageId =
        `msg_${socialNeed.needId}_${Date.now()}_${crypto.randomUUID?.()?.slice(0, 8) || ''}`;

      // 构建记录
      const record: ReceivedSocialNeedRecord = {
        messageId: messageId,
        senderId: senderId,
        senderName: `Anonymous_${senderId.slice(0, 8)}`,
        receivedAt: new Date().toISOString(),
        socialNeed: socialNeed,
        rawMessage: message,
        processed: false,
      };

      // 检查重复
      if (this.messageCache.has(messageId)) {
        console.log(`   ℹ️ 重复消息，跳过: ${messageId}`);
        return;
      }

      // 加入缓存
      this.messageCache.set(messageId, record);
      this.receivedMessages.push(record);
      this.stats.messagesReceived++;
      this.stats.cacheSize = this.messageCache.size;

      // 显示详细信息
      console.log(`\n   📋 社交需求详情:`);
      console.log(`      🆔 需求ID: ${socialNeed.needId}`);
      console.log(`      📌 类型: ${socialNeed.needType}`);
      console.log(`      📝 描述: ${socialNeed.description}`);
      console.log(`      🔧 专业领域: ${socialNeed.expertiseAreas.join(', ')}`);
      console.log(`      ❤️ 兴趣爱好: ${socialNeed.interests.join(', ')}`);
      console.log(`      💬 交互风格: ${socialNeed.interactionStyle || '未指定'}`);
      console.log(`      ⏰ 创建时间: ${socialNeed.createdAt}`);
      console.log(`\n   📦 广播载荷信息:`);
      console.log(`      👤 匿名ID: ${payload.anonymousId.slice(0, 30)}...`);
      console.log(`      📡 协议版本: ${payload.version}`);
      console.log(`      🔒 隐私级别: ${payload.privacyLevel}`);
      console.log(`      📨 消息ID: ${messageId}`);

      // 可选：保存到本地文件
      if (SAVE_TO_FILE) {
        await this.saveMessageToFile(record);
      }

      // 更新统计
      this.printStats();

    } catch (error) {
      console.error(`   ❌ [Receiver] 处理社交需求失败: ${error}`);
      this.stats.errors++;
    }
  }

  /**
   * 将消息保存到本地 JSON 文件
   */
  private async saveMessageToFile(record: ReceivedSocialNeedRecord): Promise<void> {
    try {
      const today = new Date().toISOString().split('T')[0].replace(/-/g, '');
      const fileName = `received_${today}.json`;
      const filePath = path.join(STORAGE_DIR, fileName);

      let fileData: { date: string; records: ReceivedSocialNeedRecord[]; totalRecords: number };

      try {
        const content = await fs.readFile(filePath, 'utf-8');
        fileData = JSON.parse(content);
      } catch {
        fileData = {
          date: today,
          records: [],
          totalRecords: 0,
        };
      }

      fileData.records.push(record);
      fileData.totalRecords = fileData.records.length;

      await fs.writeFile(filePath, JSON.stringify(fileData, null, 2), 'utf-8');

      console.log(`   💾 已保存到文件: ${fileName} (总计: ${fileData.totalRecords} 条)`);

    } catch (error) {
      console.error(`   ❌ [Receiver] 保存文件失败: ${error}`);
      throw error;
    }
  }

  /**
   * 打印统计信息
   */
  printStats(): void {
    console.log(`\n   📊 [Receiver] 统计信息:`);
    console.log(`      ✅ 收到消息: ${this.stats.messagesReceived} 条`);
    console.log(`      📝 已处理: ${this.stats.messagesProcessed} 条`);
    console.log(`      ❌ 错误次数: ${this.stats.errors} 次`);
    console.log(`      💾 缓存大小: ${this.stats.cacheSize} 条`);
    console.log(`      🔒 安全拦截: ${this.stats.securityBlocked || 0} 次`);
  }

  /**
   * 获取统计信息
   */
  getStats(): ReceiverStats {
    return {
      ...this.stats,
      cacheSize: this.messageCache.size,
    };
  }

  /**
   * 获取所有收到的消息
   */
  getReceivedMessages(): ReceivedSocialNeedRecord[] {
    return [...this.receivedMessages];
  }

  /**
   * 停止接收节点
   */
  stop(): void {
    if (!this.isRunning) {
      console.warn('[Receiver] ⚠️ 节点未在运行');
      return;
    }

    this.isRunning = false;
    console.log('\n⏹️ [Receiver] 已停止接收广播消息');
  }

  /**
   * 关闭节点
   */
  async shutdown(): Promise<void> {
    try {
      console.log('\n' + '━'.repeat(70));
      console.log('🧹 [Receiver] 正在关闭...');

      this.stop();
      await this.webrtcClient.shutdown();

      console.log('\n📊 最终统计:');
      this.printStats();

      console.log(`\n📋 共收到 ${this.receivedMessages.length} 条社交需求广播:`);
      this.receivedMessages.forEach((record, index) => {
        console.log(`   ${index + 1}. [${record.socialNeed.needType}] ${record.socialNeed.needId} - ${record.socialNeed.description.slice(0, 50)}...`);
      });

      console.log('\n✅ [Receiver] 已关闭');

    } catch (error) {
      console.error(`[Receiver] 关闭时出错: ${error}`);
    }
  }
}

// ==================== 辅助函数 ====================

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ==================== 主程序 ====================

async function main() {
  const receiver = new BroadcastReceiver();

  try {
    const started = await receiver.start();

    if (!started) {
      throw new Error('接收节点启动失败');
    }

    // 保持运行以持续接收广播消息
    console.log('⏳ 保持运行 60 秒以接收广播消息...');
    console.log('   请确保发送节点 (broadcast-sender.ts) 也在运行\n');
    console.log('   按 Ctrl+C 可提前退出\n');

    await delay(60000); // 运行60秒

  } catch (error) {
    console.error('\n❌ 发生错误:', error);
  } finally {
    await receiver.shutdown();

    console.log('\n' + '='.repeat(70));
    console.log('🏁 广播消息接收节点测试结束');
    console.log('='.repeat(70) + '\n');
  }
}

// 运行主程序
main().catch(console.error);
