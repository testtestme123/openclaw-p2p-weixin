/**
 * 广播消息完整测试脚本
 * ====================
 *
 * 运行方式: npx tsx src/p2p/__tests__/broadcast-integration-test.ts
 *
 * 功能：
 * - 同时启动广播发送节点和接收节点
 * - 验证完整的广播消息发送与接收流程
 * - 展示端到端的通信效果
 * - 生成测试报告
 */

import { SignalingClient } from '../signaling-client.js';
import { WebRTCClient } from '../webrtc-client.js';
import type {
  SocialNeed,
  SocialNeedBroadcastPayload,
  BroadcastStats,
  ReceiverStats,
  ReceivedSocialNeedRecord,
  SignalingBroadcastMessage,
} from '../types.js';
import { promises as fs } from 'node:fs';
import path from 'node:path';

// ==================== 配置 ====================

const SIGNALING_URL = 'wss://jiademin2688.top';
const TEST_ROOM = `test_room_integration_${Date.now()}`;
const SENDER_USER_ID = `sender_test_${Date.now()}`;
const RECEIVER_USER_ID = `receiver_test_${Date.now()}`;
const TEST_DURATION = 30000; // 测试持续时间：30秒
const BROADCAST_INTERVAL = 5000; // 每5秒发送一次广播

// ==================== 示例社交需求数据 ====================

const testSocialNeeds: SocialNeed[] = [
  {
    needId: 'test_need_001',
    needType: 'friendship',
    description: '[测试] 寻找朋友一起学习 TypeScript',
    expertiseAreas: ['TypeScript', 'Node.js'],
    interests: ['编程', '技术分享'],
    interactionStyle: '轻松',
    createdAt: new Date().toISOString(),
  },
  {
    needId: 'test_need_002',
    needType: 'mentorship',
    description: '[测试] 希望找到 WebRTC 技术导师',
    expertiseAreas: ['WebRTC', 'P2P'],
    interests: ['技术指导', '代码审查'],
    interactionStyle: '正式',
    createdAt: new Date().toISOString(),
  },
  {
    needId: 'test_need_003',
    needType: 'collaboration',
    description: '[测试] 寻找 P2P 应用开发合作伙伴',
    expertiseAreas: ['全栈开发', '产品设计'],
    interests: ['开源项目', '创业'],
    interactionStyle: '高效',
    createdAt: new Date().toISOString(),
  },
];

// ==================== 测试结果收集器 ====================

interface TestResult {
  senderConnected: boolean;
  receiverConnected: boolean;
  broadcastsSent: number;
  broadcastsReceived: number;
  messagesMatched: number;
  errors: string[];
  startTime: string;
  endTime: string;
  duration: number;
}

// ==================== 主测试类 ====================

class BroadcastIntegrationTest {
  private result: TestResult = {
    senderConnected: false,
    receiverConnected: false,
    broadcastsSent: 0,
    broadcastsReceived: 0,
    messagesMatched: 0,
    errors: [],
    startTime: new Date().toISOString(),
    endTime: '',
    duration: 0,
  };

  // 发送端
  private senderSignaling: SignalingClient;
  private senderWebRTC: WebRTCClient;
  private senderStats: BroadcastStats = {
    messagesBroadcast: 0,
    errors: 0,
    webrtcBroadcasts: 0,
    signalingFallback: 0,
    securityBlocked: 0,
  };
  private broadcastTimer: ReturnType<typeof setInterval> | null = null;
  private currentNeedIndex = 0;

  // 接收端
  private receiverSignaling: SignalingClient;
  private receiverWebRTC: WebRTCClient;
  private receiverStats: ReceiverStats = {
    messagesReceived: 0,
    messagesProcessed: 0,
    errors: 0,
    cacheSize: 0,
    securityBlocked: 0,
  };
  private receivedMessages: ReceivedSocialNeedRecord[] = [];

  constructor() {
    console.log('🔧 正在初始化集成测试环境...\n');

    // 初始化发送端
    this.senderSignaling = new SignalingClient({
      signalingServerUrl: SIGNALING_URL,
      roomId: TEST_ROOM,
      userId: SENDER_USER_ID,
      autoReconnect: true,
      heartbeatInterval: 25,
    });
    this.senderWebRTC = new WebRTCClient(this.senderSignaling);

    // 初始化接收端
    this.receiverSignaling = new SignalingClient({
      signalingServerUrl: SIGNALING_URL,
      roomId: TEST_ROOM, // 必须相同！
      userId: RECEIVER_USER_ID,
      autoReconnect: true,
      heartbeatInterval: 25,
    });
    this.receiverWebRTC = new WebRTCClient(this.receiverSignaling);
  }

