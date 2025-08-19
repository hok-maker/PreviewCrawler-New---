/**
 * 消息删除任务系统 - 任务处理器模块
 * 
 * 功能：
 * 1. 核心消息删除逻辑
 * 2. 任务验证和预处理
 * 3. 结果处理和状态更新
 * 4. 错误处理和重试机制
 */

const { validateMessageDeletionTask } = require('./utils');
const { markTaskAsCompleted, markTaskAsPermanentFailed, handleTaskError, getNextPendingTask } = require('./taskManager');
const { deleteMessage } = require('../../utils/messageUtils/ctxHandlers/deleteMessage'); // 使用MTProto的删除功能

// 处理队列和状态
let isProcessing = false; // 是否正在处理任务
let processedCount = 0;  // 成功处理的任务数
let errorCount = 0;      // 处理失败的任务数

// === 心跳处理器：定期检查并处理待处理任务 ===
let heartbeatInterval = null;
const HEARTBEAT_INTERVAL = 10000; // 10秒检查一次

function startHeartbeat() {
    if (heartbeatInterval) {
        return; // 已经启动
    }

    heartbeatInterval = setInterval(async () => {
        try {
            if (!isProcessing) {
                await processNextPendingTask();
            }
        } catch (error) {
            console.error('[消息删除] 心跳处理失败:', error);
        }
    }, HEARTBEAT_INTERVAL);

}

function stopHeartbeat() {
    if (heartbeatInterval) {
        clearInterval(heartbeatInterval);
        heartbeatInterval = null;
    }
}

// === 处理下一个待处理任务（心跳调用）===
async function processNextPendingTask() {
    try {
        const task = await getNextPendingTask();
        if (task) {
            await processMessageDeletion(task);
        }
    } catch (error) {
        console.error('[消息删除] 心跳处理任务失败:', error);
    }
}

// === 核心消息删除处理函数 ===
async function processMessageDeletion(task) {
    if (!task || !task.taskId) {
        console.error('[消息删除] 无效的任务数据');
        return;
    }

    // 防止并发处理同一任务
    if (isProcessing) return;

    isProcessing = true;
    const startTime = Date.now();

    try {
        // 1. 验证任务数据
        const validation = validateMessageDeletionTask(task);
        if (!validation.isValid) {
            throw new Error(`任务数据验证失败: ${validation.errors.join(', ')}`);
        }

        // 2. 提取任务数据
        const { targetMessage, deleteConfig, operationContext } = task;
        const { chatId, messageId } = targetMessage;

        // 检查是否为批量删除任务
        let deletionType = "单个消息";
        let totalMessages = 1;
        
        if (operationContext?.relatedData) {
            const { mediaIds, forwardedMessageIds, taskType } = operationContext.relatedData;
            
            if (mediaIds && Array.isArray(mediaIds) && mediaIds.length > 0) {
                deletionType = "频道媒体组";
                totalMessages = mediaIds.length;
            } else if (forwardedMessageIds && Array.isArray(forwardedMessageIds) && forwardedMessageIds.length > 0) {
                deletionType = "讨论群转发";
                totalMessages = forwardedMessageIds.length;
            }
        }

        // 3. 执行删除操作
        const deletionResult = await executeMessageDeletion(chatId, messageId, deleteConfig, operationContext);

        // 4. 处理成功结果
        const executionTime = Date.now() - startTime;
        await markTaskAsCompleted(
            task.taskId, 
            deletionResult.method, 
            executionTime, 
            deletionResult.apiCall,
            deletionResult.deletedCount || totalMessages
        );

        processedCount++; // 成功处理的任务数+1
    } catch (error) {
        console.error(`❌ [消息删除] 任务处理失败: ${task.taskId}`, error);
        
        // 处理错误（重试或标记为永久失败）
        await handleTaskError(task.taskId, error);
        errorCount++; // 处理失败的任务数+1

    } finally {
        isProcessing = false;
    }
}

// === 执行具体的消息删除操作 ===
async function executeMessageDeletion(chatId, messageId, deleteConfig, operationContext) {
    try {
        let messagesToDelete = messageId; // 默认使用传入的messageId
        
        // 🔥 检查是否有批量删除的消息ID（优先使用relatedData中的ID数组）
        if (operationContext?.relatedData) {
            const { mediaIds, forwardedMessageIds } = operationContext.relatedData;
            
            if (mediaIds && Array.isArray(mediaIds) && mediaIds.length > 0) {
                // 频道帖子批量删除：使用所有媒体ID
                messagesToDelete = mediaIds;
            } else if (forwardedMessageIds && Array.isArray(forwardedMessageIds) && forwardedMessageIds.length > 0) {
                // 讨论群转发批量删除：使用所有转发ID
                messagesToDelete = forwardedMessageIds; // 使用所有转发ID
            }
        }

        // 调用MTProto的删除消息功能（支持单个或批量）
        const result = await deleteMessage(chatId, messagesToDelete);

        if (result.success) {
            return {
                success: true,
                method: result.method, // 'channel' 或 'messages'
                deletedCount: Array.isArray(messagesToDelete) ? messagesToDelete.length : 1,
                apiCall: {
                    method: result.method,
                    responseData: {
                        deleted_count: result.deleted_count,
                        data: result.data
                    }
                }
            };
        } else {
            // MTProto删除失败
            const error = new Error(result.suggestion || result.error || '删除操作失败');
            error.code = result.errorType || 'DELETION_FAILED';
            throw error;
        }

    } catch (error) {
        // 包装并重新抛出错误，保持原始错误信息
        const wrappedError = new Error(error.message || '消息删除执行失败');
        wrappedError.code = error.code || 'EXECUTION_ERROR';
        wrappedError.originalError = error;
        throw wrappedError;
    }
}

// === 获取处理器状态统计 ===
function getProcessorStats() {
    return {
        isProcessing: isProcessing,
        processedCount: processedCount,
        errorCount: errorCount,
        successRate: processedCount > 0 ? ((processedCount - errorCount) / processedCount * 100).toFixed(2) + '%' : '0%',
        heartbeatActive: !!heartbeatInterval
    };
}

// === 重置处理器统计 ===
function resetProcessorStats() {
    processedCount = 0;
    errorCount = 0;
}

// === 设置处理器 ===
function setupTaskProcessor() {
    
    // 启动心跳
    startHeartbeat();
    
}

// === 清理处理器 ===
function cleanupTaskProcessor() {
    
    // 停止心跳
    stopHeartbeat();
    
    // 重置状态
    isProcessing = false;
    
}

module.exports = {
    processMessageDeletion,
    processNextPendingTask,
    setupTaskProcessor,
    cleanupTaskProcessor,
    getProcessorStats,
    resetProcessorStats,
    startHeartbeat,
    stopHeartbeat
}; 