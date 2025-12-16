const fs = require('fs');
const path = require('path');

class WeiboScheduler {
  constructor(weiboApi, wechatPush, config) {
    this.weiboApi = weiboApi;
    this.wechatPush = wechatPush;
    this.config = config;
    this.isRunning = false;
    this.intervalId = null;
    this.cookieRefreshId = null;
    this.lastCheckFile = path.join(__dirname, config.storage.lastCheckFile);
    this.retryCount = 0;
    this.maxRetries = config.schedule.maxRetries || 3;
    this.lastCookieRefresh = null;
  }

  /**
   * 启动定时监控
   */
  async start() {
    if (this.isRunning) {
      console.log('监控已在运行中...');
      return;
    }

    console.log('启动微博监控程序...');
    this.isRunning = true;
    
    // 发送启动通知
    await this.wechatPush.sendStartupNotification(this.config);
    
    // 立即执行一次检查
    await this.checkNewWeibos();
    
    // 启动精确定时器
    this.startPreciseTimer();
    
    // 启动每日cookie刷新
    this.startDailyCookieRefresh();
    
    console.log(`定时任务已启动，每 ${this.config.schedule.intervalMinutes} 分钟检查一次`);
    console.log('每日cookie刷新已启动');
  }

  /**
   * 停止定时监控
   */
  stop() {
    if (!this.isRunning) {
      console.log('监控未在运行...');
      return;
    }

    console.log('停止微博监控程序...');
    this.isRunning = false;
    
    if (this.intervalId) {
      clearTimeout(this.intervalId);
      this.intervalId = null;
    }
    
    if (this.cookieRefreshId) {
      clearTimeout(this.cookieRefreshId);
      this.cookieRefreshId = null;
    }
    
    console.log('监控程序已停止');
  }

  /**
   * 检查新微博
   */
  async checkNewWeibos() {
    try {
      console.log(`\n=== ${new Date().toLocaleString('zh-CN')} 开始检查新微博 ===`);
      
      // 获取上次检查的时间和最新微博ID
      const lastCheck = this.loadLastCheck();
      
      // 获取最新微博列表
      const result = await this.weiboApi.getWeiboList(1, '');
      if (!result.success) {
        await this.handleApiError(result);
        return;
      }

      const weiboList = result.list || [];
      
      if (weiboList.length === 0) {
        console.log('没有获取到微博数据');
        return;
      }

      // 筛选新微博
      const newWeibos = this.filterNewWeibos(weiboList, lastCheck);
      
      if (newWeibos.length === 0) {
        console.log('没有发现新微博');
        this.retryCount = 0; // 重置重试计数
        return;
      }

      console.log(`发现 ${newWeibos.length} 条新微博`);
      
      // 处理新微博
      await this.processNewWeibos(newWeibos);
      
      // 更新最后检查记录
      this.saveLastCheck({
        lastCheckTime: new Date().toISOString(),
        latestWeiboId: weiboList[0].id,
        latestWeiboTime: weiboList[0].created_at
      });
      
      this.retryCount = 0; // 重置重试计数
      console.log('=== 检查完成 ===\n');
      
    } catch (error) {
      console.error('检查新微博时出错:', error);
      await this.handleError('check_weibos_error', error.message, { stack: error.stack });
    }
  }

  /**
   * 筛选新微博
   * @param {Array} weiboList 微博列表
   * @param {Object} lastCheck 上次检查记录
   * @returns {Array} 新微博列表
   */
  filterNewWeibos(weiboList, lastCheck) {
    if (!lastCheck.latestWeiboId) {
      // 首次运行，只处理最新的一条微博
      return weiboList.slice(0, 1);
    }

    const newWeibos = [];
    
    for (const weibo of weiboList) {
      // 如果遇到上次检查的最新微博，停止筛选
      if (weibo.id === lastCheck.latestWeiboId) {
        break;
      }
      
      // 检查微博发布时间，只处理最近的微博
      const weiboTime = new Date(weibo.created_at);
      const lastCheckTime = new Date(lastCheck.lastCheckTime || 0);
      
      if (weiboTime > lastCheckTime) {
        newWeibos.push(weibo);
      }
    }
    
    return newWeibos;
  }

  /**
   * 处理新微博
   * @param {Array} newWeibos 新微博列表
   */
  async processNewWeibos(newWeibos) {
    for (const weibo of newWeibos) {
      try {
        console.log(`处理新微博: ${weibo.id}`);
        
        // 发送新微博通知
        const notifyResult = await this.wechatPush.sendNewWeiboNotification(weibo);
        if (!notifyResult.success) {
          console.log('发送新微博通知失败:', notifyResult.message);
        }
        
        // 自动点赞
        const likeResult = await this.weiboApi.likeWeibo(weibo.id);
        
        if (likeResult.success) {
          console.log(`✓ 自动点赞成功: ${weibo.id}`);
        } else {
          console.log(`✗ 自动点赞失败: ${likeResult.message}`);
          
          // 如果遇到Cookie问题，尝试刷新
          if (likeResult.error === 'visitor_required' || likeResult.error === 'cookie_refresh_required' || likeResult.error === 'cookie_expired') {
            await this.handleCookieRefresh();
          }
        }
        
        // 延迟避免请求过快
        await this.sleep(2000);
        
      } catch (error) {
        console.error(`处理微博 ${weibo.id} 时出错:`, error);
      }
    }
  }