  /**
   * 运行完整测试
   */
  async runTest(): Promise<TestResult> {
    try {
      console.log('='.repeat(80));
      console.log('🧪 广播消息集成测试');
      console.log('='.repeat(80));
      console.log(`\n📍 信令服务器: ${SIGNALING_URL}`);
      console.log(`📍 测试房间: ${TEST_ROOM}`);
      console.log(`📍 发送者ID: ${SENDER_USER_ID}`);
      console.log(`📍 接收者ID: ${RECEIVER_USER_ID}`);
      console.log(`⏱️ 测试时长: ${TEST_DURATION / 1000} 秒`);
      console.log(`📡 广播间隔: ${BROADCAST_INTERVAL / 1000} 秒\n`);

      // 步骤1: 启动接收端（先启动，确保能接收到消息）
      await this.startReceiver();

      // 等待接收端就绪
      await delay(2000);

      // 步骤2: 启动发送端
      await this.startSender();

      // 等待一段时间让广播消息传输
      console.log('\n' + '━'.repeat(80));
      console.log(`⏳ 测试运行中... (${TEST_DURATION / 1000} 秒)`);
      console.log('   观察广播消息的发送和接收情况\n');
      console.log('━'.repeat(80) + '\n');

      await delay(TEST_DURATION);

      // 步骤3: 收集结果
      await this.collectResults();

      // 步骤4: 生成报告
      this.generateReport();

      return this.result;

    } catch (error) {
      this.result.errors.push(`测试异常: ${error}`);
      console.error(`\n❌ 测试失败: ${error}`);
      return this.result;
    } finally {
      // 清理资源
      await this.cleanup();
    }
  }

  /**
   * 启动接收端
   */
  private async startReceiver(): Promise<void> {
    console.log('━'.repeat(80));
    console.log('📍 步骤1: 启动广播接收节点 (Receiver)');
    console.log('━'.repeat(80) + '\n');

    try {
      const connected = await this.receiverSignaling.connect();
      if (!connected) {
        throw new Error('接收端信令连接失败');
      }
      this.result.receiverConnected = true;
      console.log('✅ 接收端信令连接成功\n');

      const initialized = await this.receiverWebRTC.initialize();
      if (!initialized) {
        throw new Error('接收端 WebRTC 初始化失败');
      }
      console.log('✅ 接收端 WebRTC 初始化成功\n');

      // 注册广播回调
      this.receiverWebRTC.registerBroadcastCallback(
        this.handleReceivedMessage.bind(this)
      );
      console.log('✅ 接收端广播回调已注册\n');

      console.log('🎉 接收端已就绪，正在监听广播消息...\n');

    } catch (error) {
      this.result.errors.push(`接收端启动失败: ${error}`);
      throw error;
    }
  }

  /**
   * 启动发送端
   */
  private async startSender(): Promise<void> {
    console.log('━'.repeat(80));
    console.log('📍 步骤2: 启动广播发送节点 (Sender)');
    console.log('━'.repeat(80) + '\n');

    try {
      const connected = await this.senderSignaling.connect();
      if (!connected) {
        throw new Error('发送端信令连接失败');
      }
      this.result.senderConnected = true;
      console.log('✅ 发送端信令连接成功\n');

      const initialized = await this.senderWebRTC.initialize();
      if (!initialized) {
        throw new Error('发送端 WebRTC 初始化失败');
      }
      console.log('✅ 发送端 WebRTC 初始化成功\n');

      // 立即发送第一条广播
      await this.sendSingleBroadcast();

      // 启动定时广播
      this.broadcastTimer = setInterval(() => {
        this.sendSingleBroadcast().catch((err) => {
          console.error(`[Sender] ❌ 定时广播错误: ${err}`);
          this.senderStats.errors++;
          this.result.errors.push(`广播发送错误: ${err}`);
        });
      }, BROADCAST_INTERVAL);

      console.log(`\n✅ 定时广播已启动 (间隔: ${BROADCAST_INTERVAL / 1000} 秒)\n`);
      console.log('🎉 发送端已开始发送广播消息...\n');

    } catch (error) {
      this.result.errors.push(`发送端启动失败: ${error}`);
      throw error;
    }
  }

