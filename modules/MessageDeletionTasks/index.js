/**
 * 消息删除任务系统 - 统一入口
 * 
 * 功能：
 * 1. 提供消息删除任务系统的统一初始化接口
 * 2. 支持任务状态查询和监控
 * 3. 实现Change Stream监听 + 心跳处理的双重保障机制
 * 4. 自动恢复中断任务
 * 
 * 架构特点：
 * - Change Stream监听器（处理新任务）
 * - 心跳处理器（处理遗漏和重试任务）
 * - 自动清理机制（清理完成和失败的任务）
 * - 任务锁定机制（防止重复处理）
 */

const { setupTaskProcessor, cleanupTaskProcessor, getProcessorStats, resetProcessorStats } = require('./taskProcessor');
const { startChangeStreamListener, stopChangeStreamListener, getListenerStatus, restartChangeStreamListener } = require('./changeStreamListener');
const { recoverInterruptedTasks, getTaskStatusSummary, displayTaskStatusSummary } = require('./taskManager');

// === 检查初始任务状态 ===
async function checkInitialTaskStatus() {
    try {
        // 设置10秒超时，避免长时间卡顿
        const timeoutPromise = new Promise((_, reject) => {
            setTimeout(() => reject(new Error('任务状态检查超时')), 10000);
        });

        const statusCheckPromise = getTaskStatusSummary();

        const { pending, processing, completed, failed } = await Promise.race([
            statusCheckPromise,
            timeoutPromise
        ]);

        // 检查是否有异常状态的任务
        if (processing > 0 || pending > 0) {
            return true; // 需要恢复
        }

        return false; // 无需恢复

    } catch (error) {
        if (error.message === '任务状态检查超时') {
            console.error("⏱️ [消息删除] 任务状态检查超时");
        } else {
            console.error("[消息删除] 检查初始任务状态失败:", error.message);
        }
        return true; // 出错时假设需要恢复
    }
}

// === 统一初始化函数 ===
async function initMessageDeletionSystem(options = {}) {
    try {
        // 1. 启动时任务状态检查
        let needsRecovery = false;
        if (!options.skipStatusCheck) {
            needsRecovery = await checkInitialTaskStatus();
        }

        // 2. 设置任务处理器（启动心跳）
        setupTaskProcessor();

        // 3. 启动Change Stream监听器
        if (!options.skipChangeStream) {
            await startChangeStreamListener();
        }

        // 4. 如果需要，恢复中断的任务
        if (needsRecovery && !options.skipRecovery) {
            await recoverInterruptedTasks();
        }

        // 5. 显示最终状态
        await displayTaskStatusSummary();

    } catch (error) {
        console.error("❌ [消息删除] 初始化失败:", error);
        throw error;
    }
}

// === 停止消息删除系统 ===
async function stopMessageDeletionSystem() {
    try {
        // 1. 停止Change Stream监听器
        stopChangeStreamListener();

        // 2. 清理任务处理器（停止心跳）
        cleanupTaskProcessor();

    } catch (error) {
        console.error("❌ [消息删除] 停止系统失败:", error);
        throw error;
    }
}

// === 任务状态查询接口 ===
async function getSystemStatus() {
    try {
        const taskStatus = await getTaskStatusSummary();
        const processorStats = getProcessorStats();
        const listenerStatus = getListenerStatus();

        return {
            success: true,
            data: {
                tasks: taskStatus,
                processor: processorStats,
                listener: listenerStatus,
                timestamp: new Date()
            }
        };
    } catch (error) {
        console.error("[消息删除] 获取系统状态失败:", error);
        return {
            success: false,
            error: error.message
        };
    }
}

// === 手动恢复接口 ===
async function manualRecover() {
    try {
        const recoveredCount = await recoverInterruptedTasks();
        return {
            success: true,
            recoveredCount: recoveredCount,
            message: `已恢复 ${recoveredCount} 个中断任务`
        };
    } catch (error) {
        console.error("[消息删除] 手动恢复失败:", error);
        return {
            success: false,
            error: error.message
        };
    }
}

// === 重启监听器接口 ===
async function restartListener() {
    try {
        await restartChangeStreamListener();
        return {
            success: true,
            message: "监听器重启成功"
        };
    } catch (error) {
        console.error("[消息删除] 重启监听器失败:", error);
        return {
            success: false,
            error: error.message
        };
    }
}

// === 重置统计接口 ===
function resetStats() {
    try {
        resetProcessorStats();
        return {
            success: true,
            message: "统计数据已重置"
        };
    } catch (error) {
        console.error("[消息删除] 重置统计失败:", error);
        return {
            success: false,
            error: error.message
        };
    }
}

// === 导出模块接口 ===
module.exports = {
    // 主要接口
    initMessageDeletionSystem,
    stopMessageDeletionSystem,
    
    // 状态查询接口
    getSystemStatus,
    getTaskStatusSummary,
    displayTaskStatusSummary,
    
    // 手动操作接口
    manualRecover,
    restartListener,
    resetStats,
    
    // 底层接口（高级用法）
    setupTaskProcessor,
    cleanupTaskProcessor,
    startChangeStreamListener,
    stopChangeStreamListener,
    recoverInterruptedTasks
};

// === 使用说明 ===
/**
 * 使用说明：
 * 
 * 1. 系统初始化：
 * const { initMessageDeletionSystem } = require('./modules/MessageDeletionTasks');
 * await initMessageDeletionSystem();
 * 
 * 2. 查询系统状态：
 * const { getSystemStatus } = require('./modules/MessageDeletionTasks');
 * const status = await getSystemStatus();
 * console.log(status.data);
 * 
 * 3. 手动恢复任务：
 * const { manualRecover } = require('./modules/MessageDeletionTasks');
 * const result = await manualRecover();
 * 
 * 4. 重启监听器：
 * const { restartListener } = require('./modules/MessageDeletionTasks');
 * const result = await restartListener();
 * 
 * 配置选项：
 * - skipStatusCheck: true    # 跳过启动时状态检查
 * - skipRecovery: true       # 跳过恢复机制
 * - skipChangeStream: true   # 跳过Change Stream启动
 * 
 * 数据库集合要求：
 * - db3.MessageDeletionTasks # 消息删除任务集合（需要在db3_federation.js中定义）
 * 
 * 依赖要求：
 * - MTProto客户端已启动（global.bot 可用）
 * - deleteMessage功能正常（utils/messageUtils/ctxHandlers）
 */
