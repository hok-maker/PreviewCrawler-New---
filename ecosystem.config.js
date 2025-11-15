/**
 * PreviewCrawler_New - PM2 统一配置文件
 * 
 * ⭐ 核心原理：一份代码 + 多个 Worker 实例
 * - 同一份 bot.js 代码
 * - 通过环境变量 WORKER_INDEX 和 TOTAL_WORKERS 实现数据分片
 * - 每个 Worker 只处理属于自己的频道（index % TOTAL_WORKERS === WORKER_INDEX）
 * 
 * 🚀 当前配置：12个 Worker（高性能模式）
 *    - Worker 1-12: 每个处理 1/12 的数据
 *    - 数据分片：频道索引 % 12 === WORKER_INDEX
 * 
 * 💡 使用命令：
 *    pm2 start ecosystem.config.js              # 启动所有 Worker
 *    pm2 restart all                            # 重启所有
 *    pm2 logs                                   # 查看所有日志
 *    pm2 logs preview-new-1                     # 查看 Worker 1
 *    pm2 stop all                               # 停止所有
 * 
 * ⚠️  重要：所有 Worker 的 TOTAL_WORKERS 必须保持一致（当前为 12）！
 */

module.exports = {
  apps: [
    // ⭐ Worker 1
    {
      name: 'preview-new-1',
      script: './bot.js',
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '256M',
      env: {
        NODE_ENV: 'production',
        TAG: 'PreviewCrawler_New_1',
        CONCURRENT_REQUESTS: 5,
        CHECK_INTERVAL_SECONDS: 60,
        CONTINUOUS_MODE: true,
        WORKER_INDEX: 0,
        TOTAL_WORKERS: 12
      },
      error_file: './logs/worker-1-error.log',
      out_file: './logs/worker-1-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      wait_ready: true,
      listen_timeout: 10000,
    },

    // ⭐ Worker 2
    {
      name: 'preview-new-2',
      script: './bot.js',
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '256M',
      env: {
        NODE_ENV: 'production',
        TAG: 'PreviewCrawler_New_2',
        CONCURRENT_REQUESTS: 5,
        CHECK_INTERVAL_SECONDS: 60,
        CONTINUOUS_MODE: true,
        WORKER_INDEX: 1,
        TOTAL_WORKERS: 12
      },
      error_file: './logs/worker-2-error.log',
      out_file: './logs/worker-2-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      wait_ready: true,
      listen_timeout: 10000,
    },

    // ⭐ Worker 3
    {
      name: 'preview-new-3',
      script: './bot.js',
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '256M',
      env: {
        NODE_ENV: 'production',
        TAG: 'PreviewCrawler_New_3',
        CONCURRENT_REQUESTS: 5,
        CHECK_INTERVAL_SECONDS: 60,
        CONTINUOUS_MODE: true,
        WORKER_INDEX: 2,
        TOTAL_WORKERS: 12
      },
      error_file: './logs/worker-3-error.log',
      out_file: './logs/worker-3-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      wait_ready: true,
      listen_timeout: 10000,
    },

    // ⭐ Worker 4
    {
      name: 'preview-new-4',
      script: './bot.js',
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '256M',
      env: {
        NODE_ENV: 'production',
        TAG: 'PreviewCrawler_New_4',
        CONCURRENT_REQUESTS: 5,
        CHECK_INTERVAL_SECONDS: 60,
        CONTINUOUS_MODE: true,
        WORKER_INDEX: 3,
        TOTAL_WORKERS: 12
      },
      error_file: './logs/worker-4-error.log',
      out_file: './logs/worker-4-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      wait_ready: true,
      listen_timeout: 10000,
    },

    // ⭐ Worker 5
    {
      name: 'preview-new-5',
      script: './bot.js',
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '256M',
      env: {
        NODE_ENV: 'production',
        TAG: 'PreviewCrawler_New_5',
        CONCURRENT_REQUESTS: 5,
        CHECK_INTERVAL_SECONDS: 60,
        CONTINUOUS_MODE: true,
        WORKER_INDEX: 4,
        TOTAL_WORKERS: 12
      },
      error_file: './logs/worker-5-error.log',
      out_file: './logs/worker-5-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      wait_ready: true,
      listen_timeout: 10000,
    },

    // ⭐ Worker 6
    {
      name: 'preview-new-6',
      script: './bot.js',
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '256M',
      env: {
        NODE_ENV: 'production',
        TAG: 'PreviewCrawler_New_6',
        CONCURRENT_REQUESTS: 5,
        CHECK_INTERVAL_SECONDS: 60,
        CONTINUOUS_MODE: true,
        WORKER_INDEX: 5,
        TOTAL_WORKERS: 12
      },
      error_file: './logs/worker-6-error.log',
      out_file: './logs/worker-6-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      wait_ready: true,
      listen_timeout: 10000,
    },

    // ⭐ Worker 7
    {
      name: 'preview-new-7',
      script: './bot.js',
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '256M',
      env: {
        NODE_ENV: 'production',
        TAG: 'PreviewCrawler_New_7',
        CONCURRENT_REQUESTS: 5,
        CHECK_INTERVAL_SECONDS: 60,
        CONTINUOUS_MODE: true,
        WORKER_INDEX: 6,
        TOTAL_WORKERS: 12
      },
      error_file: './logs/worker-7-error.log',
      out_file: './logs/worker-7-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      wait_ready: true,
      listen_timeout: 10000,
    },

    // ⭐ Worker 8
    {
      name: 'preview-new-8',
      script: './bot.js',
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '256M',
      env: {
        NODE_ENV: 'production',
        TAG: 'PreviewCrawler_New_8',
        CONCURRENT_REQUESTS: 5,
        CHECK_INTERVAL_SECONDS: 60,
        CONTINUOUS_MODE: true,
        WORKER_INDEX: 7,
        TOTAL_WORKERS: 12
      },
      error_file: './logs/worker-8-error.log',
      out_file: './logs/worker-8-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      wait_ready: true,
      listen_timeout: 10000,
    },

    // ⭐ Worker 9
    {
      name: 'preview-new-9',
      script: './bot.js',
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '256M',
      env: {
        NODE_ENV: 'production',
        TAG: 'PreviewCrawler_New_9',
        CONCURRENT_REQUESTS: 5,
        CHECK_INTERVAL_SECONDS: 60,
        CONTINUOUS_MODE: true,
        WORKER_INDEX: 8,
        TOTAL_WORKERS: 12
      },
      error_file: './logs/worker-9-error.log',
      out_file: './logs/worker-9-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      wait_ready: true,
      listen_timeout: 10000,
    },

    // ⭐ Worker 10
    {
      name: 'preview-new-10',
      script: './bot.js',
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '256M',
      env: {
        NODE_ENV: 'production',
        TAG: 'PreviewCrawler_New_10',
        CONCURRENT_REQUESTS: 5,
        CHECK_INTERVAL_SECONDS: 60,
        CONTINUOUS_MODE: true,
        WORKER_INDEX: 9,
        TOTAL_WORKERS: 12
      },
      error_file: './logs/worker-10-error.log',
      out_file: './logs/worker-10-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      wait_ready: true,
      listen_timeout: 10000,
    },

    // ⭐ Worker 11
    {
      name: 'preview-new-11',
      script: './bot.js',
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '256M',
      env: {
        NODE_ENV: 'production',
        TAG: 'PreviewCrawler_New_11',
        CONCURRENT_REQUESTS: 5,
        CHECK_INTERVAL_SECONDS: 60,
        CONTINUOUS_MODE: true,
        WORKER_INDEX: 10,
        TOTAL_WORKERS: 12
      },
      error_file: './logs/worker-11-error.log',
      out_file: './logs/worker-11-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      wait_ready: true,
      listen_timeout: 10000,
    },

    // ⭐ Worker 12
    {
      name: 'preview-new-12',
      script: './bot.js',
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '256M',
      env: {
        NODE_ENV: 'production',
        TAG: 'PreviewCrawler_New_12',
        CONCURRENT_REQUESTS: 5,
        CHECK_INTERVAL_SECONDS: 60,
        CONTINUOUS_MODE: true,
        WORKER_INDEX: 11,
        TOTAL_WORKERS: 12
      },
      error_file: './logs/worker-12-error.log',
      out_file: './logs/worker-12-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      wait_ready: true,
      listen_timeout: 10000,
    }
  ]
};
