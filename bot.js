const { MTProtoManager } = require('./lifecycleManager/MTProto');
require("dotenv").config(); // 环境变量加载

// 创建MTProto管理器实例
const mtprotoManager = new MTProtoManager(
    process.env.API_ID,
    process.env.API_HASH,
    './gramjs-session.txt'
);

// 创建GramJS客户端
const client = mtprotoManager.createClient();

/**
 * 全局的 GramJS 机器人实例
 * 简化架构：
 * - global.bot = client (GramJS客户端)
 * - global.mtproto = mtprotoManager (MTProto管理器)
 */
global.bot = client; // GramJS客户端实例
global.mtproto = mtprotoManager; // MTProto管理器实例

// --------------------------  工具模块  --------------------------
// 从 utils/botEvents 导入重启事件
const {
  botEvents, // 事件发射器
} = require("./utils");

// -------------------------- 生命周期管理器 --------------------------
const {
  restartBot,   // 重启机器人 
  stopAllBots,  // 停止所有机器人
  startBot,     // 启动机器人
  startServer   // 启动服务器
} = require("./lifecycleManager");
// -------------------------- 生命周期管理器 --------------------------

botEvents.on("restartBot", () => restartBot(client)); // 监听重启事件
process.once("SIGINT", () => stopAllBots(client, "SIGINT"));
process.once("SIGTERM", () => stopAllBots(client, "SIGTERM"));

// ########################  启动程序  ########################
// 文件末尾的启动调用
if (require.main === module) {
  startBot(client); // 确保只有在直接运行时才启动GramJS机器人
  startServer(3000); // 确保只有在直接运行时才启动服务器
}
