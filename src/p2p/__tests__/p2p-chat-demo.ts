/**
 * 双端点 P2P 对话演示脚本
 * =====================
 * 
 * 运行方式: npx ts-node src/p2p/__tests__/p2p-chat-demo.ts
 * 
 * 功能：
 * - 创建两个客户端（Alice 和 Bob）
 * - 连接到信令服务器
 * - 加入同一个房间
 * - 进行多轮对话
 */

import { io, Socket } from 'socket.io-client';

// 配置
const SIGNALING_URL = 'wss://jiademin2688.top';
const TEST_ROOM = 'test_room_123';
const TIMEOUT = 25000;

// 客户端类
class ChatClient {
  public socket: Socket;
  public name: string;
  public userId: string;
  public connected = false;
  public messages: string[] = [];

  constructor(name: string) {
    this.name = name;
    this.userId = `${name}_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    
    console.log(`🔧 [${this.name}] 正在创建客户端...`);
    console.log(`   用户ID: ${this.userId}`);
    
    this.socket = io(SIGNALING_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      timeout: TIMEOUT,
      query: { userId: this.userId },
    });

    // 设置事件监听
    this.socket.on('connect', () => {
      this.connected = true;
      console.log(`✅ [${this.name}] 已连接到信令服务器`);
      console.log(`   Socket ID: ${this.socket.id}`);
    });

    this.socket.on('disconnect', (reason) => {
      this.connected = false;
      console.log(`🔌 [${this.name}] 断开连接: ${reason}`);
    });

    this.socket.on('connect_error', (err) => {
      console.error(`❌ [${this.name}] 连接错误:`, err.message);
    });

    this.socket.on('message', (data: any) => {
      const msg = typeof data === 'string' ? data : JSON.stringify(data);
      this.messages.push(msg);
      console.log(`📨 [${this.name}] 收到消息: ${msg.slice(0, 80)}...`);
    });

    this.socket.on('room-message', (data: any) => {
      const msg = typeof data === 'string' ? data : JSON.stringify(data);
      this.messages.push(msg);
      console.log(`🏠 [${this.name}] 收到房间消息: ${msg.slice(0, 80)}...`);
    });

    this.socket.on('broadcast', (data: any) => {
      const msg = typeof data === 'string' ? data : JSON.stringify(data);
      this.messages.push(msg);
      console.log(`📢 [${this.name}] 收到广播: ${msg.slice(0, 80)}...`);
    });
  }

  async connect(): Promise<boolean> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        console.log(`⏰ [${this.name}] 连接等待超时 (${TIMEOUT}ms)`);
        resolve(this.connected);
      }, TIMEOUT);

      const checkConnected = () => {
        if (this.connected) {
          clearTimeout(timer);
          resolve(true);
        } else {
          setTimeout(checkConnected, 500);
        }
      };

      checkConnected();
      
      // 同时监听 connect 事件
      this.socket.once('connect', () => {
        clearTimeout(timer);
        resolve(true);
      });
    });
  }

  joinRoom(roomId: string): void {
    console.log(`🚪 [${this.name}] 尝试加入房间: ${roomId}`);
    this.socket.emit('join-room', { roomId, userId: this.userId }, (response: any) => {
      console.log(`📥 [${this.name}] 加入房间响应:`, response || '无响应');
    });
  }

  sendMessage(event: string, data: any): void {
    console.log(`📤 [${this.name}] 发送 ${event}:`, typeof data === 'string' ? data : JSON.stringify(data).slice(0, 60));
    this.socket.emit(event, data);
  }

  disconnect(): void {
    if (this.socket.connected) {
      this.socket.disconnect();
      this.connected = false;
      console.log(`🔌 [${this.name}] 已断开连接`);
    }
  }
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ==================== 主程序 ====================

async function main() {
  console.log('\n' + '='.repeat(70));
  console.log('💬 双端点 P2P 对话演示');
  console.log('='.repeat(70));
  console.log(`\n📍 信令服务器: ${SIGNALING_URL}`);
  console.log(`📍 测试房间: ${TEST_ROOM}\n`);

  let alice: ChatClient;
  let bob: ChatClient;

  try {
    // 步骤1: 创建 Alice
    console.log('━'.repeat(70));
    console.log('📍 步骤1: 创建 Alice');
    console.log('━'.repeat(70));
    alice = new ChatClient('Alice');
    
    console.log('\n⏳ 等待 Alice 连接...');
    await alice.connect();
    
    if (!alice.connected) {
      throw new Error('Alice 连接失败');
    }
    
    await delay(2000); // 等待2秒

    // 步骤2: 创建 Bob
    console.log('\n' + '━'.repeat(70));
    console.log('📍 步骤2: 创建 Bob');
    console.log('━'.repeat(70));
    bob = new ChatClient('Bob');
    
    console.log('\n⏳ 等待 Bob 连接...');
    await bob.connect();
    
    if (!bob.connected) {
      throw new Error('Bob 连接失败');
    }
    
    await delay(1500); // 等待1.5秒

    // 步骤3: 加入房间
    console.log('\n' + '━'.repeat(70));
    console.log('📍 步骤3: 加入房间');
    console.log('━'.repeat(70));
    
    alice.joinRoom(TEST_ROOM);
    await delay(500);
    
    bob.joinRoom(TEST_ROOM);
    await delay(1000);

    // 步骤4: 开始对话
    console.log('\n' + '━'.repeat(70));
    console.log('📍 步骤4: 开始对话');
    console.log('━'.repeat(70));

    const dialogues = [
      { from: 'Alice', to: 'Bob', message: '你好 Bob！我是 Alice 👋' },
      { from: 'Bob', to: 'Alice', message: '你好 Alice！很高兴见到你 😊' },
      { from: 'Alice', to: 'Bob', message: '今天天气真不错！你在做什么？' },
      { from: 'Bob', to: 'Alice', message: '我在测试 P2P 通信功能呢！' },
      { from: 'Alice', to: 'Bob', message: '太棒了！通信看起来很正常 🎉' },
      { from: 'Bob', to: 'Alice', message: '是的！我们可以正常聊天了 💬' },
    ];

    for (let i = 0; i < dialogues.length; i++) {
      const { from, to, message } = dialogues[i];
      const sender = from === 'Alice' ? alice : bob;
      
      console.log(`\n--- 第 ${i + 1} 轮 ---`);
      console.log(`${from}: "${message}"`);

      // 发送多种类型的消息
      sender.sendMessage('message', {
        from,
        to,
        content: message,
        timestamp: new Date().toISOString(),
      });

      sender.sendMessage('room-message', {
        roomId: TEST_ROOM,
        from,
        text: message,
        round: i + 1,
      });

      sender.sendMessage('chat', {
        type: 'text',
        sender: from,
        receiver: to,
        payload: message,
      });

      await delay(2000); // 每轮等待2秒
    }

    // 步骤5: 统计结果
    console.log('\n' + '━'.repeat(70));
    console.log('📍 步骤5: 对话统计');
    console.log('━'.repeat(70));

    console.log(`\n📊 对话结果:`);
    console.log(`   ✅ Alice 连接状态: ${alice.connected ? '正常' : '断开'}`);
    console.log(`   ✅ Bob 连接状态: ${bob.connected ? '正常' : '断开'}`);
    console.log(`   📨 Alice 收到消息数: ${alice.messages.length}`);
    console.log(`   📨 Bob 收到消息数: ${bob.messages.length}`);

    if (alice.messages.length > 0 || bob.messages.length > 0) {
      console.log(`\n✅ 对话成功！两个节点之间可以正常通信！`);
    } else {
      console.log(`\n⚠️ 未收到消息（可能是服务端不转发或需要不同的消息格式）`);
      console.log(`   但两个节点都已成功连接到信令服务器`);
    }

    // 保持连接一段时间观察
    console.log('\n⏳ 保持连接 5 秒以观察更多消息...');
    await delay(5000);

    // 最终统计
    console.log(`\n📊 最终统计:`);
    console.log(`   📨 Alice 总共收到: ${alice.messages.length} 条消息`);
    console.log(`   📨 Bob 总共收到: ${bob.messages.length} 条消息`);

  } catch (error) {
    console.error('\n❌ 发生错误:', error);
  } finally {
    // 清理
    console.log('\n' + '━'.repeat(70));
    console.log('🧹 清理资源');
    console.log('━'.repeat(70));
    
    if (alice) alice.disconnect();
    if (bob) bob.disconnect();

    await delay(500);

    console.log('\n' + '='.repeat(70));
    console.log('🏁 双端点 P2P 对话演示结束');
    console.log('='.repeat(70) + '\n');
  }
}

// 运行主程序
main().catch(console.error);
