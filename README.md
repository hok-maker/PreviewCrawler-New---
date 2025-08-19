# GramJS Telegram 机器人

基于 [GramJS](https://gram.js.org/) 库开发的 MTProto 协议 Telegram 机器人，突破了 Bot API 的 48 小时消息删除限制。

## ✨ 主要特性

- 🚀 **突破48小时限制**：可以删除任意时间的消息
- ⚡ **高性能**：直连 Telegram 服务器，无 HTTP 中转
- 🔧 **模块化架构**：采用清晰的模块化设计，便于维护和扩展
- 📱 **用户机器人**：支持以用户身份运行，权限更高
- 🛡️ **完整功能**：支持文件上传（2GB）、群组管理等全部功能

## 📋 环境要求

- Node.js >= 16.0.0
- 有效的 Telegram 账号
- API ID 和 API Hash（从 [my.telegram.org](https://my.telegram.org/apps) 获取）

## 🚀 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制环境变量模板：
```bash
cp env.template .env
```

编辑 `.env` 文件，填入您的配置：
```env
API_ID=your_api_id_here
API_HASH=your_api_hash_here
```

### 3. 获取 API 凭据

1. 访问 [my.telegram.org/apps](https://my.telegram.org/apps)
2. 使用您的 Telegram 账号登录
3. 创建新应用，获取 `API ID` 和 `API Hash`
4. 将凭据填入 `.env` 文件

### 4. 启动机器人

```bash
npm start
```

首次运行时会要求：
1. 输入手机号
2. 输入收到的验证码
3. 如果开启了两步验证，输入密码

登录信息会保存在会话文件中，后续启动会自动登录。

## 📁 项目结构

```
GramJS机器人/
├── bot.js                    # 主入口文件
├── lifecycleManager/         # 生命周期管理
│   ├── startBot.js          # 启动逻辑
│   ├── stopBot.js           # 停止逻辑
│   └── restartBot.js        # 重启逻辑
├── modules/                  # 业务模块
├── service/                  # 服务模块
│   ├── middleware/          # 中间件（限流、性能监控）
│   └── monitoring/          # 监控模块
├── utils/                    # 工具模块
│   ├── messageUtils/        # 消息处理工具（删除、发送）
│   ├── logUtils/           # 日志记录工具
│   ├── timeUtils/          # 时间格式化工具
│   ├── loggly/             # 外部日志服务
│   ├── botEvents/          # 机器人事件工具
│   └── errorUtils/         # 错误处理
├── db/                      # 数据库模块
└── tests/                   # 测试模块
```

## 🔧 核心功能示例

### 删除任意时间的消息

```javascript
const { deleteMessage } = require('./utils/messageUtils/ctxHandlers');

// 删除指定消息（突破48小时限制）
await deleteMessage(chatId, messageId);

// 批量删除消息
const messageIds = [123, 124, 125];
await deleteMessage(chatId, messageIds);
```

### 发送消息

```javascript
const { sendMessage } = require('./utils/messageUtils/ctxHandlers');

// 发送文本消息
await sendMessage(chatId, "Hello from GramJS!", {
    parse_mode: 'markdown'
});
```

### 事件监听

```javascript
// 监听新消息
global.bot.addEventHandler(async (update) => {
    if (update.message) {
        console.log('收到新消息:', update.message.message);
        
        // 回复消息
        await sendMessage(update.message.peerId, '已收到您的消息');
    }
});
```

## ⚙️ 配置选项

### 代理配置

如果需要通过代理连接：

```javascript
// 在 bot.js 中添加代理配置
const client = new TelegramClient(session, apiId, apiHash, {
    connectionRetries: 5,
    proxy: {
        ip: '127.0.0.1',
        port: 8080,
        // type: 'socks' // 可选
    }
});
```

### 性能监控

项目内置性能监控中间件，会记录：
- 请求处理时间
- 超过 2 秒的慢请求警告
- 可选的 Sentry 错误上报

### 限流保护

内置防洪水攻击中间件：
- 默认：每秒最多 30 个请求
- 可在 `service/middleware/rateLimitMiddleware/` 中调整

## 🔍 调试

启用调试模式：
```bash
DEBUG=* npm start
```

查看特定模块的调试信息：
```bash
DEBUG=SENTRY npm start
```

## 🆚 与 Bot API 对比

| 功能 | Bot API | GramJS |
|------|---------|--------|
| 消息删除限制 | 48小时 | 无限制 |
| 文件大小限制 | 50MB | 2GB |
| 连接方式 | HTTP轮询/Webhook | 直连TCP |
| 权限 | 机器人权限 | 用户权限 |
| API完整性 | 部分功能 | 完整功能 |

## 📝 开发说明

### 添加新功能模块

1. 在 `modules/` 目录创建新模块
2. 在 `modules/index.js` 中注册模块
3. 使用 `global.bot` 添加事件监听器

### 自定义消息处理

```javascript
// 添加自定义消息处理
global.bot.addEventHandler(async (update) => {
    console.log('处理更新:', update._);
    // 处理逻辑
});
```

## 🚨 注意事项

1. **账号安全**：GramJS 客户端可能被 Telegram 标记为观察对象
2. **遵守 ToS**：请遵守 Telegram 服务条款，避免滥用
3. **备份 Session**：妥善保管会话文件
4. **API 限制**：虽然突破了消息删除限制，但仍需注意 API 调用频率

## 📞 支持

如有问题，请查看：
1. [GramJS 官方文档](https://gram.js.org/)
2. [项目 Issues](your-repo-issues-url)
3. 检查控制台错误信息和调试日志

## 📄 许可证

MIT License - 详见 [LICENSE](LICENSE) 文件 