# PreviewCrawler_New - 多Worker配置说明

## 🎯 核心原理

**一份代码 + 多个环境变量配置 = 无限个Worker实例**

```
                    同一份 bot.js
                         ↓
        ┌────────────────┼────────────────┐
        ↓                ↓                ↓
   Worker 1          Worker 2          Worker 3
 (WORKER_INDEX=0)  (WORKER_INDEX=1)  (WORKER_INDEX=2)
        ↓                ↓                ↓
  处理频道 0,3,6...  处理频道 1,4,7...  处理频道 2,5,8...
```

### 数据分片逻辑

```javascript
// bot.js 中的代码
const workerIndex = parseInt(process.env.WORKER_INDEX) || 0;
const totalWorkers = parseInt(process.env.TOTAL_WORKERS) || 1;

// 过滤出属于当前 Worker 的频道
channels = channels.filter((ch, index) => index % totalWorkers === workerIndex);
```

**举例：如果有10个频道，2个Worker**

- Worker 1 (index=0): 处理频道 0, 2, 4, 6, 8 (5个)
- Worker 2 (index=1): 处理频道 1, 3, 5, 7, 9 (5个)

**如果有10个频道，3个Worker**

- Worker 1 (index=0): 处理频道 0, 3, 6, 9 (4个)
- Worker 2 (index=1): 处理频道 1, 4, 7 (3个)
- Worker 3 (index=2): 处理频道 2, 5, 8 (3个)

---

## 📊 当前配置：12个Worker（高性能模式）

### 配置概览

```javascript
// ecosystem.config.js
{
  apps: [
    {
      name: 'preview-new-1',
      env: {
        WORKER_INDEX: 0,
        TOTAL_WORKERS: 12  // ← 总共12个Worker
      }
    },
    {
      name: 'preview-new-2',
      env: {
        WORKER_INDEX: 1,
        TOTAL_WORKERS: 12
      }
    },
    // ... Worker 3-12
    {
      name: 'preview-new-12',
      env: {
        WORKER_INDEX: 11,
        TOTAL_WORKERS: 12
      }
    }
  ]
}
```

### 启动命令

```bash
cd /Volumes/.990Pro_macbook/Cursor工作区/996007工作区/PreviewCrawler_New

# 启动所有 Worker
pm2 start ecosystem.config.js

# 查看状态
pm2 status

# 查看日志
pm2 logs

# 查看单个 Worker 日志
pm2 logs preview-new-1
pm2 logs preview-new-2
# ... preview-new-3 到 preview-new-12

# 重启所有
pm2 restart all

# 停止所有
pm2 stop all
```

### 数据分片示例（12个Worker）

```
频道1  (index=0)  → Worker 1  (0 % 12 = 0)
频道2  (index=1)  → Worker 2  (1 % 12 = 1)
频道3  (index=2)  → Worker 3  (2 % 12 = 2)
...
频道12 (index=11) → Worker 12 (11 % 12 = 11)
频道13 (index=12) → Worker 1  (12 % 12 = 0)
频道14 (index=13) → Worker 2  (13 % 12 = 1)
```

---

## 🚀 如何调整Worker数量

### 当前状态：已配置12个Worker

当前配置文件已包含 12 个 Worker（preview-new-1 到 preview-new-12），全部处于激活状态。

### 如需增加或减少Worker数量

**方式1：修改配置文件**

1. 编辑 `ecosystem.config.js`
2. 如需增加：复制现有 Worker 配置，修改 `name`、`WORKER_INDEX`、日志文件名
3. 如需减少：注释或删除不需要的 Worker
4. 修改所有 Worker 的 `TOTAL_WORKERS` 为新的总数
5. 重启：`pm2 delete all && pm2 start ecosystem.config.js`

**示例：减少到6个Worker**

```javascript
// 修改所有 Worker 的 TOTAL_WORKERS
env: {
  WORKER_INDEX: 0,  // Worker 1
  TOTAL_WORKERS: 6  // ← 改为 6
}

// 注释或删除 Worker 7-12
```

### Step 2: 重启

```bash
# 如果之前已启动
pm2 restart all

# 如果是第一次启动
pm2 start ecosystem.config.js
```

### Step 3: 验证

```bash
# 应该看到3个进程
pm2 status

# 输出类似：
# ┌─────┬───────────────────┬─────────┬─────────┐
# │ id  │ name              │ status  │ restart │
# ├─────┼───────────────────┼─────────┼─────────┤
# │ 0   │ preview-new-1     │ online  │ 0       │
# │ 1   │ preview-new-2     │ online  │ 0       │
# │ 2   │ preview-new-3     │ online  │ 0       │
# └─────┴───────────────────┴─────────┴─────────┘
```

---

## 📈 性能对比

### 单Worker vs 多Worker