  /**
   * 发送单条广播
   */
  private async sendSingleBroadcast(): Promise<void> {
    try {
      const socialNeed = testSocialNeeds[this.currentNeedIndex];
      this.currentNeedIndex = (this.currentNeedIndex + 1) % testSocialNeeds.length;

      console.log(`📤 [Sender] 发送广播 #${this.senderStats.messagesBroadcast + 1}:`);
      console.log(`   需求ID: ${socialNeed.needId}`);
      console.log(`   类型: ${socialNeed.needType}`);

      const payload: SocialNeedBroadcastPayload = {
        socialNeed: {
          needId: socialNeed.needId,
          needType: socialNeed.needType,
          description: socialNeed.description,
          expertiseAreas: socialNeed.expertiseAreas,
          interests: socialNeed.interests,
          interactionStyle: socialNeed.interactionStyle,
          created_at: socialNeed.createdAt,
        },
        anonymousId: `user_${crypto.randomUUID()}`,
        version: '2.0',
        privacyLevel: 'high',
      };

      const success = this.senderWebRTC.broadcastViaSignaling('social_need', payload);

      if (success) {
        this.senderStats.messagesBroadcast++;
        this.senderStats.webrtcBroadcasts++;
        this.result.broadcastsSent = this.senderStats.messagesBroadcast;
        console.log(`   ✅ 广播成功 (#${this.senderStats.messagesBroadcast})\n`);
      } else {
        this.senderStats.errors++;
        this.result.errors.push(`广播 #${this.senderStats.messagesBroadcast + 1} 发送失败`);
        console.error(`   ❌ 广播失败\n`);
      }

    } catch (error) {
      this.senderStats.errors++;
      this.result.errors.push(`广播发送异常: ${error}`);
      console.error(`❌ [Sender] 广播异常: ${error}\n`);
    }
  }

  /**
   * 处理接收到的广播消息
   */
  private async handleReceivedMessage(
    fromUserId: string,
    data: SignalingBroadcastMessage
  ): Promise<void> {
    try {
      if (data.type !== 'social_need') {
        return;
      }

      const timestamp = new Date().toISOString();
      console.log(`📩 [Receiver] 收到广播! (时间: ${timestamp})`);

      const payload = data.payload;
      if (!payload?.socialNeed) {
        console.warn(`   ⚠️ 消息缺少数据`);
        return;
      }

      const needData = payload.socialNeed;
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

      if (!socialNeed.needId || !socialNeed.needType) {
        return;
      }

      const messageId = `msg_${socialNeed.needId}_${Date.now()}_${crypto.randomUUID?.()?.slice(0, 8) || ''}`;

      const record: ReceivedSocialNeedRecord = {
        messageId,
        senderId: fromUserId,
        senderName: `Anonymous_${fromUserId.slice(0, 8)}`,
        receivedAt: timestamp,
        socialNeed,
        rawMessage: data,
        processed: false,
      };

      this.receivedMessages.push(record);
      this.receiverStats.messagesReceived++;
      this.receiverStats.cacheSize = this.receivedMessages.length;
      this.result.broadcastsReceived = this.receiverStats.messagesReceived;

      console.log(`   ✅ 消息已接收:`);
      console.log(`      🆔 需求ID: ${socialNeed.needId}`);
      console.log(`      📌 类型: ${socialNeed.needType}`);
      console.log(`      📝 描述: ${socialNeed.description}\n`);

    } catch (error) {
      this.receiverStats.errors++;
      this.result.errors.push(`消息处理错误: ${error}`);
      console.error(`❌ [Receiver] 处理消息失败: ${error}\n`);
    }
  }

  /**
   * 收集测试结果
   */
  private async collectResults(): Promise<void> {
    console.log('\n' + '━'.repeat(80));
    console.log('📍 步骤3: 收集测试结果');
    console.log('━'.repeat(80) + '\n');

    // 匹配发送和接收的消息
    const sentNeedIds = testSocialNeeds.map(n => n.needId);
    const receivedNeedIds = this.receivedMessages.map(m => m.socialNeed.needId);

    this.result.messagesMatched = receivedNeedIds.filter(id =>
      sentNeedIds.includes(id)
    ).length;

    this.result.endTime = new Date().toISOString();
    this.result.duration =
      new Date(this.result.endTime).getTime() -
      new Date(this.result.startTime).getTime();

    console.log('📊 数据收集完成\n');
  }

