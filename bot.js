/**
 * Telegram 预览页面爬虫 - 新频道处理器
 * 纯 HTTP 爬虫，不需要 Telegram 账号
 * 
 * ⭐ PreviewCrawler_New 职责：
 * - 只处理新频道（从未被 PreviewCrawler 处理过的）
 * - 快速补全频道基础信息（头像、名称、描述、订阅数）
 * - 过滤个人用户 → entities
 * - 计算初始权重
 * - 标记 hasData = true（交给 PreviewCrawler_Update 定期更新）
 */

require('dotenv').config();
const { MongoClient } = require('mongodb');
const PreviewCrawler = require('./modules/PreviewCrawler');

// 全局变量
let mongoClient = null;
let db = null;
let crawler = null;

/**
 * 初始化系统
 */
async function initialize() {
    console.log('\n' + '='.repeat(70));
    console.log('🆕 PreviewCrawler_New - 新频道处理器');
    console.log('='.repeat(70) + '\n');

    try {
        // 1. 连接数据库
        console.log('🔧 连接数据库...');
        mongoClient = new MongoClient(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017,127.0.0.1:27018/?replicaSet=LocalRS_01');
        await mongoClient.connect();
        db = mongoClient.db(process.env.DB_NAME || '06_DB_crawler');
        console.log('✅ 数据库连接成功');
        console.log(`📊 数据库: ${process.env.DB_NAME || '06_DB_crawler'}\n`);

        // 2. 配置爬虫
        const config = {
            delayBetweenRequests: parseInt(process.env.DELAY_BETWEEN_REQUESTS) || 2000,
            concurrentRequests: parseInt(process.env.CONCURRENT_REQUESTS) || 5,  // ⭐ 新频道不多，可以提高并发
            timeout: 15000,
            continuousMode: process.env.CONTINUOUS_MODE !== 'false',
            checkIntervalSeconds: parseInt(process.env.CHECK_INTERVAL_SECONDS) || 60,  // ⭐ 改为秒级检查
            // ⭐ 多实例分片配置
            workerIndex: parseInt(process.env.WORKER_INDEX) || 0,
            totalWorkers: parseInt(process.env.TOTAL_WORKERS) || 1
        };

        console.log('⚙️  爬虫配置:');
        console.log(`   并发请求数: ${config.concurrentRequests}`);
        console.log(`   请求间隔: ${config.delayBetweenRequests}ms`);
        console.log(`   超时时间: ${config.timeout}ms`);
        console.log(`   持续运行: ${config.continuousMode ? '✅ 是' : '❌ 否'}`);
        console.log(`   检查间隔: ${config.checkIntervalSeconds}秒 ⭐`);
        // ⭐ 显示分片信息
        if (config.totalWorkers > 1) {
            console.log(`   ⭐ 多实例模式: Worker ${config.workerIndex + 1}/${config.totalWorkers}`);
        }
        console.log();

        // 3. 创建爬虫实例
        crawler = new PreviewCrawler(db, config);

        // 4. 启动爬虫（持续运行模式）
        console.log('🚀 启动预览页面爬虫...\n');
        
        // 如果是持续运行模式，使用顺序执行避免并发冲突
        if (config.continuousMode) {
            console.log(`⏰ 持续监控模式：每 ${config.checkIntervalSeconds} 秒检查一次新频道\n`);
            
            // ⭐ 顺序执行：等待上一批完成后再开始下一批
            while (true) {
                try {
                    await crawler.start();
                    console.log(`\n✅ 本轮爬取完成，等待 ${config.checkIntervalSeconds} 秒...\n`);
                } catch (error) {
                    console.error('\n❌ 爬取过程出错:', error.message);
                }
                
                // 等待指定时间后继续
                await new Promise(resolve => setTimeout(resolve, config.checkIntervalSeconds * 1000));
                
                console.log('\n' + '='.repeat(70));
                console.log('🔄 定时检查触发 - 查找新频道');
                console.log('='.repeat(70) + '\n');
            }
        } else {
            // 单次运行模式
            await crawler.start();
            console.log('\n✅ 爬虫运行完成');
            await cleanup();
            process.exit(0);
        }

    } catch (error) {
        console.error('\n❌ 系统启动失败:', error);
        console.error(error.stack);
        await cleanup();
        process.exit(1);
    }
}

/**
 * 清理资源
 */
async function cleanup() {
    console.log('\n🧹 清理资源...');

    try {
        if (mongoClient) {
            await mongoClient.close();
            console.log('✅ 数据库连接已关闭');
        }

        console.log('✅ 清理完成\n');
    } catch (error) {
        console.error('清理资源时出错:', error.message);
    }
}

// 处理退出信号
process.once('SIGINT', async () => {
    console.log('\n\n⚠️  收到退出信号 (SIGINT)...');
    await cleanup();
    process.exit(0);
});

process.once('SIGTERM', async () => {
    console.log('\n\n⚠️  收到退出信号 (SIGTERM)...');
    await cleanup();
    process.exit(0);
});

// ########################  启动程序  ########################
if (require.main === module) {
    initialize().catch(async (error) => {
        console.error('❌ 程序异常:', error);
        await cleanup();
        process.exit(1);
    });
}

module.exports = {
    initialize,
    cleanup
};