  /**
   * 处理API错误
   * @param {Object} result API结果
   */
  async handleApiError(result) {
    console.log('API调用失败:', result.message);
    
    if (result.error === 'visitor_required') {
      await this.handleCookieRefresh();
    } else if (result.error === 'cookie_refresh_required') {
      console.log('检测到ok=-100，尝试刷新Cookie...');
      await this.handleCookieRefresh();
    } else if (result.error === 'cookie_expired') {
      console.log('检测到Cookie过期，尝试刷新Cookie...');
      await this.handleCookieRefresh();
    } else if (result.error === 'network_error') {
      console.log('网络错误，可能是Cookie失效导致，尝试刷新Cookie...');
      await this.handleCookieRefresh();
      this.retryCount = 0; // 重置计数
    } else {
      console.log(`API调用失败，正在发送企业微信通知...`);
      // 所有API错误都立即发送通知
      const pushResult = await this.wechatPush.sendErrorNotification(
        result.error || 'api_error',
        `获取微博列表失败: ${result.message}`,
        { error: result.error, timestamp: new Date().toLocaleString('zh-CN') }
      );
      console.log('企业微信推送结果:', pushResult);
      this.retryCount = 0; // 重置计数
    }
  }

  /**
   * 处理Cookie刷新（ok=-100的情况）
   * 使用 reLogin 方式刷新
   */
  async handleCookieRefresh() {
    console.log('尝试通过reLogin方式刷新Cookie...');
    
    const refreshResult = await this.weiboApi.refreshCookieByReLogin();
    
    if (refreshResult.success) {
      console.log('Cookie刷新成功 (reLogin)');
      
      // 同步内存中的配置（weiboApi.refreshCookieByReLogin已更新并保存配置）
      this.config.weibo.cookie = refreshResult.cookie;
      this.config.weibo.xsrfToken = this.weiboApi.config.weibo.xsrfToken;
      if (refreshResult.ALC) {
        this.config.weibo.alc = refreshResult.ALC;
      }
      
      // 再次持久化，确保外层配置同步
      await this.saveConfigToFile();
      
      // 发送Cookie刷新成功通知
      await this.wechatPush.sendText(
        `🔄 Cookie自动刷新成功 (reLogin)\n\n时间：${new Date().toLocaleString('zh-CN')}\n\n通过reLogin方式刷新Cookie成功，程序继续运行`
      );
      
      this.retryCount = 0; // 重置重试计数
      
    } else {
      console.log('Cookie刷新失败:', refreshResult.message);
      
      // 通知人工介入
      await this.wechatPush.sendCookieExpiredNotification();
    }
  }

  /**
   * 处理错误
   * @param {string} errorType 错误类型
   * @param {string} errorMessage 错误消息
   * @param {Object} errorDetails 错误详情
   */
  async handleError(errorType, errorMessage, errorDetails = {}) {
    this.retryCount++;
    
    if (this.retryCount >= this.maxRetries) {
      await this.wechatPush.sendErrorNotification(errorType, errorMessage, {
        ...errorDetails,
        retryCount: this.retryCount,
        time: new Date().toISOString()
      });
      this.retryCount = 0;
    }
  }

  /**
   * 加载上次检查记录
   * @returns {Object} 上次检查记录
   */
  loadLastCheck() {
    try {
      if (fs.existsSync(this.lastCheckFile)) {
        const data = fs.readFileSync(this.lastCheckFile, 'utf8');
        return JSON.parse(data);
      }
    } catch (error) {
      console.log('读取上次检查记录失败:', error.message);
    }
    
    return {
      lastCheckTime: null,
      latestWeiboId: null,
      latestWeiboTime: null
    };
  }

  /**
   * 保存上次检查记录
   * @param {Object} checkData 检查数据
   */
  saveLastCheck(checkData) {
    try {
      fs.writeFileSync(this.lastCheckFile, JSON.stringify(checkData, null, 2), 'utf8');
    } catch (error) {
      console.error('保存上次检查记录失败:', error);
    }
  }

  /**
   * 手动执行一次完整的微博检查和点赞
   * @param {number} maxPages 最大页数
   */
  async runFullCheck(maxPages = 5) {
    try {
      console.log('开始执行完整微博检查和点赞...');
      
      // 获取所有微博
      const allWeibos = await this.weiboApi.getAllWeibos(maxPages);
      
      if (allWeibos.length === 0) {
        console.log('没有获取到微博数据');
        return;
      }
      
      // 批量点赞
      const results = await this.weiboApi.batchLikeWeibos(allWeibos, 2000);
      
      // 发送结果通知
      await this.wechatPush.sendBatchLikeResult(results, allWeibos.length);
      
      console.log('完整检查和点赞完成');
      
    } catch (error) {
      console.error('执行完整检查时出错:', error);
      await this.handleError('full_check_error', error.message, { stack: error.stack });
    }
  }

