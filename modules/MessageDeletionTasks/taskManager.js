/**
 * 消息删除任务系统 - 任务管理模块
 * 
 * 功能：
 * 1. 任务状态管理（不包含创建，只处理现有任务）
 * 2. 任务锁定机制
 * 3. 自动清理机制
 * 4. 状态统计
 */

const { db3 } = require('../../db');
const { formatExecutionTime, isRetryableError, determineErrorType, generateErrorSuggestion } = require('./utils');

// === 清理配置常量 ===
const CLEANUP_THRESHOLD = 10; // 清理阈值：超过此数量时触发清理
const CLEANUP_BATCH_SIZE = 10; // 清理批量：每次删除的数量
const TASK_LOCK_DURATION = 300000; // 任务锁定时长：5分钟

// === 获取待处理的任务 ===
async function getNextPendingTask() {
    try {
        const currentTime = new Date();

        // 查找下一个待处理的任务，按优先级和创建时间排序
        const task = await db3.MessageDeletionTasks.findOneAndUpdate(
            {
                status: "pending",
                scheduledAt: { $lte: currentTime },
                $or: [
                    { lockUntil: { $exists: false } },
                    { lockUntil: null },
                    { lockUntil: { $lte: currentTime } }
                ]
            },
            {
                $set: {
                    status: "processing",
                    lastAttemptAt: currentTime,
                    lockUntil: new Date(currentTime.getTime() + TASK_LOCK_DURATION)
                },
                $inc: { attemptCount: 1 }
            },
            {
                sort: { priority: 1, createdAt: 1 }, // 优先级升序，时间升序
                returnDocument: 'after'
            }
        );

        return task?.value || null;

    } catch (error) {
        console.error("[消息删除] 获取待处理任务失败:", error);
        return null;
    }
}

// === 标记任务为成功完成 ===
async function markTaskAsCompleted(taskId, deletionMethod, executionTime, apiCallInfo = null, deletedCount = 1) {
    try {
        await db3.MessageDeletionTasks.updateOne(
            { taskId: taskId },
            {
                $set: {
                    status: "completed",
                    completedAt: new Date(),
                    "result.success": true,
                    "result.deletionMethod": deletionMethod,
                    "result.executionTime": executionTime,
                    "result.deletedCount": deletedCount,
                    "result.apiCall": apiCallInfo,
                    lockUntil: null
                }
            }
        );

        // 即时清理：如果完成任务超过阈值，删除最旧的一批
        await cleanupCompletedTasks();

    } catch (error) {
        console.error(`[消息删除] 标记任务完成失败: ${taskId}`, error);
    }
}

// === 标记任务为永久失败 ===
async function markTaskAsPermanentFailed(taskId, error) {
    try {
        const errorType = determineErrorType(error);
        const suggestion = generateErrorSuggestion(errorType);

        await db3.MessageDeletionTasks.updateOne(
            { taskId: taskId },
            {
                $set: {
                    status: "failed",
                    completedAt: new Date(),
                    "result.success": false,
                    "lastError.code": error.code || "UNKNOWN_ERROR",
                    "lastError.message": error.message,
                    "lastError.errorType": errorType,
                    "lastError.isRetryable": false,
                    "lastError.suggestion": suggestion,
                    lockUntil: null
                }
            }
        );

        console.error(`❌ [消息删除] 任务永久失败: ${taskId} - ${error.message}`);

        // 清理失败任务
        await cleanupFailedTasks();

    } catch (updateError) {
        console.error(`[消息删除] 标记永久失败状态失败: ${taskId}`, updateError);
    }
}

// === 处理任务错误（重试或永久失败）===
async function handleTaskError(taskId, error) {
    try {
        const task = await db3.MessageDeletionTasks.findOne({ taskId: taskId });
        if (!task) {
            console.error(`[消息删除] 任务不存在: ${taskId}`);
            return;
        }

        const isRetryable = isRetryableError(error);
        const errorType = determineErrorType(error);
        const suggestion = generateErrorSuggestion(errorType);

        if (isRetryable && task.attemptCount < task.maxAttempts) {
            // 重试：重置状态为pending，设置延迟执行
            const retryDelay = Math.min(5000 * Math.pow(2, task.attemptCount - 1), 60000); // 指数退避，最大1分钟
            const nextScheduleTime = new Date(Date.now() + retryDelay);

            await db3.MessageDeletionTasks.updateOne(
                { taskId: taskId },
                {
                    $set: {
                        status: "pending",
                        scheduledAt: nextScheduleTime,
                        lockUntil: null,
                        "lastError.code": error.code || "UNKNOWN_ERROR",
                        "lastError.message": error.message,
                        "lastError.errorType": errorType,
                        "lastError.isRetryable": true,
                        "lastError.suggestion": suggestion
                    }
                }
            );

            console.warn(`⚠️ [消息删除] 任务将重试: ${taskId} (尝试 ${task.attemptCount}/${task.maxAttempts}，${retryDelay}ms后重试)`);

        } else {
            // 永久失败
            await markTaskAsPermanentFailed(taskId, error);
        }

    } catch (updateError) {
        console.error(`[消息删除] 处理任务错误失败: ${taskId}`, updateError);
    }
}

