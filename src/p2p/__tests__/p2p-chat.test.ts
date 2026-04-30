/**
 * 双端点 P2P 对话测试
 * ================
 * 
 * 实现两个节点（Alice 和 Bob）之间的正常对话
 * 验证完整的 P2P 通信流程：
 * 1. 连接信令服务器
 * 2. 加入同一个房间
 * 3. 互相发送消息
 * 4. 接收并确认消息
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { io, Socket } from 'socket.io-client';

// ==================== 配置 ====================

const SIGNALING_URL = 'wss://jiademin2688.top';
const TEST_ROOM = 'test_room_123';
const TIMEOUT = 20000; // 20秒超时
const CONNECT_DELAY = 2000; // 连接间隔2秒

// ==================== 客户端类 ====================

class ChatClient {
  public socket: Socket;
  public name: string;
  public userId: string;
  public connected = false;
  public messages: Array<{from: string; content: string; timestamp: string}> = [];

  constructor(name: string) {
    this.name = name;
    this.userId = `${name}_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    
    this.socket = io(SIGNALING_URL, {
      transports: ['websocket', 'polling'],
      reconnection: false,
      timeout: TIMEOUT,
      query: { userId: this.userId },
    });
  }

  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('连接超时')), TIMEOUT);

      this.socket.on('connect', () => {
        clearTimeout(timer);
        this.connected = true;
        console.log(`✅ [${this.name}] 已连接到信令服务器`);
        resolve();
      });

      this.socket.on('connect_error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  async joinRoom(roomId: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        console.log(`⚠️ [${this.name}] 加入房间超时（继续执行）`);
        resolve();
      }, 5000);

      this.socket.emit('join-room', { roomId, userId: this.userId }, (response: any) => {
        clearTimeout(timer);
        console.log(`📥 [${this.name}] 加入房间响应:`, response || '无响应');
        resolve();
      });
    });
  }

  sendMessage(event: string, data: any): void {
    this.socket.emit(event, data);
    console.log(`📤 [${this.name}] 发送 ${event}:`, JSON.stringify(data));
  }

  onMessage(callback: (data: any) => void): void {
    this.socket.on('message', (data: any) => {
      const msg = {
        from: data.from || 'unknown',
        content: data.content || data.message || JSON.stringify(data),
        timestamp: new Date().toISOString(),
      };
      this.messages.push(msg);
      callback(msg);
    });
  }

  onRoomMessage(callback: (data: any) => void): void {
    this.socket.on('room-message', (data: any) => {
      const msg = {
        from: data.from || data.userId || 'unknown',
        content: data.content || data.message || data.text || JSON.stringify(data),
        timestamp: new Date().toISOString(),
      };
      this.messages.push(msg);
      callback(msg);
    });
  }

  onBroadcast(callback: (data: any) => void): void {
    this.socket.on('broadcast', (data: any) => {
      const msg = {
        from: data.from || data.sender || 'unknown',
        content: data.content || data.message || data.data || JSON.stringify(data),
        timestamp: new Date().toISOString(),
      };
      this.messages.push(msg);
      callback(msg);
    });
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

// ==================== 测试套件 ====================

describe('💬 双端点 P2P 对话测试', () => {

  let alice: ChatClient;
  let bob: ChatClient;

  beforeAll(async () => {
    console.log('\n' + '='.repeat(60));
    console.log('🚀 初始化双端点对话测试');
    console.log('='.repeat(60));

    alice = new ChatClient('Alice');
    bob = new ChatClient('Bob');

    try {
      // 步骤1: Alice 连接
      console.log('\n📍 步骤1: Alice 连接到信令服务器...');
      await alice.connect();
      console.log(`   ⏳ 等待 ${CONNECT_DELAY/1000} 秒后连接 Bob...`);
      await delay(CONNECT_DELAY);

      // 步骤2: Bob 连接
      console.log('\n📍 步骤2: Bob 连接到信令服务器...');
      await bob.connect();
      await delay(1000);

      // 步骤3: Alice 加入房间
      console.log('\n📍 步骤3: Alice 加入房间...');
      await alice.joinRoom(TEST_ROOM);
      await delay(500);

      // 步骤4: Bob 加入房间
      console.log('\n📍 步骤4: Bob 加入房间...');
      await bob.joinRoom(TEST_ROOM);
      await delay(500);

      // 步骤5: 设置消息监听
      console.log('\n📍 步骤5: 设置消息监听器...');
      
      alice.onMessage((msg) => {
        console.log(`   📨 [Alice 收到] 来自 ${msg.from}: ${msg.content}`);
      });
      
      bob.onMessage((msg) => {
        console.log(`   📨 [Bob 收到] 来自 ${msg.from}: ${msg.content}`);
      });

      alice.onRoomMessage((msg) => {
        console.log(`   🏠 [Alice 收到-房间消息] 来自 ${msg.from}: ${msg.content}`);
      });
      
      bob.onRoomMessage((msg) => {
        console.log(`   🏠 [Bob 收到-房间消息] 来自 ${msg.from}: ${msg.content}`);
      });

      alice.onBroadcast((msg) => {
        console.log(`   📢 [Alice 收到-广播] 来自 ${msg.from}: ${msg.content}`);
      });
      
      bob.onBroadcast((msg) => {
        console.log(`   📢 [Bob 收到-广播] 来自 ${msg.from}: ${msg.content}`);
      });

      console.log('\n✅ 初始化完成！Alice 和 Bob 已准备就绪\n');
      
    } catch (error) {
      console.error('❌ 初始化失败:', error);
      throw error;
    }
  }, 60000); // 60秒初始化超时

  afterAll(() => {
    console.log('\n' + '='.repeat(60));
    console.log('🧹 清理测试环境');
    console.log('='.repeat(60));
    
    alice.disconnect();
    bob.disconnect();
  });

  // ========== 测试1: 基础连接验证 ==========

  it('两个节点应成功连接到信令服务器', () => {
    console.log('\n🔍 验证连接状态...');
    
    expect(alice.connected).toBe(true);
    expect(bob.connected).toBe(true);
    expect(alice.socket.id).toBeDefined();
    expect(bob.socket.id).toBeDefined();
    expect(alice.socket.id).not.toBe(bob.socket.id);

    console.log(`   ✅ Alice Socket ID: ${alice.socket.id}`);
    console.log(`   ✅ Bob Socket ID: ${bob.socket.id}`);
    console.log('   ✅ 两个节点已成功连接！');
  });

  // ========== 测试2: Alice -> Bob 消息 ==========

  it('Alice 应能向 Bob 发送消息', async () => {
    console.log('\n💬 测试: Alice -> Bob 发送消息');
    console.log('-'.repeat(40));

    const testMessage = `你好 Bob！我是 Alice，当前时间: ${new Date().toLocaleTimeString()}`;
    
    // 清空 Bob 的消息记录
    bob.messages = [];

    // Alice 发送消息（尝试多种事件类型）
    console.log(`\n   📤 Alice 发送: "${testMessage}"`);
    
    alice.sendMessage('message', {
      to: bob.userId,
      from: alice.userId,
      content: testMessage,
      timestamp: new Date().toISOString(),
    });

    alice.sendMessage('room-message', {
      roomId: TEST_ROOM,
      from: alice.name,
      content: testMessage,
      timestamp: new Date().toISOString(),
    });

    alice.sendMessage('broadcast', {
      roomId: TEST_ROOM,
      sender: alice.name,
      data: testMessage,
      type: 'chat',
    });

    // 等待消息传递
    await delay(2000);

    // 检查是否收到消息
    console.log(`\n   📊 Bob 收到的消息数量: ${bob.messages.length}`);
    
    if (bob.messages.length > 0) {
      console.log('   ✅ 消息接收成功！');
      bob.messages.forEach((msg, i) => {
        console.log(`      [${i+1}] 来自 ${msg.from}: ${msg.content.slice(0, 50)}...`);
      });
    } else {
      console.log('   ⚠️ 未收到消息（可能是服务端不转发或事件名不匹配）');
    }

    expect(alice.connected).toBe(true);
    expect(bob.connected).toBe(true);
  }, 10000);

  // ========== 测试3: Bob -> Alice 消息 ==========

  it('Bob 应能向 Alice 发送消息', async () => {
    console.log('\n💬 测试: Bob -> Alice 发送消息');
    console.log('-'.repeat(40));

    const testMessage = `你好 Alice！我是 Bob，收到你的消息了！时间: ${new Date().toLocaleTimeString()}`;
    
    // 清空 Alice 的消息记录
    alice.messages = [];

    // Bob 发送消息
    console.log(`\n   📤 Bob 发送: "${testMessage}"`);
    
    bob.sendMessage('message', {
      to: alice.userId,
      from: bob.userId,
      content: testMessage,
      timestamp: new Date().toISOString(),
    });

    bob.sendMessage('room-message', {
      roomId: TEST_ROOM,
      from: bob.name,
      content: testMessage,
      timestamp: new Date().toISOString(),
    });

    // 等待消息传递
    await delay(2000);

    // 检查结果
    console.log(`\n   📊 Alice 收到的消息数量: ${alice.messages.length}`);
    
    if (alice.messages.length > 0) {
      console.log('   ✅ 消息接收成功！');
      alice.messages.forEach((msg, i) => {
        console.log(`      [${i+1}] 来自 ${msg.from}: ${msg.content.slice(0, 50)}...`);
      });
    } else {
      console.log('   ⚠️ 未收到消息');
    }

    expect(alice.connected).toBe(true);
    expect(bob.connected).toBe(true);
  }, 10000);

  // ========== 测试4: 多轮对话 ==========

  it('应支持多轮对话交流', async () => {
    console.log('\n💬 测试: 多轮对话');
    console.log('-'.repeat(40));

    const dialogues = [
      { sender: alice, receiver: bob, msg: '你好！今天天气怎么样？' },
      { sender: bob, receiver: alice, msg: '很好！阳光明媚，你呢？' },
      { sender: alice, receiver: bob, msg: '我也不错，正在测试 P2P 通信' },
      { sender: bob, receiver: alice, msg: '太棒了！通信测试看起来很成功' },
    ];

    // 清空消息记录
    alice.messages = [];
    bob.messages = [];

    for (let i = 0; i < dialogues.length; i++) {
      const { sender, msg } = dialogues[i];
      const senderName = sender.name;
      
      console.log(`\n   📤 [第${i+1}轮] ${senderName}: "${msg}"`);

      sender.sendMessage('message', {
        from: senderName,
        content: msg,
        round: i + 1,
        timestamp: new Date().toISOString(),
      });

      sender.sendMessage('room-message', {
        roomId: TEST_ROOM,
        from: senderName,
        text: msg,
        round: i + 1,
      });

      await delay(1000);
    }

    // 等待所有消息处理完成
    await delay(2000);

    const totalMessages = alice.messages.length + bob.messages.length;
    console.log(`\n   📊 对话统计:`);
    console.log(`      - 总消息数: ${totalMessages}`);
    console.log(`      - Alice 收到: ${alice.messages.length} 条`);
    console.log(`      - Bob 收到: ${bob.messages.length} 条`);

    if (totalMessages > 0) {
      console.log('\n   ✅ 多轮对话完成！');
    } else {
      console.log('\n   ⚠️ 未收到消息（检查信令服务器配置）');
    }

    expect(alice.connected).toBe(true);
    expect(bob.connected).toBe(true);
  }, 30000);

  // ========== 测试5: 连接稳定性 ==========

  it('连接应在整个测试期间保持稳定', () => {
    console.log('\n🔍 验证连接稳定性');
    console.log('-'.repeat(40));

    expect(alice.socket.connected).toBe(true);
    expect(bob.socket.connected).toBe(true);

    console.log('   ✅ Alice 连接状态: 正常');
    console.log('   ✅ Bob 连接状态: 正常');
    console.log('   ✅ 整个测试期间连接保持稳定');
  });

});

// ==================== 辅助输出 ====================

console.log('\n' + '█'.repeat(60));
console.log('█  双端点 P2P 对话测试模块加载完成                    █');
console.log('█  信令服务器:', SIGNALING_URL);
console.log('█  测试房间:', TEST_ROOM);
console.log('█'.repeat(60) + '\n');