  /**
   * 保存配置到文件
   */
  async saveConfigToFile() {
    try {
      const configPath = path.join(__dirname, 'config.json');
      const configData = JSON.stringify(this.config, null, 2);
      fs.writeFileSync(configPath, configData, 'utf8');
      console.log('配置文件已更新');
    } catch (error) {
      console.error('保存配置文件失败:', error);
    }
  }

  /**
   * 获取运行状态
   * @returns {Object} 运行状态
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      intervalMinutes: this.config.schedule.intervalMinutes,
      retryCount: this.retryCount,
      maxRetries: this.maxRetries,
      lastCheck: this.loadLastCheck(),
      lastCookieRefresh: this.lastCookieRefresh ? this.lastCookieRefresh.toLocaleString('zh-CN') : '未刷新',
      cookieRefreshEnabled: this.cookieRefreshId !== null
    };
  }

  /**
   * 启动精确定时器
   */
  startPreciseTimer() {
    const scheduleNext = () => {
      if (!this.isRunning) return;
      
      const now = new Date();
      const intervalMs = this.config.schedule.intervalMinutes * 60 * 1000;
      
      // 计算到下一个整点分钟的时间
      const nextMinute = new Date(now);
      nextMinute.setSeconds(0, 0);
      nextMinute.setMinutes(nextMinute.getMinutes() + this.config.schedule.intervalMinutes);
      
      const delay = nextMinute.getTime() - now.getTime();
      
      this.intervalId = setTimeout(async () => {
        await this.checkNewWeibos();
        scheduleNext(); // 递归调度下一次
      }, delay);
    };
    
    scheduleNext();
  }

  /**
   * 启动每日cookie刷新
   */
  startDailyCookieRefresh() {
    const scheduleNextRefresh = () => {
      if (!this.isRunning) return;
      
      const now = new Date();
      const nextRefresh = new Date(now);
      nextRefresh.setHours(23, 0, 0, 0); // 设置为今天晚上23点
      
      // 如果当前时间已经过了今天的23点，则设置为明天的23点
      if (nextRefresh.getTime() <= now.getTime()) {
        nextRefresh.setDate(nextRefresh.getDate() + 1);
      }
      
      const delay = nextRefresh.getTime() - now.getTime();
      
      console.log(`Cookie刷新计划时间: ${nextRefresh.toLocaleString('zh-CN')}`);
      console.log(`距离下次刷新还有: ${Math.round(delay / 1000 / 60)} 分钟`);
      
      this.cookieRefreshId = setTimeout(async () => {
        await this.performDailyCookieRefresh();
        scheduleNextRefresh(); // 递归调度下一次
      }, delay);
    };
    
    scheduleNextRefresh();
  }

  /**
   * 执行每日cookie刷新 (使用 reLogin 方式)
   */
  async performDailyCookieRefresh() {
    try {
      console.log('\n=== 开始每日Cookie刷新 (reLogin方式) ===');
      
      const refreshResult = await this.weiboApi.refreshCookieByReLogin();
      
      if (refreshResult.success) {
        // 与WeiboApi保持同步并保存
        this.config.weibo.cookie = refreshResult.cookie;
        this.config.weibo.xsrfToken = this.weiboApi.config.weibo.xsrfToken;
        if (refreshResult.ALC) {
          this.config.weibo.alc = refreshResult.ALC;
        }
        await this.saveConfigToFile();
        
        this.lastCookieRefresh = new Date();
        
        console.log('每日Cookie刷新成功 (reLogin)');
        
        // 发送成功通知
        await this.wechatPush.sendMessage(
          '🔄 Cookie刷新成功 (reLogin)',
          `✅ 每日Cookie刷新已完成\n` +
          `⏰ 刷新时间：${new Date().toLocaleString('zh-CN')}\n` +
          `🍪 新SUB已更新\n` +
          `🔑 ALF/ALC/WBPSESS已同步更新`
        );
        
      } else {
        console.log('每日Cookie刷新失败:', refreshResult.message);
        
        // 发送失败通知
        await this.wechatPush.sendMessage(
          '⚠️ Cookie刷新失败',
          `❌ 每日Cookie刷新失败\n` +
          `⏰ 尝试时间：${new Date().toLocaleString('zh-CN')}\n` +
          `💡 原因：${refreshResult.message}\n` +
          `🔧 可能需要手动更新ALC`
        );
      }
      
    } catch (error) {
      console.error('每日Cookie刷新异常:', error);
      console.log('Cookie刷新异常，但程序继续运行');
      
      // 发送异常通知
      await this.wechatPush.sendMessage(
        '💥 Cookie刷新异常',
        `⚠️ 每日Cookie刷新发生异常\n` +
        `⏰ 异常时间：${new Date().toLocaleString('zh-CN')}\n` +
        `💥 异常信息：${error.message}\n` +
        `✅ 程序继续正常运行`
      );
    }
  }

  /**
   * 延迟函数
   * @param {number} ms 毫秒数
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

module.exports = WeiboScheduler;