// === 清理已完成的任务 ===
async function cleanupCompletedTasks() {
    try {
        const completedCount = await db3.MessageDeletionTasks.countDocuments({ status: "completed" });
        
        if (completedCount > CLEANUP_THRESHOLD) {
            const oldTasks = await db3.MessageDeletionTasks.find(
                { status: "completed" },
                { _id: 1 }
            )
            .sort({ completedAt: 1 })
            .limit(CLEANUP_BATCH_SIZE)
            .toArray();
            
            if (oldTasks.length > 0) {
                const taskIds = oldTasks.map(task => task._id);
                await db3.MessageDeletionTasks.deleteMany({ _id: { $in: taskIds } });
            }
        }
    } catch (error) {
        console.error("[消息删除] 清理已完成任务失败:", error);
    }
}

// === 清理失败的任务 ===
async function cleanupFailedTasks() {
    try {
        const failedCount = await db3.MessageDeletionTasks.countDocuments({ status: "failed" });
        
        if (failedCount > CLEANUP_THRESHOLD) {
            const oldTasks = await db3.MessageDeletionTasks.find(
                { status: "failed" },
                { _id: 1 }
            )
            .sort({ completedAt: 1 })
            .limit(CLEANUP_BATCH_SIZE)
            .toArray();
            
            if (oldTasks.length > 0) {
                const taskIds = oldTasks.map(task => task._id);
                await db3.MessageDeletionTasks.deleteMany({ _id: { $in: taskIds } });
            }
        }
    } catch (error) {
        console.error("[消息删除] 清理失败任务失败:", error);
    }
}

// === 恢复中断的任务 ===
async function recoverInterruptedTasks() {
    try {
        const currentTime = new Date();
        
        // 将处理中但锁定已过期的任务重置为待处理
        const expiredResult = await db3.MessageDeletionTasks.updateMany(
            {
                status: "processing",
                lockUntil: { $lte: currentTime }
            },
            {
                $set: {
                    status: "pending",
                    lockUntil: null
                }
            }
        );

        // 将处理中但没有锁定时间的任务重置为待处理
        const noLockResult = await db3.MessageDeletionTasks.updateMany(
            {
                status: "processing",
                $or: [
                    { lockUntil: { $exists: false } },
                    { lockUntil: null }
                ]
            },
            {
                $set: {
                    status: "pending"
                }
            }
        );
        // 返回恢复的任务数
        const totalRecovered = expiredResult.modifiedCount + noLockResult.modifiedCount;
        
        return totalRecovered; // 返回恢复的任务数

    } catch (error) {
        console.error("[消息删除] 恢复中断任务失败:", error);
        return 0;
    }
}

// === 获取任务状态统计 ===
async function getTaskStatusSummary() {
    try {
        const [pending, processing, completed, failed] = await Promise.all([
            db3.MessageDeletionTasks.countDocuments({ status: "pending" }),
            db3.MessageDeletionTasks.countDocuments({ status: "processing" }),
            db3.MessageDeletionTasks.countDocuments({ status: "completed" }),
            db3.MessageDeletionTasks.countDocuments({ status: "failed" })
        ]);

        return { pending, processing, completed, failed };

    } catch (error) {
        console.error("[消息删除] 获取任务状态失败:", error);
        return { pending: 0, processing: 0, completed: 0, failed: 0 };
    }
}

// === 显示任务状态统计 ===
async function displayTaskStatusSummary() {
    try {
        const { pending, processing, completed, failed } = await getTaskStatusSummary();
        console.log(`📊 [消息删除] 任务状态: 待处理=${pending}, 处理中=${processing}, 已完成=${completed}, 失败=${failed}`);
    } catch (error) {
        console.error("[消息删除] 显示任务状态失败:", error);
    }
}

module.exports = {
    getNextPendingTask,
    markTaskAsCompleted,
    markTaskAsPermanentFailed,
    handleTaskError,
    recoverInterruptedTasks,
    getTaskStatusSummary,
    displayTaskStatusSummary,
    cleanupCompletedTasks,
    cleanupFailedTasks
}; 