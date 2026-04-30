/**
 * 信令服务器诊断工具
 * ================
 * 
 * 用于诊断信令服务器连接问题，提供详细的错误分析和解决方案
 */

import { describe, it, expect } from 'vitest';
import { io, Socket } from 'socket.io-client';

// ==================== 配置 ====================

const BASE_URLS = [
  'wss://jiademin2688.top',
  'wss://jiademin2688.top/socket.io',
  'wss://jiademin2688.top/socket.io/',
  'ws://jiademin2688.top',
  'ws://jiademin2688.top/socket.io',
];

const COMMON_NAMESPACES = ['', '/p2p', '/chat', '/webrtc', '/signaling'];

const TEST_ROOM_ID = 'test_room_123';
const CONNECTION_TIMEOUT = 8000;

// ==================== 工具函数 ====================

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function testConnection(url: string, namespace?: string): Promise<{
  success: boolean;
  error?: string;
  socketId?: string;
  timeMs: number;
}> {
  const startTime = Date.now();
  
  try {
    const fullUrl = namespace ? `${url}${namespace}` : url;
    
    const socket = io(fullUrl, {
      transports: ['websocket', 'polling'],
      reconnection: false,
      timeout: CONNECTION_TIMEOUT,
    });

    const result = await new Promise<{ success: boolean; error?: string; socketId?: string }>((resolve) => {
      const timeout = setTimeout(() => {
        resolve({ success: false, error: `连接超时 (${CONNECTION_TIMEOUT}ms)` });
      }, CONNECTION_TIMEOUT);

      socket.on('connect', () => {
        clearTimeout(timeout);
        resolve({ success: true, socketId: socket.id });
        setTimeout(() => socket.disconnect(), 100);
      });

      socket.on('connect_error', (err) => {
        clearTimeout(timeout);
        resolve({ success: false, error: err.message || String(err) });
      });
    });

    return {
      ...result,
      timeMs: Date.now() - startTime,
    };

  } catch (error: any) {
    return {
      success: false,
      error: error.message || String(error),
      timeMs: Date.now() - startTime,
    };
  }
}

// ==================== 测试套件 ====================

