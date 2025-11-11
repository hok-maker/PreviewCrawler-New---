/**
 * PreviewCrawler_New_1 - PM2 配置文件
 * 
 * ⭐ 新频道处理器 Worker 1：专门处理从未被 PreviewCrawler 处理过的新频道
 * - 高频检查（每60秒）
 * - 快速补全基础信息
 * - 默认作为 2实例模式的第1个 Worker
 * 
 * 使用方法：
 * 1. 配合 New_2 使用（2实例，推荐）：
 *    - PreviewCrawler_New_1: WORKER_INDEX=0, TOTAL_WORKERS=2
 *    - PreviewCrawler_New_2: WORKER_INDEX=1, TOTAL_WORKERS=2
 * 
 * 2. 扩展到更多实例：修改 TOTAL_WORKERS 并取消注释 Worker 3-5
 * 
 * ⚠️  注意：如果启用多实例，确保所有 Worker 的 TOTAL_WORKERS 保持一致！
 */

module.exports = {
  apps: [
    // ⭐ Worker 1（默认配置：2实例模式）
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
        WORKER_INDEX: 0,      // ⭐ 实例索引（第1个 Worker）
        TOTAL_WORKERS: 2      // ⭐ 总实例数（与 New_2 保持一致）👈 改为 2
      },
      error_file: './logs/worker-1-error.log',
      out_file: './logs/worker-1-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      wait_ready: true,
      listen_timeout: 10000,
    },

    // ⭐ Worker 2（可选，处理21万频道时建议启用）
    // {
    //   name: 'preview-new-2',
    //   script: './bot.js',
    //   cwd: __dirname,
    //   instances: 1,
    //   autorestart: true,
    //   watch: false,
    //   max_memory_restart: '256M',
    //   env: {
    //     NODE_ENV: 'production',
    //     TAG: 'PreviewCrawler_New_2',
    //     CONCURRENT_REQUESTS: 5,
    //     CHECK_INTERVAL_SECONDS: 60,
    //     CONTINUOUS_MODE: true,
    //     WORKER_INDEX: 1,      // ⭐ 实例索引
    //     TOTAL_WORKERS: 3      // ⭐ 总实例数（与其他 Worker 保持一致）
    //   },
    //   error_file: './logs/worker-2-error.log',
    //   out_file: './logs/worker-2-out.log',
    //   log_date_format: 'YYYY-MM-DD HH:mm:ss',
    //   merge_logs: true,
    //   wait_ready: true,
    //   listen_timeout: 10000,
    // },

    // ⭐ Worker 3（可选）
    // {
    //   name: 'preview-new-3',
    //   script: './bot.js',
    //   cwd: __dirname,
    //   instances: 1,
    //   autorestart: true,
    //   watch: false,
    //   max_memory_restart: '256M',
    //   env: {
    //     NODE_ENV: 'production',
    //     TAG: 'PreviewCrawler_New_3',
    //     CONCURRENT_REQUESTS: 5,
    //     CHECK_INTERVAL_SECONDS: 60,
    //     CONTINUOUS_MODE: true,
    //     WORKER_INDEX: 2,      // ⭐ 实例索引
    //     TOTAL_WORKERS: 3      // ⭐ 总实例数
    //   },
    //   error_file: './logs/worker-3-error.log',
    //   out_file: './logs/worker-3-out.log',
    //   log_date_format: 'YYYY-MM-DD HH:mm:ss',
    //   merge_logs: true,
    //   wait_ready: true,
    //   listen_timeout: 10000,
    // },

    // ⭐ Worker 4（可选，5实例模式）
    // {
    //   name: 'preview-new-4',
    //   script: './bot.js',
    //   cwd: __dirname,
    //   instances: 1,
    //   autorestart: true,
    //   watch: false,
    //   max_memory_restart: '256M',
    //   env: {
    //     NODE_ENV: 'production',
    //     TAG: 'PreviewCrawler_New_4',
    //     CONCURRENT_REQUESTS: 5,
    //     CHECK_INTERVAL_SECONDS: 60,
    //     CONTINUOUS_MODE: true,
    //     WORKER_INDEX: 3,      // ⭐ 实例索引
    //     TOTAL_WORKERS: 5      // ⭐ 总实例数
    //   },
    //   error_file: './logs/worker-4-error.log',
    //   out_file: './logs/worker-4-out.log',
    //   log_date_format: 'YYYY-MM-DD HH:mm:ss',
    //   merge_logs: true,
    //   wait_ready: true,
    //   listen_timeout: 10000,
    // },

    // ⭐ Worker 5（可选，5实例模式）
    // {
    //   name: 'preview-new-5',
    //   script: './bot.js',
    //   cwd: __dirname,
    //   instances: 1,
    //   autorestart: true,
    //   watch: false,
    //   max_memory_restart: '256M',
    //   env: {
    //     NODE_ENV: 'production',
    //     TAG: 'PreviewCrawler_New_5',
    //     CONCURRENT_REQUESTS: 5,
    //     CHECK_INTERVAL_SECONDS: 60,
    //     CONTINUOUS_MODE: true,
    //     WORKER_INDEX: 4,      // ⭐ 实例索引
    //     TOTAL_WORKERS: 5      // ⭐ 总实例数
    //   },
    //   error_file: './logs/worker-5-error.log',
    //   out_file: './logs/worker-5-out.log',
    //   log_date_format: 'YYYY-MM-DD HH:mm:ss',
    //   merge_logs: true,
    //   wait_ready: true,
    //   listen_timeout: 10000,
    // }
  ]
};

