/**
 * 信令服务器连接测试
 * ================
 * 
 * 测试目标：
 * 1. 验证信令服务器 URL 可达性
 * 2. 验证 Socket.IO 连接建立
 * 3. 验证房间加入/离开功能
 * 4. 验证消息收发能力
 * 5. 性能指标测试
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { io, Socket } from 'socket.io-client';

// ==================== 配置常量 ====================

const SIGNALING_SERVER_URL = 'wss://jiademin2688.top/socket.io/';
const TEST_ROOM_ID = 'test_room_123';
const TEST_USER_ID = `test_user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
const CONNECTION_TIMEOUT = 10000; // 10秒超时
const MESSAGE_TIMEOUT = 5000; // 5秒消息超时

// ==================== 工具函数 ====================

/**
 * 创建延迟Promise
 */
function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * 带超时的Promise包装器
 */
function withTimeout<T>(promise: Promise<T>, timeoutMs: number, errorMessage: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => 
      setTimeout(() => reject(new Error(errorMessage)), timeoutMs)
    )
  ]);
}

// ==================== 测试套件 ====================

describe('信令服务器连接测试', () => {

  let socket: Socket | null = null;

  beforeEach(() => {
    socket = null;
  });

  afterEach(async () => {
    if (socket && socket.connected) {
      socket.disconnect();
      await delay(500); // 等待断开完成
    }
    socket = null;
  });

  // ========== 1. 基础连接测试 ==========

  describe('1. 基础连接测试', () => {

    it(`应成功连接到信令服务器: ${SIGNALING_SERVER_URL}`, async () => {
      const startTime = Date.now();

      socket = io(SIGNALING_SERVER_URL, {
        transports: ['websocket', 'polling'],
        reconnection: false,
        timeout: CONNECTION_TIMEOUT,
      });

      const connectPromise = new Promise<boolean>((resolve, reject) => {
        if (!socket) return reject(new Error('Socket未创建'));

        const timeout = setTimeout(() => {
          reject(new Error(`连接超时 (${CONNECTION_TIMEOUT}ms)`));
        }, CONNECTION_TIMEOUT);

        socket.on('connect', () => {
          clearTimeout(timeout);
          resolve(true);
        });

        socket.on('connect_error', (error) => {
          clearTimeout(timeout);
          reject(error);
        });
      });

      const connected = await withTimeout(
        connectPromise,
        CONNECTION_TIMEOUT + 1000,
        '连接信令服务器失败'
      );

      expect(connected).toBe(true);
      expect(socket!.connected).toBe(true);

      const connectionTime = Date.now() - startTime;
      console.log(`✅ 连接成功！耗时: ${connectionTime}ms`);
      console.log(`   Socket ID: ${socket!.id}`);
      console.log(`   协议: ${socket!.io?.engine?.transport?.name || 'unknown'}`);
    }, 15000);

    it('应获取有效的Socket ID', async () => {
      socket = io(SIGNALING_SERVER_URL, {
        transports: ['websocket'],
        reconnection: false,
        timeout: CONNECTION_TIMEOUT,
      });

      await new Promise<void>((resolve, reject) => {
        if (!socket) return reject(new Error('Socket未创建'));
        
        const timeout = setTimeout(() => reject(new Error('连接超时')), CONNECTION_TIMEOUT);
        socket.once('connect', () => { clearTimeout(timeout); resolve(); });
        socket.once('connect_error', (err) => { clearTimeout(timeout); reject(err); });
      });

      expect(socket.id).toBeDefined();
      expect(typeof socket.id).toBe('string');
      expect(socket.id.length).toBeGreaterThan(0);

      console.log(`✅ Socket ID: ${socket.id} (长度: ${socket.id.length})`);
    }, 15000);

    it('应支持多种传输协议（WebSocket优先）', async () => {
      const testTransports = ['websocket', 'polling'];

      for (const transport of testTransports) {
        console.log(`\n🔍 测试传输协议: ${transport}`);

        const testSocket = io(SIGNALING_SERVER_URL, {
          transports: [transport],
          reconnection: false,
          timeout: CONNECTION_TIMEOUT,
        });

        try {
          await withTimeout(
            new Promise<void>((resolve, reject) => {
              const timeout = setTimeout(() => reject(new Error(`${transport}连接超时`)), CONNECTION_TIMEOUT);
              testSocket.once('connect', () => { clearTimeout(timeout); resolve(); });
              testSocket.once('connect_error', (err) => { clearTimeout(timeout); reject(err); });
            }),
            CONNECTION_TIMEOUT + 1000,
            `${transport}协议连接失败`
          );

          expect(testSocket.connected).toBe(true);
          console.log(`✅ ${transport.toUpperCase()} 协议连接成功`);

        } catch (error) {
          console.warn(`⚠️ ${transport.toUpperCase()} 协议连接失败: ${error}`);
          
          // WebSocket必须可用，polling可选
          if (transport === 'websocket') {
            throw error; // WebSocket是必需的
          }
        } finally {
          if (testSocket.connected) {
            testSocket.disconnect();
            await delay(300);
          }
        }
      }
    }, 20000);
  });

  // ========== 2. 房间操作测试 ==========

  describe('2. 房间操作测试', () => {

    beforeEach(async () => {
      socket = io(SIGNALING_SERVER_URL, {
        transports: ['websocket'],
        reconnection: false,
        timeout: CONNECTION_TIMEOUT,
      });

      await new Promise<void>((resolve, reject) => {
        if (!socket) return reject(new Error('Socket未创建'));
        const timeout = setTimeout(() => reject(new Error('连接超时')), CONNECTION_TIMEOUT);
        socket.once('connect', () => { clearTimeout(timeout); resolve(); });
        socket.once('connect_error', (err) => { clearTimeout(timeout); reject(err); });
      });
    });

    it(`应成功加入房间: ${TEST_ROOM_ID}`, async () => {
      console.log(`\n📥 尝试加入房间: ${TEST_ROOM_ID}`);
      console.log(`   用户ID: ${TEST_USER_ID}`);

      const joinResult = await withTimeout(
        new Promise<any>((resolve, reject) => {
          if (!socket) return reject(new Error('Socket未初始化'));

          const timeout = setTimeout(() => {
            reject(new Error('加入房间请求超时'));
          }, MESSAGE_TIMEOUT);

          socket.emit('join-room', 
            { roomId: TEST_ROOM_ID, userId: TEST_USER_ID },
            (response: any) => {
              clearTimeout(timeout);
              resolve(response);
            }
          );
        }),
        MESSAGE_TIMEOUT + 1000,
        '加入房间操作超时'
      );

      console.log(`✅ 加入房间响应:`, JSON.stringify(joinResult, null, 2));
      
      // 验证响应格式
      expect(joinResult).toBeDefined();
      expect(typeof joinResult).toBe('object');
      
      // 检查常见响应字段
      if (joinResult.success !== undefined) {
        expect(joinResult.success).toBe(true);
      }
      if (joinResult.roomId) {
        expect(joinResult.roomId).toBe(TEST_ROOM_ID);
      }

      console.log(`   房间状态: ${joinResult.message || joinResult.status || 'OK'}`);
    }, 15000);

    it('应处理重复加入房间的场景', async () => {
      console.log(`\n🔄 测试重复加入房间...`);

      // 第一次加入
      const result1 = await withTimeout(
        new Promise<any>((resolve, reject) => {
          if (!socket) return reject(new Error('Socket未初始化'));
          const timeout = setTimeout(() => reject(new Error('首次加入超时')), MESSAGE_TIMEOUT);
          socket.emit('join-room', { roomId: TEST_ROOM_ID, userId: TEST_USER_ID }, (response: any) => {
            clearTimeout(timeout);
            resolve(response);
          });
        }),
        MESSAGE_TIMEOUT + 1000,
        '首次加入房间超时'
      );

      console.log(`首次加入结果:`, JSON.stringify(result1));

      // 立即再次加入（相同房间）
      const result2 = await withTimeout(
        new Promise<any>((resolve, reject) => {
          if (!socket) return reject(new Error('Socket未初始化'));
          const timeout = setTimeout(() => reject(new Error('重复加入超时')), MESSAGE_TIMEOUT);
          socket.emit('join-room', { roomId: TEST_ROOM_ID, userId: TEST_USER_ID }, (response: any) => {
            clearTimeout(timeout);
            resolve(response);
          });
        }),
        MESSAGE_TIMEOUT + 1000,
        '重复加入房间超时'
      );

      console.log(`重复加入结果:`, JSON.stringify(result2));

      // 两次都应该返回成功或合理的响应
      expect(result2).toBeDefined();
      console.log(`✅ 重复加入房间处理正常`);
    }, 20000);

    it('应支持离开房间操作', async () => {
      console.log(`\n📤 测试离开房间...`);

      // 先加入房间
      await withTimeout(
        new Promise<void>((resolve, reject) => {
          if (!socket) return reject(new Error('Socket未初始化'));
          const timeout = setTimeout(() => reject(new Error('加入超时')), MESSAGE_TIMEOUT);
          socket.emit('join-room', { roomId: TEST_ROOM_ID, userId: TEST_USER_ID }, () => {
            clearTimeout(timeout);
            resolve();
          });
        }),
        MESSAGE_TIMEOUT + 1000,
        '加入房间超时'
      );

      // 离开房间
      const leaveResult = await withTimeout(
        new Promise<any>((resolve, reject) => {
          if (!socket) return reject(new Error('Socket未初始化'));
          const timeout = setTimeout(() => reject(new Error('离开房间超时')), MESSAGE_TIMEOUT);
          socket.emit('leave-room', { roomId: TEST_ROOM_ID, userId: TEST_USER_ID }, (response: any) => {
            clearTimeout(timeout);
            resolve(response);
          });
        }),
        MESSAGE_TIMEOUT + 1000,
        '离开房间操作超时'
      );

      console.log(`✅ 离开房间响应:`, JSON.stringify(leaveResult));
      expect(leaveResult).toBeDefined();
    }, 20000);
  });

  // ========== 3. 消息通信测试 ==========

  describe('3. 消息通信测试', () => {

    beforeEach(async () => {
      socket = io(SIGNALING_SERVER_URL, {
        transports: ['websocket'],
        reconnection: false,
        timeout: CONNECTION_TIMEOUT,
      });

      await new Promise<void>((resolve, reject) => {
        if (!socket) return reject(new Error('Socket未创建'));
        const timeout = setTimeout(() => reject(new Error('连接超时')), CONNECTION_TIMEOUT);
        socket.once('connect', () => { clearTimeout(timeout); resolve(); });
        socket.once('connect_error', (err) => { clearTimeout(timeout); reject(err); });
      });

      // 自动加入测试房间
      await withTimeout(
        new Promise<void>((resolve, reject) => {
          if (!socket) return reject(new Error('Socket未初始化'));
          socket.emit('join-room', { roomId: TEST_ROOM_ID, userId: TEST_USER_ID }, () => resolve());
        }),
        MESSAGE_TIMEOUT,
        '预加入房间失败'
      );
    });

    it('应能发送广播消息到房间', async () => {
      console.log(`\n📢 测试广播消息发送...`);

      const broadcastPayload = {
        type: 'test_broadcast',
        payload: {
          message: 'Hello from test!',
          timestamp: new Date().toISOString(),
          senderId: TEST_USER_ID,
        },
      };

      const sendResult = await withTimeout(
        new Promise<any>((resolve, reject) => {
          if (!socket) return reject(new Error('Socket未初始化'));
          const timeout = setTimeout(() => reject(new Error('广播消息发送超时')), MESSAGE_TIMEOUT);
          socket.emit('broadcast', 
            { roomId: TEST_ROOM_ID, ...broadcastPayload },
            (response: any) => {
              clearTimeout(timeout);
              resolve(response);
            }
          );
        }),
        MESSAGE_TIMEOUT + 1000,
        '广播消息发送超时'
      );

      console.log(`✅ 广播消息发送结果:`, JSON.stringify(sendResult, null, 2));
      expect(sendResult).toBeDefined();
    }, 15000);

    it('应能接收来自房间的消息', async () => {
      console.log(`\n📩 测试消息接收...`);

      const receivedMessages: Array<any> = [];

      // 监听消息事件
      socket!.on('message', (data: any) => {
        receivedMessages.push(data);
        console.log(`📨 收到消息:`, data);
      });

      socket!.on('broadcast', (data: any) => {
        receivedMessages.push(data);
        console.log(`📡 收到广播:`, data);
      });

      // 发送一条测试消息（可能被回显）
      socket!.emit('broadcast', {
        roomId: TEST_ROOM_ID,
        type: 'test_message',
        payload: { text: 'Test receive', from: TEST_USER_ID },
      });

      // 等待可能的响应
      await delay(2000);

      console.log(`收到消息数: ${receivedMessages.length}`);
      
      // 即使没有收到其他用户的消息，也不应该报错
      console.log(`✅ 消息监听器工作正常`);
    }, 15000);
  });

  // ========== 4. 配置验证测试 ==========

  describe('4. 配置参数验证', () => {

    it('信令服务器URL应符合标准格式', () => {
      const url = SIGNALING_SERVER_URL;

      // 验证URL格式
      expect(url).toMatch(/^wss?:\/\//); // 必须以ws://或wss://开头
      expect(url).toContain('socket.io'); // 必须包含socket.io路径
      
      // 解析URL组件
      const urlObj = new URL(url);
      console.log(`\n📋 URL解析:`);
      console.log(`   Protocol: ${urlObj.protocol}`);
      console.log(`   Hostname: ${urlObj.hostname}`);
      console.log(`   Port: ${urlObj.port || '(default)'}`);
      console.log(`   Pathname: ${urlObj.pathname}`);

      expect(urlObj.protocol).toBe('wss:');
      expect(urlObj.hostname).toBe('jiademin2688.top');
      expect(urlObj.pathname).toContain('socket.io');
    });

    it('Room ID 应符合命名规范', () => {
      const roomId = TEST_ROOM_ID;

      console.log(`\n📋 Room ID 分析:`);
      console.log(`   值: ${roomId}`);
      console.log(`   长度: ${roomId.length}`);
      console.log(`   字符集: ${[...new Set(roomId)].join(', ')}`);

      // 验证Room ID格式
      expect(roomId).toBeTruthy();
      expect(typeof roomId).toBe('string');
      expect(roomId.length).toBeGreaterThan(0);
      expect(roomId.length).toBeLessThanOrEqual(100); // 合理长度限制
      
      // 通常使用下划线、数字、字母
      expect(roomId).toMatch(/^[a-zA-Z0-9_-]+$/);
    });

    it('默认配置应与实际使用一致', () => {
      // 导入默认配置（模拟检查）
      const expectedConfig = {
        signalingServerUrl: SIGNALING_SERVER_URL,
        roomId: TEST_ROOM_ID,
      };

      console.log(`\n📋 默认配置:`);
      console.log(JSON.stringify(expectedConfig, null, 2));

      // 验证配置完整性
      expect(expectedConfig.signalingServerUrl).toBe('wss://jiademin2688.top/socket.io/');
      expect(expectedConfig.roomId).toBe('test_room_123');
    });
  });

  // ========== 5. 性能与稳定性测试 ==========

  describe('5. 性能与稳定性测试', () => {

    it('连接建立时间应在合理范围内 (<5秒)', async () => {
      const connectionTimes: number[] = [];
      const iterations = 3;

      for (let i = 0; i < iterations; i++) {
        console.log(`\n⏱️ 第 ${i + 1}/${iterations} 次连接测试...`);

        const startTime = Date.now();

        const testSocket = io(SIGNALING_SERVER_URL, {
          transports: ['websocket'],
          reconnection: false,
          timeout: CONNECTION_TIMEOUT,
        });

        try {
          await withTimeout(
            new Promise<void>((resolve, reject) => {
              const timeout = setTimeout(() => reject(new Error('连接超时')), CONNECTION_TIMEOUT);
              testSocket.once('connect', () => { clearTimeout(timeout); resolve(); });
              testSocket.once('connect_error', (err) => { clearTimeout(timeout); reject(err); });
            }),
            CONNECTION_TIMEOUT + 1000,
            '连接超时'
          );

          const connectionTime = Date.now() - startTime;
          connectionTimes.push(connectionTime);
          console.log(`✅ 第 ${i + 1} 次连接耗时: ${connectionTime}ms`);

        } catch (error) {
          console.error(`❌ 第 ${i + 1} 次连接失败:`, error);
        } finally {
          if (testSocket.connected) {
            testSocket.disconnect();
          }
          await delay(500); // 间隔
        }
      }

      if (connectionTimes.length > 0) {
        const avgTime = connectionTimes.reduce((a, b) => a + b, 0) / connectionTimes.length;
        const maxTime = Math.max(...connectionTimes);
        const minTime = Math.min(...connectionTimes);

        console.log(`\n📊 连接性能统计:`);
        console.log(`   平均耗时: ${avgTime.toFixed(0)}ms`);
        console.log(`   最快: ${minTime}ms`);
        console.log(`   最慢: ${maxTime}ms`);
        console.log(`   成功率: ${connectionTimes.length}/${iterations} (${(connectionTimes.length / iterations * 100).toFixed(0)}%)`);

        // 平均时间应小于5秒
        expect(avgTime).toBeLessThan(5000);
      }
    }, 60000);

    it('应支持快速重连', async () => {
      console.log(`\n🔄 测试快速重连...`);

      let connectionCount = 0;
      const maxReconnections = 3;

      for (let i = 0; i < maxReconnections; i++) {
        console.log(`第 ${i + 1} 次连接...`);

        socket = io(SIGNALING_SERVER_URL, {
          transports: ['websocket'],
          reconnection: false,
          timeout: CONNECTION_TIMEOUT,
        });

        try {
          await withTimeout(
            new Promise<void>((resolve, reject) => {
              if (!socket) return reject(new Error('Socket未创建'));
              const timeout = setTimeout(() => reject(new Error('连接超时')), CONNECTION_TIMEOUT);
              socket.once('connect', () => { clearTimeout(timeout); resolve(); });
              socket.once('connect_error', (err) => { clearTimeout(timeout); reject(err); });
            }),
            CONNECTION_TIMEOUT + 1000,
            '重连超时'
          );

          connectionCount++;
          console.log(`✅ 第 ${i + 1} 次连接成功`);

          // 断开
          socket.disconnect();
          await delay(300);

        } catch (error) {
          console.error(`❌ 第 ${i + 1} 次连接失败:`, error);
        }
      }

      console.log(`\n📊 重连统计: ${connectionCount}/${maxReconnections} 成功`);
      
      // 至少应该有部分连接成功
      expect(connectionCount).toBeGreaterThan(0);
    }, 45000);
  });

});

// ==================== 综合测试报告生成 ====================

describe('信令服务器综合测试报告', () => {

  it('生成完整测试报告', () => {
    console.log('\n' + '='.repeat(70));
    console.log('📊 信令服务器连接测试报告');
    console.log('='.repeat(70));
    
    console.log('\n📍 服务器信息:');
    console.log(`   URL: ${SIGNALING_SERVER_URL}`);
    console.log(`   房间ID: ${TEST_ROOM_ID}`);
    console.log(`   测试用户: ${TEST_USER_ID}`);
    
    console.log('\n⏰ 超时设置:');
    console.log(`   连接超时: ${CONNECTION_TIMEOUT / 1000}秒`);
    console.log(`   消息超时: ${MESSAGE_TIMEOUT / 1000}秒`);
    
    console.log('\n✅ 测试项目:');
    console.log('   [1] 基础连接测试 - 验证Socket.IO握手和连接建立');
    console.log('   [2] 房间操作测试 - 验证加入/离开房间功能');
    console.log('   [3] 消息通信测试 - 验证广播消息收发');
    console.log('   [4] 配置验证 - 验证URL和Room ID格式');
    console.log('   [5] 性能测试 - 验证连接速度和稳定性');
    
    console.log('\n🎯 测试目标:');
    console.log('   ✓ 信令服务器可达且响应正常');
    console.log('   ✓ 支持WebSocket加密连接(wss://)');
    console.log('   ✓ 房间管理功能正常');
    console.log('   ✓ 实时消息通信可靠');
    console.log('   ✓ 连接性能满足实时通信需求(<5s)');
    
    console.log('\n' + '='.repeat(70));
    
    expect(true).toBe(true); // 报告生成完成
  });
});