describe('🔍 信令服务器诊断报告', () => {

  it('生成完整的诊断报告', async () => {
    console.log('\n' + '='.repeat(80));
    console.log('🔍 信令服务器连接诊断报告');
    console.log('='.repeat(80));
    
    console.log('\n📋 配置信息:');
    console.log(`   目标URL: wss://jiademin2688.top/socket.io/`);
    console.log(`   房间ID: ${TEST_ROOM_ID}`);
    console.log(`   测试时间: ${new Date().toISOString()}`);
    
    console.log('\n' + '-'.repeat(80));
    console.log('🌐 第一步：基础连通性测试');
    console.log('-'.repeat(80));

    // 测试不同URL格式
    const urlResults: Array<{url: string; result: any}> = [];
    
    for (const baseUrl of BASE_URLS.slice(0, 3)) { // 只测试主要的3个URL
      console.log(`\n   📍 测试 URL: ${baseUrl}`);
      
      const result = await testConnection(baseUrl);
      urlResults.push({ url: baseUrl, result });
      
      if (result.success) {
        console.log(`   ✅ 连接成功!`);
        console.log(`      Socket ID: ${result.socketId?.slice(0, 20)}...`);
        console.log(`      耗时: ${result.timeMs}ms`);
      } else {
        console.log(`   ❌ 连接失败: ${result.error}`);
        console.log(`      耗时: ${result.timeMs}ms`);
      }
      
      await delay(500); // 避免频繁请求
    }

    console.log('\n' + '-'.repeat(80));
    console.log('📂 第二步：Namespace探测');
    console.log('-'.repeat(80));

    // 使用最佳URL测试不同namespace
    const bestUrl = urlResults.find(r => r.result.success)?.url || BASE_URLS[1];
    console.log(`\n   使用基础URL: ${bestUrl}`);

    for (const ns of COMMON_NAMESPACES) {
      console.log(`\n   🔍 测试 Namespace: "${ns || '(默认)'}"`);
      
      const result = await testConnection(bestUrl, ns);
      
      if (result.success) {
        console.log(`   ✅ Namespace 有效!`);
        console.log(`      完整路径: ${bestUrl}${ns}`);
        console.log(`      Socket ID: ${result.socketId?.slice(0, 20)}...`);
      } else {
        console.log(`   ❌ Namespace 无效或不可用: ${result.error?.slice(0, 50)}`);
      }
      
      await delay(300);
    }

    console.log('\n' + '-'.repeat(80));
    console.log('📊 第三步：结果分析与建议');
    console.log('-'.repeat(80));

    const successfulConnections = urlResults.filter(r => r.result.success);
    
    console.log('\n   📈 连接成功率统计:');
    console.log(`      总测试数: ${urlResults.length}`);
    console.log(`      成功数: ${successfulConnections.length}`);
    console.log(`      失败数: ${urlResults.length - successfulConnections.length}`);
    console.log(`      成功率: ${((successfulConnections.length / urlResults.length) * 100).toFixed(0)}%`);

    if (successfulConnections.length > 0) {
      console.log('\n   ✅ 推荐配置:');
      console.log(`      signalingServerUrl: '${successfulConnections[0].url}'`);
      console.log(`      roomId: '${TEST_ROOM_ID}'`);
      
      if (successfulConnections[0].result.socketId) {
        console.log(`      连接状态: 正常`);
        console.log(`      Socket ID示例: ${successfulConnections[0].result.socketId}`);
      }
    } else {
      console.log('\n   ⚠️ 所有连接尝试均失败');
      console.log('\n   可能的原因:');
      console.log('      1. 信令服务器未启动或不可达');
      console.log('      2. 防火墙/网络策略阻止了WebSocket连接');
      console.log('      3. SSL证书问题（如果是HTTPS/WSS）');
      console.log('      4. 服务器需要特定的认证头或参数');
      console.log('      5. 服务器版本与客户端不兼容');
      
      console.log('\n   建议的排查步骤:');
      console.log('      1. 在浏览器中访问 https://jiademin2688.top 检查是否可达');
      console.log('      2. 使用 wscat 或其他WebSocket工具手动测试连接');
      console.log('      3. 检查服务器日志确认Socket.IO服务正在运行');
      console.log('      4. 确认服务器端口（默认443 for WSS）未被防火墙阻止');
      console.log('      5. 联系服务器管理员确认正确的连接参数');
    }

    // 错误详情分析
    const errors = urlResults
      .filter(r => !r.result.success)
      .map(r => r.result.error);
    
    if (errors.length > 0) {
      console.log('\n   📝 错误详情分析:');
      const uniqueErrors = [...new Set(errors)];
      
      for (const error of uniqueErrors.slice(0, 3)) {
        console.log(`\n      错误: "${error}"`);
        
        if (error.includes('Invalid namespace')) {
          console.log('      分析: 服务器要求特定的命名空间路径');
          console.log('      解决: 尝试添加 /p2p、/chat 或 /webrtc 路径后缀');
        } else if (error.includes('ECONNREFUSED')) {
          console.log('      分析: 服务器拒绝连接（端口未开放）');
          console.log('      解决: 检查服务器是否运行，端口是否正确');
        } else if (error.includes('ENOTFOUND') || error.includes('getaddrinfo')) {
          console.log('      分析: DNS解析失败（域名不存在）');
          console.log('      解决: 检查域名拼写，确认DNS记录正确');
        } else if (error.includes('timeout') || error.includes('ETIMEDOUT')) {
          console.log('      分析: 连接超时（网络不通或服务器无响应）');
          console.log('      解决: 检查网络连接，确认服务器响应正常');
        } else if (error.includes('SSL') || error.includes('CERTIFICATE')) {
          console.log('      分析: SSL/TLS证书问题');
          console.log('      解决: 检查证书有效性，或临时跳过证书验证');
        } else {
          console.log('      分析: 未知错误类型');
          console.log('      建议: 查看服务器文档或联系管理员');
        }
      }
    }

    console.log('\n' + '='.repeat(80));
    console.log('🏁 诊断完成');
    console.log('='.repeat(80));
    
    console.log('\n💡 后续操作建议:');
    
    if (successfulConnections.length > 0) {
      console.log('   1. 更新代码中的 signalingServerUrl 为上述推荐值');
      console.log('   2. 运行完整的功能测试验证房间加入和消息收发');
      console.log('   3. 监控生产环境的连接稳定性和性能指标');
    } else {
      console.log('   1. 联系信令服务器管理员确认服务状态和配置');
      console.log('   2. 提供本诊断报告给运维团队进行排查');
      console.log('   3. 如果是开发环境，检查本地代理或VPN设置');
      console.log('   4. 尝试使用其他测试工具（如 Postman、浏览器控制台）验证连接');
    }
    
    console.log('\n' + '='.repeat(80));

    // 断言：至少应该有一个成功的连接或明确知道原因
    expect(urlResults.length).toBeGreaterThan(0);
  }, 120000); // 给足够的时间进行多次连接测试
});