  /**
   * 生成测试报告
   */
  private generateReport(): void {
    console.log('\n' + '='.repeat(80));
    console.log('📋 测试报告');
    console.log('='.repeat(80));

    console.log(`\n⏱️ 时间信息:`);
    console.log(`   开始时间: ${this.result.startTime}`);
    console.log(`   结束时间: ${this.result.endTime}`);
    console.log(`   总耗时: ${(this.result.duration / 1000).toFixed(2)} 秒`);

    console.log(`\n🔗 连接状态:`);
    console.log(`   发送端连接: ${this.result.senderConnected ? '✅ 成功' : '❌ 失败'}`);
    console.log(`   接收端连接: ${this.result.receiverConnected ? '✅ 成功' : '❌ 失败'}`);

    console.log(`\n📡 广播统计:`);
    console.log(`   发送数量: ${this.result.broadcastsSent} 条`);
    console.log(`   接收数量: ${this.result.broadcastsReceived} 条`);
    console.log(`   消息匹配: ${this.result.messagesMatched} 条`);

    if (this.result.broadcastsSent > 0 && this.result.broadcastsReceived > 0) {
      const receiveRate =
        ((this.result.broadcastsReceived / this.result.broadcastsSent) * 100).toFixed(1);
      console.log(`   接收率: ${receiveRate}%`);
    }

    console.log(`\n❌ 错误信息 (${this.result.errors.length}):`);
    if (this.result.errors.length === 0) {
      console.log('   ✅ 无错误');
    } else {
      this.result.errors.forEach((err, index) => {
        console.log(`   ${index + 1}. ${err}`);
      });
    }

    console.log(`\n📨 接收到的消息详情:`);
    if (this.receivedMessages.length === 0) {
      console.log('   ⚠️ 未收到任何消息');
    } else {
      this.receivedMessages.forEach((msg, index) => {
        console.log(`   ${index + 1}. [${msg.socialNeed.needType}] ${msg.socialNeed.needId}`);
        console.log(`      描述: ${msg.socialNeed.description}`);
        console.log(`      来源: ${msg.senderId}`);
        console.log(`      时间: ${msg.receivedAt}`);
      });
    }

    // 最终结论
    console.log('\n' + '─'.repeat(80));
    const success =
      this.result.senderConnected &&
      this.result.receiverConnected &&
      this.result.broadcastsSent > 0 &&
      this.result.errors.length === 0;

    if (success && this.result.broadcastsReceived > 0) {
      console.log('🎉 测试结果: ✅ 通过 - 广播消息发送与接收功能正常！');
    } else if (success && this.result.broadcastsReceived === 0) {
      console.log('⚠️ 测试结果: 部分通过 - 发送成功但未收到消息（可能需要检查网络或房间配置）');
    } else {
      console.log('❌ 测试结果: 失败 - 存在连接或通信问题');
    }
    console.log('─'.repeat(80) + '\n');
  }

  /**
   * 清理资源
   */
  private async cleanup(): Promise<void> {
    console.log('🧹 清理资源...');

    if (this.broadcastTimer) {
      clearInterval(this.broadcastTimer);
      this.broadcastTimer = null;
    }

    try {
      await this.senderWebRTC.shutdown();
    } catch (e) {
      console.warn('发送端关闭警告:', e);
    }

    try {
      await this.receiverWebRTC.shutdown();
    } catch (e) {
      console.warn('接收端关闭警告:', e);
    }

    console.log('✅ 资源清理完成\n');
  }
}

// ==================== 辅助函数 ====================

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ==================== 主程序 ====================

async function main() {
  const test = new BroadcastIntegrationTest();

  try {
    const result = await test.runTest();

    console.log('='.repeat(80));
    console.log('🏁 广播消息集成测试结束');
    console.log('='.repeat(80) + '\n');

    process.exit(result.errors.length > 0 ? 1 : 0);

  } catch (error) {
    console.error('\n💥 测试程序异常退出:', error);
    process.exit(1);
  }
}

main().catch(console.error);
