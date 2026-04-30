/**
 * 广播消息发送节点
 * ================
 *
 * 运行方式: npx tsx src/p2p/__tests__/broadcast-sender.ts
 *
 * 功能：
 * - 连接到信令服务器
 * - 初始化 WebRTC 客户端
 * - 发送社交需求广播消息（支持手动触发或定时发送）
 * - 显示发送统计信息
 */

import { SignalingClient } from '../signaling-client.js';
import { WebRTCClient } from '../webrtc-client.js';
import type { SocialNeed, SocialNeedBroadcastPayload, BroadcastStats } from '../types.js';

// ==================== 配置 ====================

const SIGNALING_URL = 'wss://jiademin2688.top';
const TEST_ROOM = 'test_room_broadcast';
const SENDER_USER_ID = `sender_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
const BROADCAST_INTERVAL = 10000; // 每10秒发送一次广播（测试用，实际生产环境为30分钟）

// ==================== 示例社交需求数据 ====================

const sampleSocialNeeds: SocialNeed[] = [
  {
    needId: 'need_001',
    needType: 'friendship',
    description: '寻找志同道合的朋友一起学习编程',
    expertiseAreas: ['TypeScript', 'WebRTC', 'P2P'],
    interests: ['技术分享', '开源项目', '远程协作'],
    interactionStyle: '轻松随意',
    createdAt: new Date().toISOString(),
  },
  {
    needId: 'need_002',
    needType: 'mentorship',
    description: '希望找到一位导师指导 WebRTC 和 P2P 技术的学习',
    expertiseAreas: ['WebRTC', '网络协议', '实时通信'],
    interests: ['技术咨询', '代码审查', '职业规划'],
    interactionStyle: '正式专业',
    createdAt: new Date().toISOString(),
  },
  {
    needId: 'need_003',
    needType: 'collaboration',
    description: '寻找合作伙伴共同开发 P2P 社交应用',
    expertiseAreas: ['全栈开发', '产品设计', '用户体验'],
    interests: ['创业', '产品开发', '市场推广'],
    interactionStyle: '高效务实',
    createdAt: new Date().toISOString(),
  },
];

// ==================== 广播发送器类 ====================

class BroadcastSender {
  private signalingClient: SignalingClient;
  private webrtcClient: WebRTCClient;
  private isRunning = false;
  private broadcastTimer: ReturnType<typeof setInterval> | null = null;
  private broadcastCount = 0;
  private currentNeedIndex = 0;
  private stats: BroadcastStats = {
    messagesBroadcast: 0,
    errors: 0,
    webrtcBroadcasts: 0,
    signalingFallback: 0,
    securityBlocked: 0,
  };

  constructor() {
    console.log(`🔧 [Sender] 正在初始化广播发送节点...`);
    console.log(`   用户ID: ${SENDER_USER_ID}`);

    this.signalingClient = new SignalingClient({
      signalingServerUrl: SIGNALING_URL,
      roomId: TEST_ROOM,
      userId: SENDER_USER_ID,
      autoReconnect: true,
      maxReconnectAttempts: -1,
      reconnectDelay: 2.0,
      maxReconnectDelay: 60.0,
      heartbeatInterval: 25,
    });

    this.webrtcClient = new WebRTCClient(this.signalingClient);
  }

  /**
   * 启动发送节点
   */
  async start(): Promise<boolean> {
    try {
      console.log('\n' + '='.repeat(70));
      console.log('🚀 广播消息发送节点启动');
      console.log('='.repeat(70));
      console.log(`\n📍 信令服务器: ${SIGNALING_URL}`);
      console.log(`📍 测试房间: ${TEST_ROOM}`);
      console.log(`📍 用户ID: ${SENDER_USER_ID}\n`);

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

      this.isRunning = true;

      // 步骤3: 立即发送第一条广播
      console.log('\n' + '━'.repeat(70));
      console.log('📍 步骤3: 发送首条广播消息');
      console.log('━'.repeat(70));

      await this.sendSingleBroadcast();

      // 步骤4: 启动定时广播
      console.log('\n' + '━'.repeat(70));
      console.log('📍 步骤4: 启动定时广播任务');
      console.log('━'.repeat(70));

      this.broadcastTimer = setInterval(() => {
        this.sendSingleBroadcast().catch((err) => {
          console.error(`[Sender] ❌ 定时广播失败: ${err}`);
          this.stats.errors++;
        });
      }, BROADCAST_INTERVAL);

      console.log(`✅ 定时广播已启动 (间隔: ${BROADCAST_INTERVAL / 1000}秒)`);
      console.log(`\n🎉 广播发送节点已就绪！正在持续发送广播消息...\n`);

      return true;

    } catch (error) {
      console.error(`\n❌ [Sender] 启动失败: ${error}`);
      return false;
    }
  }

  /**
   * 发送单条广播消息
   */
  async sendSingleBroadcast(): Promise<void> {
    if (!this.isRunning || !this.webrtcClient.isInitialized()) {
      console.warn('[Sender] ⚠️ 节点未运行或未初始化，无法发送广播');
      return;
    }

    try {
      const socialNeed = sampleSocialNeeds[this.currentNeedIndex];
      this.currentNeedIndex = (this.currentNeedIndex + 1) % sampleSocialNeeds.length;

      console.log(`\n--- 广播 #${this.broadcastCount + 1} ---`);
      console.log(`[Sender] 📤 准备发送社交需求广播:`);
      console.log(`   需求ID: ${socialNeed.needId}`);
      console.log(`   需求类型: ${socialNeed.needType}`);
      console.log(`   描述: ${socialNeed.description}`);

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

      const success = this.webrtcClient.broadcastViaSignaling('social_need', payload);

      if (success) {
        this.broadcastCount++;
        this.stats.messagesBroadcast++;
        this.stats.webrtcBroadcasts++;

        console.log(`✅ [Sender] 广播成功 (#${this.broadcastCount})`);
        console.log(`   消息类型: social_need`);
        console.log(`   匿名ID: ${payload.anonymousId.slice(0, 20)}...`);
        console.log(`   协议版本: ${payload.version}`);
        console.log(`   隐私级别: ${payload.privacyLevel}`);
      } else {
        this.stats.errors++;
        console.error(`❌ [Sender] 广播失败 (#${this.broadcastCount + 1})`);
      }

      this.printStats();

    } catch (error) {
      this.stats.errors++;
      console.error(`❌ [Sender] 发送广播异常: ${error}`);
    }
  }

  /**
   * 打印统计信息
   */
  printStats(): void {
    console.log(`\n📊 [Sender] 统计信息:`);
    console.log(`   ✅ 成功发送: ${this.stats.messagesBroadcast} 条`);
    console.log(`   ❌ 失败次数: ${this.stats.errors} 次`);
    console.log(`   📡 信令广播: ${this.stats.webrtcBroadcasts} 次`);
    console.log(`   🔒 安全拦截: ${this.stats.securityBlocked} 次`);
  }

  /**
   * 获取统计信息
   */
  getStats(): BroadcastStats {
    return { ...this.stats };
  }

  /**
   * 停止发送节点
   */
  stop(): void {
    if (!this.isRunning) {
      console.warn('[Sender] ⚠️ 节点未在运行');
      return;
    }

    this.isRunning = false;

    if (this.broadcastTimer) {
      clearInterval(this.broadcastTimer);
      this.broadcastTimer = null;
    }

    console.log('\n' + '━'.repeat(70));
    console.log('⏹️ [Sender] 已停止定时广播任务');
    this.printStats();
  }

  /**
   * 关闭节点
   */
  async shutdown(): Promise<void> {
    try {
      console.log('\n' + '━'.repeat(70));
      console.log('🧹 [Sender] 正在关闭...');

      this.stop();
      await this.webrtcClient.shutdown();

      console.log('✅ [Sender] 已关闭');
      this.printStats();

    } catch (error) {
      console.error(`[Sender] 关闭时出错: ${error}`);
    }
  }
}

// ==================== 辅助函数 ====================

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ==================== 主程序 ====================

async function main() {
  const sender = new BroadcastSender();

  try {
    const started = await sender.start();

    if (!started) {
      throw new Error('发送节点启动失败');
    }

    // 保持运行一段时间以观察广播效果
    console.log('\n⏳ 保持运行 60 秒以观察广播效果...');
    console.log('   按 Ctrl+C 可提前退出\n');

    await delay(60000); // 运行60秒

  } catch (error) {
    console.error('\n❌ 发生错误:', error);
  } finally {
    await sender.shutdown();

    console.log('\n' + '='.repeat(70));
    console.log('🏁 广播消息发送节点测试结束');
    console.log('='.repeat(70) + '\n');
  }
}

// 运行主程序
main().catch(console.error);
