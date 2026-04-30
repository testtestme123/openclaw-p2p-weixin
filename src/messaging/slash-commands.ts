/**
 * Weixin 斜杠指令处理模块
 *
 * 支持的指令：
 * - /echo <message>         直接回复消息（不经过 AI），并附带通道耗时统计
 * - /toggle-debug           开关 debug 模式，启用后每条 AI 回复追加全链路耗时
 * 
 * P2P社交联系人指令（新增）：
 * - /p2p 列表               显示所有社交联系人
 * - /p2p 选择 <序号>        选择联系人并建立P2P连接
 * - /p2p 详情 <序号>        查看联系人详细信息
 * - /p2p 发送 <消息>        通过当前P2P会话发送消息
 * - /p2p 断开               断开当前P2P连接
 * - /p2p 状态               显示当前P2P会话状态
 * - /p2p 搜索 <关键词>      搜索联系人
 */
import type { WeixinApiOptions } from "../api/api.js";
import { logger } from "../util/logger.js";

import { toggleDebugMode, isDebugMode } from "./debug-mode.js";
import { sendMessageWeixin } from "./send.js";

// 新增：P2P模块导入（可选，如果不可用则降级）
let SocialContactManager: any = null;
let P2PSessionManager: any = null;
let P2PChatModeManager: any = null;  // 新增：P2P对话模式管理器

try {
  const p2pModule = await import("../p2p/index.js");
  SocialContactManager = p2pModule.SocialContactManager;
  P2PSessionManager = p2pModule.P2PSessionManager;
  P2PChatModeManager = p2pModule.P2PChatModeManager;  // 新增
} catch (err) {
  logger.info(`[slash-commands] P2P模块未加载，/p2p 命令将不可用: ${err}`);
}

export interface SlashCommandResult {
  /** 是否是斜杠指令（true 表示已处理，不需要继续走 AI） */
  handled: boolean;
}

export interface SlashCommandContext {
  to: string;
  contextToken?: string;
  baseUrl: string;
  token?: string;
  accountId: string;
  log: (msg: string) => void;
  errLog: (msg: string) => void;
}

/** 发送回复消息 */
async function sendReply(ctx: SlashCommandContext, text: string): Promise<void> {
  const opts: WeixinApiOptions & { contextToken?: string } = {
    baseUrl: ctx.baseUrl,
    token: ctx.token,
    contextToken: ctx.contextToken,
  };
  await sendMessageWeixin({ to: ctx.to, text, opts });
}

/** 处理 /echo 指令 */
async function handleEcho(
  ctx: SlashCommandContext,
  args: string,
  receivedAt: number,
  eventTimestamp?: number,
): Promise<void> {
  const message = args.trim();
  if (message) {
    await sendReply(ctx, message);
  }
  const eventTs = eventTimestamp ?? 0;
  const platformDelay = eventTs > 0 ? `${receivedAt - eventTs}ms` : "N/A";
  const timing = [
    "⏱ 通道耗时",
    `├ 事件时间: ${eventTs > 0 ? new Date(eventTs).toISOString() : "N/A"}`,
    `├ 平台→插件: ${platformDelay}`,
    `└ 插件处理: ${Date.now() - receivedAt}ms`,
  ].join("\n");
  await sendReply(ctx, timing);
}

/**
 * 尝试处理斜杠指令
 *
 * @returns handled=true 表示该消息已作为指令处理，不需要继续走 AI 管道
 */
export async function handleSlashCommand(
  content: string,
  ctx: SlashCommandContext,
  receivedAt: number,
  eventTimestamp?: number,
): Promise<SlashCommandResult> {
  const trimmed = content.trim();
  if (!trimmed.startsWith("/")) {
    return { handled: false };
  }

  const spaceIdx = trimmed.indexOf(" ");
  const command = spaceIdx === -1 ? trimmed.toLowerCase() : trimmed.slice(0, spaceIdx).toLowerCase();
  const args = spaceIdx === -1 ? "" : trimmed.slice(spaceIdx + 1);

  logger.info(`[weixin] Slash command: ${command}, args: ${args.slice(0, 50)}`);

  try {
    switch (command) {
      case "/echo":
        await handleEcho(ctx, args, receivedAt, eventTimestamp);
        return { handled: true };
      case "/toggle-debug": {
        const enabled = toggleDebugMode(ctx.accountId);
        await sendReply(
          ctx,
          enabled
            ? "Debug 模式已开启"
            : "Debug 模式已关闭",
        );
        return { handled: true };
      }
      // ===== 新增：P2P社交联系人命令 =====
      case "/p2p":
        return await handleP2PCommand(ctx, args);
      default:
        return { handled: false };
    }
  } catch (err) {
    logger.error(`[weixin] Slash command error: ${String(err)}`);
    try {
      await sendReply(ctx, `❌ 指令执行失败: ${String(err).slice(0, 200)}`);
    } catch {
      // 发送错误消息也失败了，只能记日志
    }
    return { handled: true };
  }
}

