const db = require('../models/db');
const { SuperTopicApi, WechatPush, EmailPush } = require('@idol-tracker/crawler');

class CheckinService {
  constructor() {
    this.wechatConfig = {
      wechat: {
        webhookUrl: 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send',
        webhookKey: process.env.WECHAT_WEBHOOK_KEY || ''
      }
    };

    if (this.wechatConfig.wechat.webhookKey) {
      this.wechatPush = new WechatPush(this.wechatConfig);
    }

    this.emailPush = new EmailPush();
  }

  /**
   * 绑定用户微博账号
   */
  async bindWeibo(userId, weiboUid, weiboName, cookie, xsrfToken) {
    const result = await db.query(
      `INSERT INTO user_weibo_bindings (user_id, weibo_uid, weibo_name, cookie, xsrf_token)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id)
       DO UPDATE SET weibo_uid = $2, weibo_name = $3, cookie = $4, xsrf_token = $5, updated_at = NOW()
       RETURNING *`,
      [userId, weiboUid, weiboName, cookie, xsrfToken]
    );
    return result.rows[0];
  }

  /**
   * 获取用户绑定信息
   */
  async getBinding(userId) {
    const result = await db.query(
      'SELECT * FROM user_weibo_bindings WHERE user_id = $1',
      [userId]
    );
    return result.rows[0];
  }

  /**
   * 执行用户签到
   */
  async doCheckin(userId) {
    const binding = await this.getBinding(userId);

    if (!binding) {
      return { success: false, message: '请先绑定微博账号' };
    }

    const api = new SuperTopicApi(binding.cookie, binding.xsrf_token);
    const result = await api.checkinAll(binding.weibo_uid);

    if (!result.success) {
      return result;
    }

    // 保存签到记录
    const today = new Date().toISOString().split('T')[0];
    for (const detail of result.results.details) {
      try {
        await db.query(
          `INSERT INTO checkin_records (user_id, topic_id, topic_title, checkin_date, status, message)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (user_id, topic_id, checkin_date) DO NOTHING`,
          [userId, detail.title, detail.title, today, detail.status, detail.message]
        );
      } catch (err) {
        console.error('保存签到记录失败:', err.message);
      }
    }

    // 推送签到结果
    if (result.results.success > 0) {
      await this.pushCheckinResult(userId, result.results);
    }

    return result;
  }

  /**
   * 获取用户签到记录
   */
  async getCheckinHistory(userId, days = 7) {
    const result = await db.query(
      `SELECT checkin_date, COUNT(*) as count,
              SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) as success_count
       FROM checkin_records
       WHERE user_id = $1 AND checkin_date >= CURRENT_DATE - $2
       GROUP BY checkin_date
       ORDER BY checkin_date DESC`,
      [userId, days]
    );
    return result.rows;
  }

  /**
   * 获取今日签到状态
   */
  async getTodayStatus(userId) {
    const result = await db.query(
      `SELECT * FROM checkin_records
       WHERE user_id = $1 AND checkin_date = CURRENT_DATE`,
      [userId]
    );
    return result.rows;
  }

  /**
   * 推送签到结果
   */
  async pushCheckinResult(userId, results) {
    const message = `✅ 超话签到完成\n\n` +
      `📊 签到统计：\n` +
      `  总数：${results.total}\n` +
      `  成功：${results.success}\n` +
      `  已签：${results.alreadyCheckin}\n` +
      `  失败：${results.failed}\n\n` +
      `⏰ ${new Date().toLocaleString('zh-CN')}`;

    // WeChat push (global)
    if (this.wechatPush) {
      try {
        await this.wechatPush.sendText(message);
      } catch (err) {
        console.error('推送签到结果失败:', err.message);
      }
    }

    // Email push (per user)
    if (this.emailPush.transporter) {
      try {
        const res = await db.query(
          `SELECT email FROM users
           WHERE id = $1 AND email IS NOT NULL AND email <> ''
             AND EXISTS (
               SELECT 1 FROM subscriptions s
               WHERE s.user_id = $1 AND (s.notify_channels ->> 'email')::boolean = true
             )`,
          [userId]
        );
        if (res.rows.length > 0) {
          await this.emailPush.sendCheckinResult(res.rows[0].email, results);
        }
      } catch (err) {
        console.error('Email推送签到结果失败:', err.message);
      }
    }
  }

  /**
   * 定时任务：为所有绑定用户执行签到
   */
  async runScheduledCheckin() {
    console.log('[Checkin] Starting scheduled checkin...');

    const result = await db.query('SELECT * FROM user_weibo_bindings');
    const bindings = result.rows;

    console.log(`[Checkin] Found ${bindings.length} users to checkin`);

    for (const binding of bindings) {
      try {
        console.log(`[Checkin] Processing user ${binding.user_id}...`);
        const checkinResult = await this.doCheckin(binding.user_id);
        console.log(`[Checkin] User ${binding.user_id}: ${JSON.stringify(checkinResult.results || {})}`);

        // 间隔避免请求过快
        await new Promise(r => setTimeout(r, 5000));
      } catch (err) {
        console.error(`[Checkin] Error for user ${binding.user_id}:`, err.message);
      }
    }

    console.log('[Checkin] Scheduled checkin completed');
  }
}

module.exports = new CheckinService();
