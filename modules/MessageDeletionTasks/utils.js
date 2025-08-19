/**
 * 消息删除任务系统 - 工具函数模块
 * 
 * 功能：
 * 1. 任务ID和去重键生成
 * 2. 数据验证和格式化
 * 3. 辅助工具函数
 */

/**
 * 生成消息删除任务ID
 * @param {string} chatId - 聊天ID
 * @param {number} messageId - 消息ID
 * @returns {string} 任务ID
 */
function generateTaskId(chatId, messageId) {
    const timestamp = Date.now();
    const chatIdHash = Math.abs(chatId.toString().split('').reduce((a, b) => {
        a = ((a << 5) - a) + b.charCodeAt(0);
        return a & a;
    }, 0));
    
    return `msgdel_${timestamp}_${chatIdHash}_${messageId}`;
}

/**
 * 生成去重键
 * @param {string} chatId - 聊天ID
 * @param {number} messageId - 消息ID
 * @returns {string} 去重键
 */
function generateDeduplicationKey(chatId, messageId) {
    return `msgdel_${chatId}_${messageId}`;
}

/**
 * 验证消息删除任务数据
 * @param {Object} taskData - 任务数据
 * @returns {Object} 验证结果
 */
function validateMessageDeletionTask(taskData) {
    const errors = [];
    
    // 验证基础字段
    if (!taskData.targetMessage) {
        errors.push('缺少 targetMessage 字段');
    } else {
        if (!taskData.targetMessage.chatId) {
            errors.push('缺少 targetMessage.chatId');
        }
        if (!taskData.targetMessage.messageId) {
            errors.push('缺少 targetMessage.messageId');
        }
        if (typeof taskData.targetMessage.messageId !== 'number') {
            errors.push('messageId 必须是数字类型');
        }
    }
    
    // 验证删除配置
    if (!taskData.deleteConfig) {
        errors.push('缺少 deleteConfig 字段');
    }
    
    // 验证操作上下文
    if (!taskData.operationContext) {
        errors.push('缺少 operationContext 字段');
    } else {
        if (!taskData.operationContext.operationType) {
            errors.push('缺少 operationContext.operationType');
        }
    }
    
    return {
        isValid: errors.length === 0,
        errors: errors
    };
}

/**
 * 格式化执行时间
 * @param {number} milliseconds - 毫秒数
 * @returns {string} 格式化的时间字符串
 */
function formatExecutionTime(milliseconds) {
    if (milliseconds < 1000) {
        return `${milliseconds}ms`;
    } else if (milliseconds < 60000) {
        return `${(milliseconds / 1000).toFixed(2)}s`;
    } else {
        const minutes = Math.floor(milliseconds / 60000);
        const seconds = ((milliseconds % 60000) / 1000).toFixed(2);
        return `${minutes}m ${seconds}s`;
    }
}

/**
 * 判断错误是否可重试
 * @param {Object} error - 错误对象
 * @returns {boolean} 是否可重试
 */
function isRetryableError(error) {
    if (!error || !error.message) {
        return false;
    }
    
    const message = error.message.toLowerCase();
    
    // 永久性错误，不可重试
    const nonRetryableErrors = [
        'message_delete_forbidden',
        'chat_admin_required',
        'peer_id_invalid',
        'channel_private',
        'channel_invalid', // 新增：频道无效错误
        'message_id_invalid',
        'message to delete not found',
        'not enough rights to delete messages'
    ];
    
    // 检查是否为永久性错误
    const isPermanentError = nonRetryableErrors.some(errorKeyword => 
        message.includes(errorKeyword.toLowerCase())
    );
    
    if (isPermanentError) {
        return false;
    }
    
    // 网络错误和临时错误可重试
    const retryableErrors = [
        'network',
        'timeout',
        'connection',
        'server error',
        'internal error',
        'rate limit'
    ];
    
    return retryableErrors.some(errorKeyword => 
        message.includes(errorKeyword.toLowerCase())
    );
}

/**
 * 确定错误类型
 * @param {Object} error - 错误对象
 * @returns {string} 错误类型
 */
function determineErrorType(error) {
    if (!error || !error.message) {
        return 'unknown';
    }
    
    const message = error.message.toLowerCase();
    
    if (message.includes('chat_admin_required') || 
        message.includes('not enough rights to delete messages')) {
        return 'permission';
    }
    
    if (message.includes('peer_id_invalid') || 
        message.includes('channel_private') ||
        message.includes('channel_invalid')) {
        return 'invalid_channel';
    }
    
    if (message.includes('message_id_invalid') || 
        message.includes('message to delete not found')) {
        return 'invalid_message';
    }
    
    if (message.includes('network') || 
        message.includes('timeout') || 
        message.includes('connection')) {
        return 'network';
    }
    
    return 'unknown';
}

/**
 * 生成错误建议
 * @param {string} errorType - 错误类型
 * @returns {string} 建议信息
 */
function generateErrorSuggestion(errorType) {
    const suggestions = {
        'permission': '需要管理员权限才能删除消息',
        'invalid_channel': '频道无效：频道可能已被删除、不存在或无法访问',
        'invalid_message': '消息ID无效或消息不存在',
        'network': '网络连接问题，稍后会自动重试',
        'unknown': '请检查消息ID和聊天ID是否正确'
    };
    
    return suggestions[errorType] || suggestions['unknown'];
}

module.exports = {
    generateTaskId,
    generateDeduplicationKey,
    validateMessageDeletionTask,
    formatExecutionTime,
    isRetryableError,
    determineErrorType,
    generateErrorSuggestion
}; 