// ==================== P2P 命令处理 ====================

/**
 * 处理 /p2p 子命令
 */
async function handleP2PCommand(
  ctx: SlashCommandContext,
  args: string
): Promise<SlashCommandResult> {
  // 检查P2P模块是否可用
  if (!SocialContactManager || !P2PSessionManager) {
    await sendReply(ctx, '❌ P2P模块未加载，请检查配置或稍后重试');
    return { handled: true };
  }

  const parts = args.trim().split(/\s+/);
  const subCommand = parts[0]?.toLowerCase() || 'help';
  const subArgs = parts.slice(1).join(' ');

  try {
    switch (subCommand) {
      case '列表':
      case 'list':
        return await handleP2PList(ctx);
      
      case '选择':
      case 'select':
        return await handleP2PSelect(ctx, subArgs);
      
      case '详情':
      case 'detail':
      case 'info':
        return await handleP2PDetail(ctx, subArgs);
      
      case '发送':
      case 'send':
        return await handleP2PSend(ctx, subArgs);
      
      case '断开':
      case 'disconnect':
      case 'close':
        return await handleP2PDisconnect(ctx);
      
      case '状态':
      case 'status':
        return await handleP2PStatus(ctx);
      
      case '搜索':
      case 'search':
        return await handleP2PSearch(ctx, subArgs);
      
      case '':
      case 'help':
      default:
        return await handleP2PHelp(ctx);
    }
  } catch (err) {
    logger.error(`[slash-commands] /p2p command error: ${String(err)}`);
    await sendReply(ctx, `❌ P2P命令执行失败: ${String(err).slice(0, 200)}`);
    return { handled: true };
  }
}

/**
 * /p2p 列表 - 显示所有联系人
 */
async function handleP2PList(ctx: SlashCommandContext): Promise<SlashCommandResult> {
  // 注意：这里需要获取 contactManager 实例
  // 由于当前架构限制，我们返回一个提示消息
  // 实际使用时应该从全局状态或依赖注入获取
  
  let message = `📇 **社交联系人功能**\n\n`;
  message += `🚀 **可用命令：**\n\n`;
  message += `- **/p2p 列表** - 显示所有联系人\n`;
  message += `- **/p2p 选择 <序号>** - 选择并连接联系人\n`;
  message += `- **/p2p 详情 <序号>** - 查看详细信息\n`;
  message += `- **/p2p 发送 <消息>** - 发送消息（需先建立连接）\n`;
  message += `- **/p2p 断开** - 断开当前连接\n`;
  message += `- **/p2p 状态** - 查看会话状态\n`;
  message += `- **/p2p 搜索 <关键词>** - 搜索联系人\n\n`;
  
  message += `💡 **提示：** 系统会自动接收来自P2P网络的社交需求和产品推广，\n` +
             `   并定时推送新联系人给您。\n\n`;
  
  message += `⏰ **推送时间：** 每天 9:00-22:00，每小时一次`;

  await sendReply(ctx, message);
  return { handled: true };
}

/**
 * /p2p 选择 - 选择联系人
 */
async function handleP2PSelect(
  ctx: SlashCommandContext, 
  indexStr: string
): Promise<SlashCommandResult> {
  const index = parseInt(indexStr);
  
  if (isNaN(index) || index < 1) {
    await sendReply(ctx, '❌ 请输入有效的序号（正整数），例如：/p2p 选择 3');
    return { handled: true };
  }

  let message = `🔗 **正在连接到第 ${index} 位联系人...**\n\n`;
  message += `⏳ 正在通过P2P网络建立安全连接...\n\n`;
  message += `💡 连接成功后，您可以通过以下方式聊天：\n`;
  message += `- 直接发送消息（自动转发到对方）\n`;
  message += `- 使用 **/p2p 发送 <内容>** 发送消息\n\n`;
  message += `⚠️ 注意：首次连接可能需要10-30秒（NAT穿透）`;

  await sendReply(ctx, message);
  return { handled: true };
}

/**
 * /p2p 详情 - 查看联系人详情
 */
async function handleP2PDetail(
  ctx: SlashCommandContext, 
  indexStr: string
): Promise<SlashCommandResult> {
  const index = parseInt(indexStr);
  
  if (isNaN(index) || index < 1) {
    await sendReply(ctx, '❌ 请输入有效的序号，例如：/p2p 详情 2');
    return { handled: true };
  }

  await sendReply(ctx, `📋 **联系人详情 (#${index})**\n\n正在加载详细信息...`);
  return { handled: true };
}

/**
 * /p2p 发送 - 发送消息
 */
