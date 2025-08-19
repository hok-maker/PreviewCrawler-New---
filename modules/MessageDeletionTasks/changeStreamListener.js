/**
 * 消息删除任务系统 - Change Stream监听器
 * 
 * 功能：监听MessageDeletionTasks集合的变化，处理新的删除任务
 * 
 * 特点：
 * 1. 只监听插入操作（新任务）
 * 2. 自动重连机制
 * 3. 错误处理
 * 4. 监听器状态监控
 */

const { db3 } = require('../../db');
const { processMessageDeletion } = require('./taskProcessor');

let changeStream = null;            // 监听器   
let isListening = false;            // 监听器状态
let reconnectAttempts = 0;          // 重连次数
const MAX_RECONNECT_ATTEMPTS = 10;  // 最大重连次数
const RECONNECT_DELAY = 5000;       // 重连延迟时间

// === 启动Change Stream监听器 ===
async function startChangeStreamListener() {
    try {
        // 创建监听器，只监听pending状态的插入操作
        changeStream = db3.MessageDeletionTasks.watch([
            { 
                $match: { 
                    'operationType': 'insert',
                    'fullDocument.status': 'pending' 
                } 
            }
        ]);
        
        changeStream.on('change', async (change) => {
            try {
                if (change.operationType === 'insert') {
                    // 处理新的删除任务
                    await processMessageDeletion(change.fullDocument);
                }
            } catch (error) {
                console.error(`[消息删除] 处理Change Stream事件失败:`, error);
            }
        });
        
        changeStream.on('error', (error) => {
            // 检查是否是 MongoDB 连接错误
            if (error.name === 'MongoServerSelectionError' || error.message.includes('MongoServerSelectionError')) {
                console.warn('⚠️ [消息删除] 检测到临时网络连接问题，系统将自动重连...');
            } else {
                console.error('[消息删除] Change Stream监听器错误:', error);
            }
            isListening = false;
            
            // 自动重连机制
            if (reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
                reconnectAttempts++;  // 重连次数+1
                setTimeout(() => {
                    startChangeStreamListener();
                }, RECONNECT_DELAY);
            } else {
                console.error(`[消息删除] 重连失败，已达到最大重试次数 (${MAX_RECONNECT_ATTEMPTS})`);
            }
        });
        
        changeStream.on('close', () => {
            console.log('[消息删除] Change Stream监听器已关闭');
            isListening = false;
        });
        
        changeStream.on('resume', () => {
            console.log('[消息删除] Change Stream监听器已恢复');
            isListening = true;
            reconnectAttempts = 0; // 重置重连计数
        });
        
        isListening = true;
        reconnectAttempts = 0; // 重置重连计数
        
    } catch (error) {
        console.error('[消息删除] 启动Change Stream监听器失败:', error);
        isListening = false;
        throw error;
    }
}

// === 停止Change Stream监听器 ===
function stopChangeStreamListener() {
    try {
        if (changeStream) {
            changeStream.close();
            changeStream = null;
            isListening = false;
        }
    } catch (error) {
        console.error('[消息删除] 停止监听器失败:', error);
    }
}

// === 获取监听器状态 ===
function getListenerStatus() {
    return {
        isListening: isListening,
        hasStream: !!changeStream,
        reconnectAttempts: reconnectAttempts,
        maxReconnectAttempts: MAX_RECONNECT_ATTEMPTS
    };
}

// === 重启监听器 ===
async function restartChangeStreamListener() {
    try {
        stopChangeStreamListener();
        
        // 等待一小段时间再重启
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        await startChangeStreamListener(); // 重启监听器
        
    } catch (error) {
        console.error('[消息删除] 重启监听器失败:', error);
        throw error;
    }
}

module.exports = {
    startChangeStreamListener,
    stopChangeStreamListener,
    getListenerStatus,
    restartChangeStreamListener
}; 