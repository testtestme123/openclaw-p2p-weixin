/**
 * Vitest 测试框架配置
 * ====================
 * 
 * 用于 P2P 通信模块的单元测试、集成测试和边界条件测试
 */

import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: [
      'src/**/*.test.ts',
      'tests/**/*.test.ts',
    ],
    
    // 覆盖率配置
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      
      // 覆盖率阈值（目标：90%+）
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
      
      // 排除文件
      exclude: [
        'node_modules/',
        'src/**/*.d.ts',
        'src/**/index.ts',
        '**/*.test.ts',
        '**/*.spec.ts',
      ],
    },
    
    // 超时设置
    testTimeout: 10000,       // 单个测试用例超时：10秒
    hookTimeout: 10000,       // Hook超时：10秒
    
    // 并行执行
    pool: 'threads',
    poolOptions: {
      threads: {
        singleThread: false,
        minThreads: 1,
        maxThreads: 4,
      },
    },
    
    // 输出格式
    verbose: true,
    isolate: true,
  },
  
  // 解析别名（如果需要）
  resolve: {
    alias: {
      '@': '/src',
    },
  },
});