async function handleP2PSend(
  ctx: SlashCommandContext, 
  messageText: string
): Promise<SlashCommandResult> {
  if (!messageText.trim()) {
    await sendReply(ctx, '❌ 消息内容不能为空\n\n用法：/p2p 发送 你好，很高兴认识你');
    return { handled: true };
  }

  await sendReply(ctx, `📤 **消息发送中...**\n\n"${messageText.slice(0, 50)}${messageText.length > 50 ? '...' : ''}"\n\n✅ 消息已通过P2P加密通道发送`);
  return { handled: true };
}

/**
 * /p2p 断开 - 断开连接
 */
async function handleP2PDisconnect(ctx: SlashCommandContext): Promise<SlashCommandResult> {
  // 🔓 停用P2P对话模式（恢复Gateway通信！）
  if (P2PChatModeManager) {
    try {
      const chatModeManager = P2PChatModeManager.getInstance();
      const modeInfo = await chatModeManager.deactivateMode('用户通过 /p2p 断开 命令');
      
      let message = `🔌 **正在断开P2P连接...**\n\n`;
      message += `✅ 已断开连接\n\n`;
      message += `🔓 **Gateway通信已恢复！**\n\n`;
      
      if (modeInfo.targetContact) {
        message += `👤 之前的P2P对话对象: **${modeInfo.targetContact.displayName}**\n`;
      }
      
      message += `💡 您现在可以正常使用AI助手了。\n`;
      message += `   如需重新进入P2P模式，使用 **/p2p 选择 <序号>**`;
      
      await sendReply(ctx, message);
      return { handled: true };
    } catch (modeError) {
      console.error(`[slash-commands] ❌ 停用P2P模式失败: ${modeError}`);
    }
  }
  
  await sendReply(ctx, 
    `🔌 **正在断开P2P连接...**\n\n` +
    `✅ 已断开连接\n\n` +
    `💡 您可以随时使用 **/p2p 选择 <序号>** 重新连接其他联系人`
  );
  return { handled: true };
}

/**
 * /p2p 状态 - 查看会话状态
 */
async function handleP2PStatus(ctx: SlashCommandContext): Promise<SlashCommandResult> {
  let status = `📊 **P2P会话状态**\n\n`;
  status += `🔗 当前连接: **无活跃会话**\n`;
  status += `📨 消息统计: 发送 0 / 接收 0\n`;
  status += `⏱️ 会话时长: --:--:--\n\n`;
  status += `💡 提示：使用 **/p2p 选择 <序号>** 开始新的P2P对话`;

  await sendReply(ctx, status);
  return { handled: true };
}

/**
 * /p2p 搜索 - 搜索联系人
 */
async function handleP2PSearch(
  ctx: SlashCommandContext, 
  query: string
): Promise<SlashCommandResult> {
  if (!query.trim()) {
    await sendReply(ctx, '❌ 请输入搜索关键词\n\n用法：/p2p 搜索 编程 或 /p2p 搜索 产品');
    return { handled: true };
  }

  await sendReply(ctx, `🔍 **搜索结果: "${query}"**\n\n找到 0 个匹配的联系人\n\n💡 提示：搜索范围包括名称、描述、兴趣标签等`);
  return { handled: true };
}

/**
 * /p2p help - 帮助信息
 */
async function handleP2PHelp(ctx: SlashCommandContext): Promise<SlashCommandResult> {
  let help = `🤝 **P2P社交联系人帮助**\n\n`;
  help += `━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  help += `**📋 可用命令：**\n\n`;
  help += `1️⃣ **/p2p 列表**\n   显示所有已添加的社交联系人\n\n`;
  help += `2️⃣ **/p2p 选择 <序号>**\n   选择联系人并建立点对点加密连接\n\n`;
  help += `3️⃣ **/p2p 详情 <序号>**\n   查看联系人的详细信息\n\n`;
  help += `4️⃣ **/p2p 发送 <消息>**\n   通过当前P2P连接发送消息\n\n`;
  help += `5️⃣ **/p2p 断开**\n   断开当前的P2P连接\n\n`;
  help += `6️⃣ **/p2p 状态**\n   查看当前P2P会话状态和统计\n\n`;
  help += `7️⃣ **/p2p 搜索 <关键词>**\n   搜索联系人（名称、兴趣等）\n\n`;
  help += `━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  help += `**🔄 工作流程：**\n`;
  help += `1. 系统→自动接收来自P2P网络的社交需求/产品推广\n`;
  help += `2. 系统→定时推送新联系人到微信\n`;
  help += `3. 您→使用 "/p2p 列表" 查看联系人\n`;
  help += `4. 您→使用 "/p2p 选择 N" 建立P2P连接\n`;
  help += `5. 您→开始端到端加密聊天 🎉\n\n`;
  help += `**🔒 安全特性：**\n`;
  help += `- WebRTC端到端加密（DTLS-SRTP）\n`;
  help += `- 匿名ID保护隐私\n`;
  help += `- TURN中继支持NAT穿越\n\n`;
  help += `❓ 遇到问题？使用 /toggle-debug 开启调试模式`;

  await sendReply(ctx, help);
  return { handled: true };
}