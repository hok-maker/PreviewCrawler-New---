# 消息删除系统工作流程示例

## 🎯 场景：发布新帖子时删除旧帖子

### 1. 前台机器人发布新帖子

当前台机器人执行帖子发布任务时，如果检测到该频道已有旧帖子，会自动创建删除任务。

#### 已有旧帖子数据示例：
```javascript
const existingPublication = {
    channelId: -1001234567,
    channelName: "测试频道",
    postId: 789,
    postLink: "https://t.me/c/1234567/789",
    
    // 🎯 频道媒体组（需要批量删除）
    mediaGroup: {
        mediaGroupId: "123456789012345678",
        mediaIds: [789, 790, 791, 792, 793, 794], // 6个媒体消息
        mediaCount: 6
    },
    
    // 🎯 讨论群转发（需要单独删除，防止残留）
    discussionGroup: {
        groupId: -1001234567890,
        groupName: "讨论群",
        forwardedMessageIds: [101112, 101113, 101114, 101115, 101116, 101117],
        firstMessageId: 101112,
        discussionLink: "https://t.me/c/1234567890/101112"
    }
}
```

### 2. 创建删除任务

系统会自动创建**2个独立的删除任务**：

#### 任务1：删除频道帖子
```javascript
{
    taskId: "msgdel_1703123456789_channel_-1001234567_789",
    status: "pending",
    scheduledAt: new Date(Date.now() + 2000), // 延迟2秒
    priority: 1, // 高优先级
    
    targetMessage: {
        chatId: -1001234567,        // 频道ID
        chatType: "channel",
        messageId: 789              // 第一个消息ID（代表）
    },
    
    operationContext: {
        operationType: "post_publish",
        description: "帖子发布后删除旧频道帖子",
        relatedData: {
            taskType: "cleanup_old_channel_post",
            mediaCount: 6,
            mediaIds: [789, 790, 791, 792, 793, 794] // 🔥 所有需要删除的媒体ID
        }
    }
}
```

#### 任务2：删除讨论群转发
```javascript
{
    taskId: "msgdel_1703123456789_discussion_-1001234567890_101112",
    status: "pending", 
    scheduledAt: new Date(Date.now() + 5000), // 延迟5秒
    priority: 2, // 中等优先级，在频道删除之后
    
    targetMessage: {
        chatId: -1001234567890,     // 讨论群ID
        chatType: "supergroup",
        messageId: 101112           // 第一个转发消息ID（代表）
    },
    
    operationContext: {
        operationType: "post_publish",
        description: "帖子发布后删除旧讨论群转发",
        relatedData: {
            taskType: "cleanup_old_discussion_forwards",
            forwardCount: 6,
            forwardedMessageIds: [101112, 101113, 101114, 101115, 101116, 101117] // 🔥 所有需要删除的转发ID
        }
    }
}
```

### 3. MTProto_Bot处理删除任务

#### Change Stream监听
```
📥 [消息删除] 收到新任务: msgdel_1703123456789_channel_-1001234567_789
📝 [消息删除] 删除频道媒体组: 聊天=-1001234567, 消息数=6, 操作=post_publish
📝 [消息删除] 批量删除频道媒体: 6个消息
✅ [消息删除] 任务成功完成: msgdel_1703123456789_channel_-1001234567_789, 删除了6个消息
```

#### 心跳处理器处理第二个任务
```
🔄 [消息删除] 心跳发现待处理任务: msgdel_1703123456789_discussion_-1001234567890_101112
📝 [消息删除] 删除讨论群转发: 聊天=-1001234567890, 消息数=6, 操作=post_publish
📝 [消息删除] 批量删除讨论群转发: 6个消息
✅ [消息删除] 任务成功完成: msgdel_1703123456789_discussion_-1001234567890_101112, 删除了6个消息
```

### 4. 执行结果

#### 频道删除结果
- 使用 `Api.channels.DeleteMessages` 批量删除6个媒体消息
- 删除方法：`channel`
- 执行时间：约100-500ms

#### 讨论群删除结果  
- 使用 `Api.messages.DeleteMessages` 批量删除6个转发消息
- 删除方法：`messages`
- 执行时间：约100-500ms

### 5. 任务状态更新

两个任务都会更新为完成状态：
```javascript
{
    status: "completed",
    completedAt: new Date(),
    result: {
        success: true,
        deletionMethod: "channel", // 或 "messages"
        executionTime: 234,
        deletedCount: 6,
        apiCall: {
            method: "channel",
            responseData: {
                deleted_count: 6
            }
        }
    }
}
```

## 🛡️ 错误处理

### 权限错误
如果没有删除权限，任务会标记为永久失败：
```
❌ [消息删除] 任务永久失败: msgdel_xxx - CHAT_ADMIN_REQUIRED
```

### 消息不存在
如果消息已被删除，会跳过并标记为成功：
```
✅ [消息删除] 任务完成: msgdel_xxx (跳过不存在的消息)
```

### 网络错误
网络问题会自动重试，最多3次：
```
⚠️ [消息删除] 任务将重试: msgdel_xxx (尝试 1/3，5000ms后重试)
```

## 📊 系统优势

1. **双重保障**：Change Stream + 心跳确保任务不遗漏
2. **批量高效**：一次API调用删除多个消息
3. **智能延迟**：频道优先，讨论群延后，避免冲突
4. **完全清理**：解决Telegram讨论群转发残留问题
5. **自动恢复**：支持中断恢复和失败重试
6. **性能监控**：记录执行时间和删除数量

## 🎯 使用场景

- ✅ 帖子发布后删除旧帖子
- ✅ 媒体编辑后删除旧媒体  
- ✅ 管理员清理违规内容
- ✅ 定时清理过期内容
- ✅ 任何需要突破48小时限制的删除操作 