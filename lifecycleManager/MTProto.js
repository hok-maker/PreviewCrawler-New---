/**
 * MTProto 独立模块
 * 负责GramJS客户端的创建、会话管理、认证等核心功能
 */

const { TelegramClient, Api } = require('telegram');
const { StringSession } = require('telegram/sessions');
const { readFileSync, writeFileSync, existsSync } = require('fs');

class MTProtoManager {
    constructor(apiId, apiHash, sessionFile = './gramjs-session.txt') {
        this.apiId = parseInt(apiId);
        this.apiHash = apiHash;
        this.sessionFile = sessionFile;
        this.client = null;
        this.savedSession = '';
        
        // 初始化会话
        this.initSession();
    }

    /**
     * 初始化会话
     */
    initSession() {
        if (existsSync(this.sessionFile)) {
            try {
                this.savedSession = readFileSync(this.sessionFile, 'utf8').trim();
                console.log("📁 找到保存的会话文件，将自动登录");
            } catch (error) {
                console.log("⚠️  无法读取会话文件，将重新认证");
                this.savedSession = '';
            }
        } else {
            console.log("📝 未找到会话文件，首次启动需要认证");
        }
    }

    /**
     * 创建GramJS客户端
     */
    createClient() {
        const session = new StringSession(this.savedSession);
        this.client = new TelegramClient(session, this.apiId, this.apiHash, {
            connectionRetries: 5,
        });
        return this.client;
    }

    /**
     * 启动客户端并处理认证
     */
    async startClient() {
        if (!this.client) {
            throw new Error('客户端未创建，请先调用createClient()');
        }

        await this.client.start({
            phoneNumber: async () => {
                console.log("\n📱 首次使用需要认证");
                const readline = require('readline').createInterface({
                    input: process.stdin,
                    output: process.stdout
                });
                return new Promise((resolve) => {
                    readline.question('请输入手机号（包含国家代码，如+8613800138000）: ', (answer) => {
                        readline.close();
                        resolve(answer);
                    });
                });
            },
            password: async () => {
                console.log("🔐 需要两步验证密码");
                const readline = require('readline').createInterface({
                    input: process.stdin,
                    output: process.stdout
                });
                return new Promise((resolve) => {
                    readline.question('请输入两步验证密码: ', (answer) => {
                        readline.close();
                        resolve(answer);
                    });
                });
            },
            phoneCode: async () => {
                console.log("📨 需要验证码");
                const readline = require('readline').createInterface({
                    input: process.stdin,
                    output: process.stdout
                });
                return new Promise((resolve) => {
                    readline.question('请输入验证码: ', (answer) => {
                        readline.close();
                        resolve(answer);
                    });
                });
            },
            onError: (err) => console.log("认证错误:", err),
        });

        return this.client;
    }

    /**
     * 获取用户信息
     */
    async getUserInfo() {
        if (!this.client) {
            throw new Error('客户端未启动');
        }
        return await this.client.getMe();
    }

    /**
     * 保存会话信息
     */
    saveSession() {
        try {
            if (!this.client) {
                console.error("❌ 客户端未初始化，无法保存会话");
                return;
            }

            const sessionString = this.client.session.save();
            if (sessionString && sessionString !== this.savedSession) {
                writeFileSync(this.sessionFile, sessionString);
                console.log("💾 会话已保存到", this.sessionFile);
                console.log("🎉 下次启动将自动登录，无需重新认证！");
                this.savedSession = sessionString;
            }
        } catch (error) {
            console.error("❌ 保存会话失败:", error);
        }
    }

    /**
     * 获取客户端实例
     */
    getClient() {
        return this.client;
    }

    /**
     * 关闭客户端连接
     */
    async disconnect() {
        if (this.client) {
            try {
                await this.client.disconnect();
                console.log("✅ GramJS客户端已断开连接");
            } catch (error) {
                console.error("❌ 断开客户端连接失败:", error);
            }
        }
    }

    /**
     * 删除会话文件
     */
    clearSession() {
        try {
            if (existsSync(this.sessionFile)) {
                const fs = require('fs');
                fs.unlinkSync(this.sessionFile);
                console.log("✅ 会话文件已删除");
            }
            this.savedSession = '';
        } catch (error) {
            console.error("❌ 删除会话文件失败:", error);
        }
    }
}

module.exports = {
    MTProtoManager,
    Api // 导出Api供其他模块使用
};
