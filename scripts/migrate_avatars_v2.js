/**
 * 🚀 头像迁移脚本 V3 (压缩优化版)
 * 
 * 功能：
 * 1. 扫描本地头像目录
 * 2. 使用 sharp 压缩图片 (160x160, WebP, Q70)
 * 3. 上传到 Cloudflare R2 (key: avatars/{username}_{hash}.webp)
 * 4. 更新 MongoDB 数据库 (avatar: https://cdn.../avatars/...)
 * 
 * 运行前准备：
 * npm install sharp @aws-sdk/client-s3 mongodb dotenv
 */

const fs = require('fs').promises;
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') }); // 强制使用绝对路径加载 .env

const { MongoClient } = require('mongodb');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const sharp = require('sharp');

// 调试凭证（安全打印）
const ak = process.env.R2_ACCESS_KEY_ID || '';
const sk = process.env.R2_SECRET_ACCESS_KEY || '';
console.log('🔑 R2 Credentials Check:');
console.log(`   Access Key: ${ak ? ak.substring(0, 5) + '...' : '❌ MISSING'}`);
console.log(`   Secret Key: ${sk ? sk.substring(0, 5) + '...' : '❌ MISSING'}`);
console.log(`   Bucket: ${process.env.R2_BUCKET_NAME}`);

if (!ak || !sk) {
    console.error('❌ 错误: .env 文件未加载或缺少 R2 凭证！');
    process.exit(1);
}

// 尝试导入磁盘配置（处理相对路径）
let diskConfig;
try {
    // 路径修正：
    // 脚本位置: /Volumes/.990Pro_macbook/Cursor工作区/996007工作区/PreviewCrawler_New/scripts/migrate_avatars_v2.js
    // 目标位置: /Volumes/.990Pro_macbook/.路径配置/disk_config.js
    // 相对路径: ../../../../../.路径配置/disk_config.js (对的，但可能因为符号链接或 workspace root 问题)
    
    // 尝试绝对路径（最稳）
    diskConfig = require('/Volumes/.990Pro_macbook/.路径配置/disk_config.js');
} catch (e) {
    try {
        // 备选：尝试相对路径
        diskConfig = require('../../../../../.路径配置/disk_config.js');
    } catch (e2) {
        console.error('❌ 无法加载磁盘配置文件，请检查路径:', e.message);
        process.exit(1);
    }
}

// 配置
const CONFIG = {
    mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017',
    dbName: process.env.DB_NAME || '06_DB_crawler',
    
    // R2 配置
    r2: {
        region: 'auto',
        endpoint: process.env.R2_ENDPOINT,
        credentials: {
            accessKeyId: process.env.R2_ACCESS_KEY_ID,
            secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
        },
        bucket: process.env.R2_BUCKET_NAME || 'misskey-domi',
        publicDomain: process.env.R2_PUBLIC_DOMAIN || 'https://cdn.domi.love',
    },
    
    // 压缩配置
    image: {
        width: 160,
        height: 160,
        quality: 70,
        format: 'webp'
    },
    
    batchSize: 50, // 并发处理数量
    localDir: diskConfig.TG_CHANNEL_AVATARS
};

// 初始化客户端
const s3Client = new S3Client(CONFIG.r2);
const mongoClient = new MongoClient(CONFIG.mongoUri);

// 统计
const stats = {
    total: 0,
    processed: 0,
    skipped: 0,
    failed: 0,
    uploaded: 0,
    dbUpdated: 0,
    bytesSaved: 0
};

async function processFile(filename, db) {
    const filePath = path.join(CONFIG.localDir, filename);
    
    try {
        // 1. 检查是否是图片
        if (!/\.(jpg|jpeg|png|gif|webp)$/i.test(filename)) {
            stats.skipped++;
            return;
        }

        // 2. 读取并压缩
        const originalBuffer = await fs.readFile(filePath);
        const originalSize = originalBuffer.length;
        
        const processedBuffer = await sharp(originalBuffer)
            .resize(CONFIG.image.width, CONFIG.image.height, { fit: 'cover' })
            .webp({ quality: CONFIG.image.quality })
            .toBuffer();
            
        const processedSize = processedBuffer.length;
        
        // 3. 生成新文件名 (保持 username_hash 结构，但后缀改为 .webp)
        const nameWithoutExt = path.parse(filename).name; // e.g. durov_abc123
        const newFilename = `${nameWithoutExt}.webp`;
        const r2Key = `avatars/${newFilename}`;
        const publicUrl = `${CONFIG.r2.publicDomain}/${r2Key}`;

        // 4. 上传到 R2
        await s3Client.send(new PutObjectCommand({
            Bucket: CONFIG.r2.bucket,
            Key: r2Key,
            Body: processedBuffer,
            ContentType: 'image/webp',
            ACL: 'public-read',
            CacheControl: 'public, max-age=31536000' // 1年缓存
        }));
        
        stats.uploaded++;
        stats.bytesSaved += (originalSize - processedSize);

        // 5. 更新数据库
        // 查找所有使用旧文件名的记录（可能有多个？）通常是一个
        const result = await db.collection('channels').updateMany(
            { avatar: filename }, // 查找旧文件名
            { 
                $set: { 
                    avatar: publicUrl,
                    'dataSources.previewPage.hasAvatar': true
                } 
            }
        );

        if (result.modifiedCount > 0) {
            stats.dbUpdated += result.modifiedCount;
            // console.log(`✅ [${stats.processed}] ${filename} -> R2 (Saved ${Math.round((1 - processedSize/originalSize)*100)}%)`);
        } else {
            // 数据库里没找到这个文件名的记录？可能是僵尸文件
            // console.log(`⚠️ [${stats.processed}] Uploaded but DB not match: ${filename}`);
        }

    } catch (error) {
        console.error(`❌ Error processing ${filename}:`, error.message);
        stats.failed++;
    } finally {
        stats.processed++;
        if (stats.processed % 100 === 0) {
            printProgress();
        }
    }
}

function printProgress() {
    const percent = stats.total > 0 ? Math.round(stats.processed / stats.total * 100) : 0;
    const savedMB = Math.round(stats.bytesSaved / 1024 / 1024);
    console.log(`📊 Progress: ${stats.processed}/${stats.total} (${percent}%) | Uploaded: ${stats.uploaded} | DB Updated: ${stats.dbUpdated} | Failed: ${stats.failed} | Space Saved: ~${savedMB} MB`);
}

async function main() {
    console.log('🚀 开始迁移头像到 R2 (压缩版)...');
    console.log('📂 本地目录:', CONFIG.localDir);
    console.log('🗄️  数据库:', CONFIG.dbName);
    console.log('☁️  R2 Bucket:', CONFIG.r2.bucket);
    
    try {
        await mongoClient.connect();
        const db = mongoClient.db(CONFIG.dbName);
        console.log('✅ 数据库已连接');

        // 读取文件列表
        console.log('📂 正在扫描本地文件...');
        const files = await fs.readdir(CONFIG.localDir);
        stats.total = files.length;
        console.log(`📝 发现 ${stats.total} 个文件`);

        // 批量处理
        console.log(`🔄 开始处理 (并发: ${CONFIG.batchSize})...`);
        
        for (let i = 0; i < files.length; i += CONFIG.batchSize) {
            const batch = files.slice(i, i + CONFIG.batchSize);
            await Promise.all(batch.map(file => processFile(file, db)));
        }

        console.log('\n🎉 迁移完成!');
        printProgress();

    } catch (error) {
        console.error('❌ 致命错误:', error);
    } finally {
        await mongoClient.close();
    }
}

main();