| Worker数 | 并发数/Worker | 总并发 | 理论速度提升 |
|---------|-------------|-------|------------|
| 1个     | 5           | 5     | 1x（基准）  |
| 2个     | 5           | 10    | **2x** ⭐   |
| 3个     | 5           | 15    | **3x** ⭐   |
| 4个     | 5           | 20    | **4x** ⭐   |
| 5个     | 5           | 25    | **5x** ⭐   |

### 实际测试（20万频道）

| Worker数 | 预计完成时间 | 说明 |
|---------|------------|------|
| 1个     | ~55小时    | 基准速度 |
| 2个     | ~28小时    | **推荐配置** ⭐ |
| 3个     | ~18小时    | 性能提升明显 |
| 4个     | ~14小时    | 适合大数据量 |
| 5个     | ~11小时    | 最大配置 |

---

## ⚠️ 注意事项

### 1. TOTAL_WORKERS 必须一致

**❌ 错误配置：**
```javascript
// Worker 1
env: { WORKER_INDEX: 0, TOTAL_WORKERS: 2 }  // ← 说有2个Worker

// Worker 2
env: { WORKER_INDEX: 1, TOTAL_WORKERS: 3 }  // ← 说有3个Worker (错误!)
```

**结果：数据会丢失或重复处理！**

**✅ 正确配置：**
```javascript
// Worker 1
env: { WORKER_INDEX: 0, TOTAL_WORKERS: 3 }  // ← 统一

// Worker 2
env: { WORKER_INDEX: 1, TOTAL_WORKERS: 3 }  // ← 统一

// Worker 3
env: { WORKER_INDEX: 2, TOTAL_WORKERS: 3 }  // ← 统一
```

### 2. Worker数量建议

- **测试环境：** 1-2个（避免过度消耗）
- **生产环境（<10万频道）：** 2-3个
- **生产环境（>10万频道）：** 3-5个
- **不建议超过5个：** 账号池可能不足，FloodWait风险增加

### 3. 账号池配置

确保有足够的Telegram账号：

```bash
# 查看可用账号数
mongo
> use 06_DB_crawler
> db.accounts.countDocuments({ 
    'status.isActive': true, 
    assignedTo: 'PreviewCrawler_New' 
})
```

**建议：每个Worker至少1个账号**

---

## 🛠️ 故障排查

### 问题1：Worker启动后立即退出

**可能原因：**
- TOTAL_WORKERS 配置不一致
- 数据库连接失败
- 账号池为空

**解决：**
```bash
# 查看日志
pm2 logs preview-new-1 --lines 100

# 检查配置
cat ecosystem.config.js | grep TOTAL_WORKERS
```

### 问题2：某些频道被跳过

**可能原因：**
- 某个Worker没有启动
- TOTAL_WORKERS 配置错误

**解决：**
```bash
# 检查所有Worker是否在线
pm2 status

# 检查日志
pm2 logs
```

### 问题3：处理速度没提升

**可能原因：**
- 账号池FloodWait限流
- 数据库成为瓶颈
- 网络带宽限制

**解决：**
```bash
# 查看FloodWait统计
mongo
> use 06_DB_crawler
> db.accounts.aggregate([
    { $match: { assignedTo: 'PreviewCrawler_New' } },
    { $group: {
        _id: null,
        totalFloodWait: { $sum: '$stats.floodWaitCount' },
        avgWaitSeconds: { $avg: '$stats.totalFloodWaitSeconds' }
    }}
])
```

---

## 📝 配置模板

### 2个Worker（默认）
```javascript
TOTAL_WORKERS: 2
Worker 1: WORKER_INDEX=0
Worker 2: WORKER_INDEX=1
```

### 3个Worker
```javascript
TOTAL_WORKERS: 3
Worker 1: WORKER_INDEX=0
Worker 2: WORKER_INDEX=1
Worker 3: WORKER_INDEX=2  // 取消注释
```

### 5个Worker（最大配置）
```javascript
TOTAL_WORKERS: 5
Worker 1: WORKER_INDEX=0
Worker 2: WORKER_INDEX=1
Worker 3: WORKER_INDEX=2  // 取消注释
Worker 4: WORKER_INDEX=3  // 取消注释
Worker 5: WORKER_INDEX=4  // 取消注释
```

---

## 💡 最佳实践

1. **逐步扩展：** 先用2个Worker测试，稳定后再扩展到3-5个
2. **监控日志：** 定期查看 `pm2 logs` 确保所有Worker正常运行
3. **账号轮换：** 确保每个Worker有足够的账号避免FloodWait
4. **定期重启：** 每周重启一次避免内存泄漏：`pm2 restart all`

---

**最后更新：** 2025-11-13
**当前配置：** 2个Worker（推荐）

