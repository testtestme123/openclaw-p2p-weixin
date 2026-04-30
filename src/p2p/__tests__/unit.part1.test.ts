/**
 * P2P 通信模块 - 单元测试套件（Part 1）
 * ====================================
 * 
 * 测试范围：
 * 1. types.ts - 类型定义验证和默认配置检查
 * 2. turn-credential-manager.ts - TURN凭证管理器核心功能
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  DEFAULT_P2P_CONFIG,
  DEFAULT_BROADCAST_CONFIG,
  DEFAULT_RECEIVER_CONFIG,
  DEFAULT_PRODUCT_PROMOTION_RECEIVER_CONFIG,
  DEFAULT_TURN_CONFIG,
} from '../types.js';
import {
  createTURNCredentials,
  TURNCredentialManager,
} from '../turn-credential-manager.js';

// ============================================================
// 测试组 1: types.ts 类型定义和默认配置
// ============================================================
describe('P2P Types & Default Configurations', () => {

  describe('DEFAULT_P2P_CONFIG', () => {
    it('应该包含正确的信令服务器URL', () => {
      expect(DEFAULT_P2P_CONFIG.signalingServerUrl).toBe(
        'wss://jiademin2688.top/socket.io/'
      );
    });

    it('应该启用自动重连', () => {
      expect(DEFAULT_P2P_CONFIG.autoReconnect).toBe(true);
    });

    it('应该设置无限重连次数(-1)', () => {
      expect(DEFAULT_P2P_CONFIG.maxReconnectAttempts).toBe(-1);
    });

    it('应该有合理的重连延迟设置', () => {
      expect(DEFAULT_P2P_CONFIG.reconnectDelay).toBe(2.0);
      expect(DEFAULT_P2P_CONFIG.maxReconnectDelay).toBe(60.0);
    });

    it('应该设置25秒心跳间隔', () => {
      expect(DEFAULT_P2P_CONFIG.heartbeatInterval).toBe(25);
    });
  });

  describe('DEFAULT_BROADCAST_CONFIG', () => {
    it('应该默认30分钟广播间隔', () => {
      expect(DEFAULT_BROADCAST_CONFIG.broadcastInterval).toBe(30 * 60 * 1000);
    });
  });

  describe('DEFAULT_RECEIVER_CONFIG', () => {
    it('应该默认30分钟检查间隔', () => {
      expect(DEFAULT_RECEIVER_CONFIG.checkInterval).toBe(30 * 60 * 1000);
    });

    it('应该设置合理的缓存大小限制', () => {
      expect(DEFAULT_RECEIVER_CONFIG.maxCacheSize).toBe(1000);
    });

    it('应该设置1小时缓存TTL', () => {
      expect(DEFAULT_RECEIVER_CONFIG.cacheTTL).toBe(3600 * 1000);
    });
  });

  describe('DEFAULT_PRODUCT_PROMOTION_RECEIVER_CONFIG', () => {
    it('应该设置30分钟检查间隔', () => {
      expect(DEFAULT_PRODUCT_PROMOTION_RECEIVER_CONFIG.checkInterval).toBe(30 * 60 * 1000);
    });

    it('产品推广缓存上限应为500', () => {
      expect(DEFAULT_PRODUCT_PROMOTION_RECEIVER_CONFIG.maxCacheSize).toBe(500);
    });

    it('产品推广TTL应为7天', () => {
      expect(DEFAULT_PRODUCT_PROMOTION_RECEIVER_CONFIG.cacheTTL).toBe(3600 * 1000 * 24 * 7);
    });
  });

  describe('DEFAULT_TURN_CONFIG', () => {
    it('应该包含正确的API URL', () => {
      expect(DEFAULT_TURN_CONFIG.apiUrl).toContain('get-turn-credentials');
    });

    it('应包含Google STUN服务器', () => {
      const stunServers = DEFAULT_TURN_CONFIG.stunServers;
      expect(stunServers).toContain('stun:stun.l.google.com:19302');
      expect(stunServers).toContain('stun:stun1.l.google.com:19302');
    });

    it('应包含自定义STUN服务器', () => {
      expect(DEFAULT_TURN_CONFIG.stunServers).toContain(
        'stun:turn.jiademin2688.top:3478'
      );
    });

    it('应包含UDP和TLS TURN服务器', () => {
      const turnUrls = DEFAULT_TURN_CONFIG.turnUrls;
      expect(turnUrls.some(url => url.includes('transport=udp'))).toBe(true);
      expect(turnUrls.some(url => url.includes('transport=tcp'))).toBe(true);
    });

    it('应设置5分钟内部缓存TTL', () => {
      expect(DEFAULT_TURN_CONFIG.cacheTtl).toBe(300);
    });

    it('应设置10秒最小请求间隔', () => {
      expect(DEFAULT_TURN_CONFIG.minFetchInterval).toBe(10);
    });

    it('应提前60秒刷新凭证', () => {
      expect(DEFAULT_TURN_CONFIG.refreshBeforeExpiry).toBe(60);
    });
  });
});

// ============================================================
// 测试组 2: TURNCredentialManager 核心功能
// ============================================================
describe('TURNCredentialManager', () => {
  let manager: TURNCredentialManager;

  beforeEach(() => {
    manager = new TURNCredentialManager();
  });

  afterEach(() => {
    manager.close();
  });

  describe('构造函数和初始化', () => {
    it('应该成功创建实例', () => {
      expect(manager).toBeDefined();
      expect(manager).toBeInstanceOf(TURNCredentialManager);
    });

    it('初始状态应为无凭证模式', () => {
      const status = manager.getStatus();
      expect(status.mode).toBe('none');
      expect(status.hasCredentials).toBe(false);
    });

    it('应接受自定义配置', () => {
      const customManager = new TURNCredentialManager({
        apiUrl: 'https://custom-api.example.com/turn',
        cacheTtl: 600,
      });
      
      const config = customManager.getConfig();
      expect(config.apiUrl).toBe('https://custom-api.example.com/turn');
      expect(config.cacheTtl).toBe(600);
      
      customManager.close();
    });
  });

  describe('createTURNCredentials 工厂函数', () => {
    it('应该创建有效的凭证对象', () => {
      const creds = createTURNCredentials('test-user', 'test-password');
      
      expect(creds.username).toBe('test-user');
      expect(creds.password).toBe('test-password');
      expect(creds.ttl).toBe(3600); // 默认值
    });

    it('应该支持自定义TTL', () => {
      const creds = createTURNCredentials('user', 'pass', { ttl: 7200 });
      expect(creds.ttl).toBe(7200);
    });

    it('未过期凭证的 isExpired() 应返回 false', () => {
      // 创建未来1小时过期的凭证
      const futureExpiry = Math.floor(Date.now() / 1000) + 3600;
      const creds = createTURNCredentials('user', 'pass', {
        expiry: futureExpiry,
      });
      
      expect(creds.isExpired()).toBe(false);
    });

    it('已过期凭证的 isExpired() 应返回 true', () => {
      // 创建已过期的凭证
      const pastExpiry = Math.floor(Date.now() / 1000) - 3600;
      const creds = createTURNCredentials('user', 'pass', {
        expiry: pastExpiry,
      });
      
      expect(creds.isExpired()).toBe(true);
    });

    it('即将过期（<60秒）的凭证应视为已过期', () => {
      // 创建50秒后过期的凭证（在60秒阈值内）
      const soonToExpire = Math.floor(Date.now() / 1000) + 50;
      const creds = createTURNCredentials('user', 'pass', {
        expiry: soonToExpire,
      });
      
      expect(creds.isExpired()).toBe(true);
    });

    it('remainingSeconds() 应正确计算剩余时间', () => {
      const futureExpiry = Math.floor(Date.now() / 1000) + 1800; // 30分钟后
      const creds = createTURNCredentials('user', 'pass', {
        expiry: futureExpiry,
      });
      
      const remaining = creds.remainingSeconds();
      expect(remaining).toBeGreaterThan(1700); // 约28-30分钟
      expect(remaining).toBeLessThanOrEqual(1800);
    });

    it('expiry为0时 isExpired() 应返回 true', () => {
      const creds = createTURNCredentials('user', 'pass', { expiry: 0 });
      expect(creds.isExpired()).toBe(true);
    });

    it('expiry为0时 remainingSeconds() 应返回 0', () => {
      const creds = createTURNCredentials('user', 'pass', { expiry: 0 });
      expect(creds.remainingSeconds()).toBe(0);
    });
  });

  describe('fetchCredentials() - API调用', () => {
    beforeEach(() => {
      // Mock fetch 全局函数
      global.fetch = vi.fn();
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('应该成功从API获取凭证', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({
          data: {
            username: '1714387200:test-user',
            password: 'mocked-hmac-password',
            ttl: 3600,
            expiry: 1714390800,
          },
        }),
      };

      vi.mocked(global.fetch).mockResolvedValue(mockResponse as Response);

      const creds = await manager.fetchCredentials();

      expect(creds).not.toBeNull();
      expect(creds!.username).toBe('1714387200:test-user');
      expect(creds!.password).toBe('mocked-hmac-password');

      const status = manager.getStatus();
      expect(status.mode).toBe('api');
      expect(status.hasCredentials).toBe(true);
      expect(status.fetchCount).toBe(1);
    });

    it('应该支持直接响应格式（无data包装）', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({
          username: 'direct-format-user',
          password: 'direct-pass',
          ttl: 1800,
        }),
      };

      vi.mocked(global.fetch).mockResolvedValue(mockResponse as Response);

      const creds = await manager.fetchCredentials();

      expect(creds).not.toBeNull();
      expect(creds!.username).toBe('direct-format-user');
    });

    it('API失败时应回退到本地凭证', async () => {
      const mockResponse = {
        ok: false,
        status: 500,
        text: async () => ('Internal Server Error'),
      };

      vi.mocked(global.fetch).mockResolvedValue(mockResponse as Response);

      const creds = await manager.fetchCredentials();

      expect(creds).not.toBeNull(); // 回退凭证不应为null
      
      const status = manager.getStatus();
      expect(status.mode).toBe('fallback');
    });

    it('网络错误时应回退到本地凭证', async () => {
      vi.mocked(global.fetch).mockRejectedValue(new Error('Network error'));

      const creds = await manager.fetchCredentials();

      expect(creds).not.toBeNull();
      
      const status = manager.getStatus();
      expect(status.mode).toBe('fallback');
    });

    it('超时错误时应回退到本地凭证', async () => {
      const abortError = new DOMException('The operation was aborted', 'AbortError');
      vi.mocked(global.fetch).mockRejectedValue(abortError);

      const creds = await manager.fetchCredentials();

      expect(creds).not.toBeNull();
      expect(manager.getStatus().mode).toBe('fallback');
    });

    it('响应格式错误时应回退', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({
          data: {
            // 缺少 username 和 password
            invalidField: 'value',
          },
        }),
      };

      vi.mocked(global.fetch).mockResolvedValue(mockResponse as Response);

      const creds = await manager.fetchCredentials();

      expect(creds).not.toBeNull();
      expect(manager.getStatus().mode).toBe('fallback');
    });

    it('应使用缓存的凭证（如果未过期）', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({
          data: {
            username: 'cached-user',
            password: 'cached-pass',
            ttl: 3600,
          },
        }),
      };

      vi.mocked(global.fetch).mockResolvedValue(mockResponse as Response);

      // 第一次获取
      await manager.fetchCredentials();
      expect(vi.mocked(global.fetch).mock.calls.length).toBe(1);

      // 第二次获取（应使用缓存）
      await manager.fetchCredentials();
      expect(vi.mocked(global.fetch).mock.calls.length).toBe(1); // 不应再次调用
    });

    it('强制刷新应忽略缓存', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({
          data: {
            username: 'refreshed-user',
            password: 'refreshed-pass',
            ttl: 3600,
          },
        }),
      };

      vi.mocked(global.fetch).mockResolvedValue(mockResponse as Response);

      // 第一次获取
      await manager.fetchCredentials();
      
      // 强制刷新
      await manager.fetchCredentials(true);
      
      expect(vi.mocked(global.fetch).mock.calls.length).toBe(2); // 应再次调用API
    });

    it('应防止频繁请求（频率限制）', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({
          data: {
            username: 'rate-limit-test',
            password: 'pass',
            ttl: 3600,
          },
        }),
      };

      vi.mocked(global.fetch).mockResolvedValue(mockResponse as Response);

      // 第一次获取
      await manager.fetchCredentials();
      
      // 立即第二次获取（应在最小间隔内）
      await manager.fetchCredentials();
      
      expect(vi.mocked(global.fetch).mock.calls.length).toBe(1); // 应使用缓存
    });
  });

  describe('fallbackToStaticCredentials()', () => {
    it('应生成有效的HMAC-SHA1签名凭证', async () => {
      const creds = manager.fallbackToStaticCredentials();

      expect(creds).not.toBeNull();
      expect(creds!.username).toContain(':local_fallback');
      expect(creds!.password).toBeTruthy(); // Base64编码的非空字符串
      expect(creds!.ttl).toBe(3600);
    });

    it('生成的用户名应包含时间戳', async () => {
      const creds = manager.fallbackToStaticCredentials();

      // 验证用户名格式：timestamp:local_fallback
      expect(creds!.username).toMatch(/^\d+:local_fallback$/);
      
      // 提取并验证时间戳是有效的数字
      const timestampStr = creds!.username.split(':')[0];
      const timestamp = parseInt(timestampStr, 10);
      
      expect(timestamp).toBeGreaterThan(0); // 时间戳应为正数
      expect(timestamp.toString()).toBe(timestampStr); // 应为有效整数
    });

    it('不同时间生成的密码应不同', async () => {
      // 添加小延迟确保时间戳不同
      const creds1 = manager.fallbackToStaticCredentials();
      await new Promise(resolve => setTimeout(resolve, 1100)); // 等待>1秒
      const creds2 = manager.fallbackToStaticCredentials();

      expect(creds1!.password).not.toBe(creds2!.password);
      expect(creds1!.username).not.toBe(creds2!.username);
    });

    it('回退后状态应为fallback模式', async () => {
      manager.fallbackToStaticCredentials();
      
      const status = manager.getStatus();
      expect(status.mode).toBe('fallback');
      expect(status.hasCredentials).toBe(true);
    });
  });

  describe('buildIceServers()', () => {
    beforeEach(() => {
      global.fetch = vi.fn();
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('应返回包含STUN服务器的配置列表', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({
          data: {
            username: 'ice-test-user',
            password: 'ice-test-pass',
            ttl: 3600,
          },
        }),
      };

      vi.mocked(global.fetch).mockResolvedValue(mockResponse as Response);

      const iceServers = await manager.buildIceServers();

      expect(iceServers.length).toBeGreaterThan(0);
      
      // 检查是否包含STUN服务器
      const stunServers = iceServers.filter(s => 
        typeof s.urls === 'string' && s.urls.startsWith('stun:')
      );
      expect(stunServers.length).toBeGreaterThan(0);
    });

    it('应添加带动态凭证的TURN服务器', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({
          data: {
            username: 'turn-test-user',
            password: 'turn-test-pass',
            ttl: 3600,
          },
        }),
      };

      vi.mocked(global.fetch).mockResolvedValue(mockResponse as Response);

      const iceServers = await manager.buildIceServers();

      // 检查TURN服务器是否有凭证
      const turnServers = iceServers.filter(s => s.username && s.credential);
      expect(turnServers.length).toBeGreaterThan(0);
      
      turnServers.forEach(server => {
        expect(server.username).toBe('turn-test-user');
        expect(server.credential).toBe('turn-test-pass');
        expect(server.credentialType).toBe('password');
      });
    });

    it('无可用凭证时仅返回STUN服务器', async () => {
      // 让API和回退都失败
      vi.mocked(global.fetch).mockImplementation(() => {
        throw new Error('Both API and fallback failed');
      });

      // 覆盖 fallbackToStaticCredentials 使其返回 null
      const originalFallback = manager.fallbackToStaticCredentials.bind(manager);
      vi.spyOn(manager, 'fallbackToStaticCredentials').mockReturnValue(null);

      const iceServers = await manager.buildIceServers();

      // 应只有STUN服务器，没有TURN
      const turnServers = iceServers.filter(s => s.username);
      expect(turnServers.length).toBe(0);
    });
  });

  describe('getStatus()', () => {
    it('初始状态应正确反映无凭证情况', () => {
      const status = manager.getStatus();

      expect(status).toHaveProperty('hasCredentials', false);
      expect(status).toHaveProperty('isExpired', true);
      expect(status).toHaveProperty('remainingSeconds', 0);
      expect(status).toHaveProperty('fetchCount', 0);
      expect(status).toHaveProperty('lastFetchTime', 'N/A');
      expect(status).toHaveProperty('apiUrl');
      expect(status).toHaveProperty('cacheTtl');
      expect(status).toHaveProperty('mode', 'none');
    });

    it('获取凭证后应更新状态', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          data: {
            username: 'status-test',
            password: 'pass',
            ttl: 3600,
            expiry: Math.floor(Date.now() / 1000) + 3600, // 1小时后过期
          },
        }),
      });

      await manager.fetchCredentials();
      const status = manager.getStatus();

      expect(status.hasCredentials).toBe(true);
      expect(status.isExpired).toBe(false); // expiry 在未来
      expect(status.remainingSeconds).toBeGreaterThan(0);
      expect(status.fetchCount).toBe(1);
      expect(status.lastFetchTime).not.toBe('N/A');
      expect(status.mode).toBe('api');
    });
  });

  describe('clearCache()', () => {
    it('应清除缓存的凭证', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          data: { username: 'clear-test', password: 'pass', ttl: 3600 },
        }),
      });

      // 先获取凭证
      await manager.fetchCredentials();
      expect(manager.getStatus().hasCredentials).toBe(true);

      // 清除缓存
      manager.clearCache();
      
      expect(manager.getStatus().hasCredentials).toBe(false);
      expect(manager.getStatus().mode).toBe('none');
    });
  });

  describe('close()', () => {
    it('应清除资源并重置状态', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          data: { username: 'close-test', password: 'pass', ttl: 3600 },
        }),
      });

      await manager.fetchCredentials();
      manager.close();

      const status = manager.getStatus();
      expect(status.hasCredentials).toBe(false);
      expect(status.mode).toBe('none');
    });
  });

  describe('hasValidCredentials()', () => {
    it('无凭证时应返回false', () => {
      expect(manager.hasValidCredentials()).toBe(false);
    });

    it('有效凭证时应返回true', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          data: { 
            username: 'valid-test', 
            password: 'pass', 
            ttl: 3600,
            expiry: Math.floor(Date.now() / 1000) + 3600, // 1小时后过期
          },
        }),
      });

      await manager.fetchCredentials();
      expect(manager.hasValidCredentials()).toBe(true);
    });

    it('过期凭证时应返回false', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          data: { 
            username: 'expired-test', 
            password: 'pass', 
            ttl: 3600,
            expiry: Math.floor(Date.now() / 1000) - 3600, // 已过期
          },
        }),
      });

      await manager.fetchCredentials();
      expect(manager.hasValidCredentials()).toBe(false);
    });
  });
});
