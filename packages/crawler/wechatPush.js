const fetch = require('node-fetch');

class WechatPush {
  constructor(config) {
    this.config = config;
    this.webhookUrl = `${config.wechat.webhookUrl}?key=${config.wechat.webhookKey}`;
    console.log('企业微信Webhook URL:', this.webhookUrl);
  }

  /**
   * 发送文本消息
   * @param {string} content 消息内容
   * @param {Array} mentionedList 提醒用户列表（可选）
   * @returns {Promise<Object>} 发送结果
   */
  async sendText(content, mentionedList = []) {
    const data = {
      msgtype: 'text',
      text: {
        content: content,
        mentioned_list: mentionedList
      }
    };

    return await this.sendMessage(data);
  }

  /**
   * 发送Markdown消息
   * @param {string} content Markdown内容
   * @returns {Promise<Object>} 发送结果
   */
  async sendMarkdown(content) {
    // 转换为纯文本格式
    const plainText = content
      .replace(/\*\*(.*?)\*\*/g, '$1')  // 移除粗体标记
      .replace(/\*(.*?)\*/g, '$1')     // 移除斜体标记
      .replace(/`(.*?)`/g, '$1')      // 移除代码标记
      .replace(/#{1,6}\s*/g, '')      // 移除标题标记
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'); // 移除链接格式，保留文本
    
    const data = {
      msgtype: 'text',
      text: {
        content: plainText
      }
    };

    return await this.sendMessage(data);
  }

  /**
   * 发送图文消息
   * @param {Array} articles 图文列表
   * @returns {Promise<Object>} 发送结果
   */
  async sendNews(articles) {
    const data = {
      msgtype: 'news',
      news: {
        articles: articles
      }
    };

    return await this.sendMessage(data);
  }

  /**
   * 发送新微博通知
   * @param {Object} weibo 微博对象
   * @returns {Promise<Object>} 发送结果
   */
  async notifyNewWeibo(weibo) {
    const time = new Date(weibo.created_at).toLocaleString('zh-CN');
    const content = weibo.text_raw || weibo.text || '';
    const shortContent = content.length > 100 ? content.substring(0, 100) + '...' : content;
    
    const textContent = `🎉 发现新微博动态\n\n` +
      `发布时间：${time}\n\n` +
      `微博内容：\n${shortContent}\n\n` +
      `微博ID：${weibo.id}\n\n` +
      `互动数据：\n` +
      `👍 点赞：${weibo.attitudes_count || 0}\n` +
      `💬 评论：${weibo.comments_count || 0}\n` +
      `🔄 转发：${weibo.reposts_count || 0}\n\n` +
      `系统已自动点赞 ❤️`;

    return await this.sendText(textContent);
  }

  /**
   * 发送新微博通知（别名方法）
   * @param {Object} weibo 微博对象
   * @returns {Promise<Object>} 发送结果
   */
  async sendNewWeiboNotification(weibo) {
    return await this.notifyNewWeibo(weibo);
  }

  /**
   * 发送批量点赞结果通知
   * @param {Object} results 点赞结果
   * @param {number} totalWeibos 总微博数
   * @returns {Promise<Object>} 发送结果
   */
  async sendBatchLikeResult(results, totalWeibos) {
    const successRate = ((results.success / results.total) * 100).toFixed(1);
    
    let textContent = `📊 批量点赞完成报告\n\n` +
      `执行时间：${new Date().toLocaleString('zh-CN')}\n\n` +
      `统计数据：\n` +
      `📝 发现微博：${totalWeibos} 条\n` +
      `🎯 尝试点赞：${results.total} 条\n` +
      `✅ 成功点赞：${results.success} 条\n` +
      `❌ 失败点赞：${results.failed} 条\n` +
      `📈 成功率：${successRate}%\n\n`;

    if (results.errors.length > 0) {
      textContent += `错误详情：\n`;
      results.errors.slice(0, 5).forEach((error, index) => {
        textContent += `${index + 1}. ${error.message}\n`;
      });
      
      if (results.errors.length > 5) {
        textContent += `... 还有 ${results.errors.length - 5} 个错误\n`;
      }
    }

    return await this.sendText(textContent);
  }

  /**
   * 发送Cookie过期通知
   * @returns {Promise<Object>} 发送结果
   */
  async sendCookieExpiredNotification() {
    const textContent = `⚠️ Cookie过期提醒\n\n` +
      `时间：${new Date().toLocaleString('zh-CN')}\n\n` +
      `问题：微博Cookie已过期或遇到访客机制\n\n` +
      `解决方案：\n` +
      `1. 重新登录微博获取新的Cookie\n` +
      `2. 更新config.json中的cookie和xsrfToken字段\n` +
      `3. 重启程序\n\n` +
      `🔧 请及时更新Cookie以确保程序正常运行`;

    return await this.sendText(textContent);
  }

  /**
   * 发送程序启动通知
   * @param {Object} config 配置信息
   * @returns {Promise<Object>} 发送结果
   */
  async sendStartupNotification(config) {
    const textContent = `🚀 微博监控程序启动\n\n` +
      `启动时间：${new Date().toLocaleString('zh-CN')}\n\n` +
      `监控配置：\n` +
      `👤 目标用户：${config.weibo.uid}\n` +
      `⏰ 检查间隔：${config.schedule.intervalMinutes} 分钟\n` +
      `🔄 最大重试：${config.schedule.maxRetries} 次\n\n` +
      `🎯 程序已开始监控微博动态，发现新内容将自动点赞并推送通知`;

    return await this.sendText(textContent);
  }

  /**
   * 发送错误通知
   * @param {string} errorType 错误类型
   * @param {string} errorMessage 错误消息
   * @param {Object} errorDetails 错误详情（可选）
   * @returns {Promise<Object>} 发送结果
   */
  async sendErrorNotification(errorType, errorMessage, errorDetails = {}) {
    let textContent = `❌ 程序错误通知\n\n` +
      `时间：${new Date().toLocaleString('zh-CN')}\n\n` +
      `错误类型：${errorType}\n\n` +
      `错误信息：${errorMessage}\n\n`;

    if (Object.keys(errorDetails).length > 0) {
      textContent += `错误详情：\n`;
      Object.entries(errorDetails).forEach(([key, value]) => {
        textContent += `${key}: ${value}\n`;
      });
      textContent += `\n`;
    }

    textContent += `🔧 请检查程序状态并及时处理`;

    return await this.sendText(textContent);
  }

  /**
   * 发送消息的通用方法
   * @param {Object} data 消息数据
   * @returns {Promise<Object>} 发送结果
   */
  async sendMessage(data) {
    try {
      const response = await fetch(this.webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      });

      const result = await response.json();
      
      if (result.errcode === 0) {
        return {
          success: true,
          message: '消息发送成功'
        };
      } else {
        return {
          success: false,
          error: 'send_failed',
          message: result.errmsg || '消息发送失败',
          errcode: result.errcode
        };
      }
    } catch (error) {
      console.error('发送企业微信消息出错:', error);
      return {
        success: false,
        error: 'network_error',
        message: error.message
      };
    }
  }

  /**
   * 测试webhook连接
   * @returns {Promise<Object>} 测试结果
   */
  async testConnection() {
    const testMessage = `🔧 微博监控程序连接测试\n\n时间：${new Date().toLocaleString('zh-CN')}`;
    return await this.sendText(testMessage);
  }
}

module.exports = WechatPush;