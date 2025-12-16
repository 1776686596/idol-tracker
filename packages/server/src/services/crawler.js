const db = require('../models/db');
const { WeiboApi, WechatPush, EmailPush } = require('@idol-tracker/crawler');

class CrawlerService {
  constructor() {
    this.config = {
      weibo: {
        uid: '', // will be set per idol
        cookie: process.env.WEIBO_COOKIE || '',
        xsrfToken: process.env.WEIBO_XSRF_TOKEN || '',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'application/json, text/plain, */*',
          'Accept-Language': 'zh-CN,zh;q=0.9',
          'Referer': 'https://weibo.com/'
        }
      },
      wechat: {
        webhookUrl: 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send',
        webhookKey: process.env.WECHAT_WEBHOOK_KEY || ''
      }
    };

    // Initialize WechatPush if configured
    if (this.config.wechat.webhookKey) {
      this.wechatPush = new WechatPush(this.config);
      console.log('[Crawler] WeChat push enabled');
    } else {
      console.log('[Crawler] WeChat push disabled (no WECHAT_WEBHOOK_KEY)');
    }

    // Initialize EmailPush (SMTP config via env)
    this.emailPush = new EmailPush();
  }

  async fetchIdolWeibos(idol) {
    console.log(`[Crawler] Fetching weibos for ${idol.name} (${idol.weibo_uid})`);

    const config = {
      ...this.config,
      weibo: {
        ...this.config.weibo,
        uid: idol.weibo_uid
      }
    };

    const api = new WeiboApi(config);
    const result = await api.getWeiboList(1);

    if (!result.success) {
      console.error(`[Crawler] Failed to fetch weibos for ${idol.name}:`, result.message);
      return [];
    }

    return result.list || [];
  }

  async saveWeibos(idol, weibos) {
    let saved = 0;
    const newWeibos = [];

    // Check if this idol has any existing posts (first-time import detection)
    const existingPosts = await db.query(
      'SELECT COUNT(*) as count FROM weibo_posts WHERE idol_id = $1',
      [idol.id]
    );
    const isFirstImport = parseInt(existingPosts.rows[0].count) === 0;

    if (isFirstImport) {
      console.log(`[Crawler] First import for ${idol.name}, saving silently (no notifications)`);
    }

    for (const weibo of weibos) {
      try {
        // Check if already exists
        const existing = await db.query(
          'SELECT id FROM weibo_posts WHERE weibo_id = $1',
          [weibo.idstr || weibo.id]
        );

        if (existing.rows.length > 0) continue;

        // Extract images
        const images = [];
        if (weibo.pic_ids && weibo.pic_infos) {
          for (const picId of weibo.pic_ids) {
            const picInfo = weibo.pic_infos[picId];
            if (picInfo?.large?.url) {
              images.push(picInfo.large.url);
            }
          }
        }

        // Insert
        await db.query(
          `INSERT INTO weibo_posts (weibo_id, idol_id, content, images, created_at)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (weibo_id) DO NOTHING`,
          [
            weibo.idstr || weibo.id,
            idol.id,
            weibo.text_raw || weibo.text || '',
            JSON.stringify(images),
            weibo.created_at ? new Date(weibo.created_at) : new Date()
          ]
        );
        saved++;

        // Only collect for notification if NOT first import
        if (!isFirstImport) {
          newWeibos.push({ ...weibo, idol_name: idol.name });
        }
      } catch (err) {
        console.error(`[Crawler] Error saving weibo ${weibo.id}:`, err.message);
      }
    }

    // Push notifications only for truly new weibos (not first import)
    if (newWeibos.length > 0) {
      // Get email subscribers for this idol
      let emailRecipients = [];
      if (this.emailPush.transporter) {
        try {
          const res = await db.query(
            `SELECT u.email FROM subscriptions s
             JOIN users u ON u.id = s.user_id
             WHERE s.idol_id = $1
               AND (s.notify_channels ->> 'email')::boolean = true
               AND u.email IS NOT NULL AND u.email <> ''`,
            [idol.id]
          );
          emailRecipients = res.rows.map(r => r.email);
        } catch (err) {
          console.error(`[Crawler] Error fetching email subscribers:`, err.message);
        }
      }

      for (const weibo of newWeibos) {
        // WeChat push (global)
        if (this.wechatPush) {
          try {
            await this.pushNewWeibo(weibo);
          } catch (err) {
            console.error(`[Crawler] WeChat push error:`, err.message);
          }
        }

        // Email push (per user)
        for (const email of emailRecipients) {
          try {
            await this.emailPush.notifyNewWeibo(email, weibo, weibo.idol_name);
          } catch (err) {
            console.error(`[Crawler] Email push error to ${email}:`, err.message);
          }
        }
      }
    }

    return saved;
  }

  async pushNewWeibo(weibo) {
    const content = weibo.text_raw || weibo.text || '';
    const shortContent = content.length > 200 ? content.substring(0, 200) + '...' : content;
    const time = new Date(weibo.created_at).toLocaleString('zh-CN');

    const message = `🎉 ${weibo.idol_name} 发布新微博\n\n` +
      `⏰ ${time}\n\n` +
      `📝 ${shortContent}\n\n` +
      `🔗 https://weibo.com/${weibo.user?.id || ''}/${weibo.mblogid || weibo.idstr}`;

    console.log(`[Crawler] Pushing notification for ${weibo.idol_name}`);
    await this.wechatPush.sendText(message);
  }

  async runOnce() {
    console.log('[Crawler] Starting crawl...');

    if (!this.config.weibo.cookie) {
      console.error('[Crawler] No WEIBO_COOKIE configured!');
      return { error: 'No cookie configured' };
    }

    // Get all idols that have subscriptions
    const result = await db.query(
      `SELECT DISTINCT i.* FROM idols i
       JOIN subscriptions s ON s.idol_id = i.id`
    );

    const idols = result.rows;
    console.log(`[Crawler] Found ${idols.length} idols to monitor`);

    let totalSaved = 0;
    for (const idol of idols) {
      try {
        // Fetch birthday if not set
        if (!idol.birthday) {
          await this.fetchAndUpdateBirthday(idol);
        }

        const weibos = await this.fetchIdolWeibos(idol);
        const saved = await this.saveWeibos(idol, weibos);
        totalSaved += saved;
        console.log(`[Crawler] ${idol.name}: fetched ${weibos.length}, saved ${saved} new`);

        // Rate limiting
        await new Promise(r => setTimeout(r, 2000));
      } catch (err) {
        console.error(`[Crawler] Error processing ${idol.name}:`, err.message);
      }
    }

    console.log(`[Crawler] Done! Total saved: ${totalSaved}`);
    return { success: true, totalSaved };
  }

  // Fetch and update idol's birthday from Weibo profile
  async fetchAndUpdateBirthday(idol) {
    try {
      const { SuperTopicApi } = require('@idol-tracker/crawler');
      const api = new SuperTopicApi(this.config.weibo.cookie, this.config.weibo.xsrfToken);

      const result = await api.getUserInfo(idol.weibo_uid);
      if (result.success && result.user.birthday) {
        const birthdayStr = result.user.birthday;
        let birthday = null;

        // Try different formats
        // Format: "1995年6月15日" or "6月15日"
        const match1 = birthdayStr.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
        const match2 = birthdayStr.match(/(\d{1,2})月(\d{1,2})日/);
        // Format: "1995-06-15" or "06-15"
        const match3 = birthdayStr.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
        const match4 = birthdayStr.match(/^(\d{1,2})-(\d{1,2})$/);

        if (match1) {
          birthday = `${match1[1]}-${match1[2].padStart(2, '0')}-${match1[3].padStart(2, '0')}`;
        } else if (match3) {
          birthday = `${match3[1]}-${match3[2].padStart(2, '0')}-${match3[3].padStart(2, '0')}`;
        } else if (match2) {
          birthday = `2000-${match2[1].padStart(2, '0')}-${match2[2].padStart(2, '0')}`;
        } else if (match4) {
          birthday = `2000-${match4[1].padStart(2, '0')}-${match4[2].padStart(2, '0')}`;
        }
        // If only zodiac sign (like "巨蟹座"), skip - user needs to set manually

        if (birthday) {
          await db.query('UPDATE idols SET birthday = $1 WHERE id = $2', [birthday, idol.id]);
          console.log(`[Crawler] Updated birthday for ${idol.name}: ${birthday}`);
        } else {
          console.log(`[Crawler] ${idol.name} has no specific birthday set (got: ${birthdayStr})`);
        }
      }
    } catch (err) {
      console.error(`[Crawler] Error fetching birthday for ${idol.name}:`, err.message);
    }
  }

  // Crawl a single idol immediately (for newly added subscriptions)
  async crawlIdol(idolId) {
    try {
      const result = await db.query('SELECT * FROM idols WHERE id = $1', [idolId]);
      if (result.rows.length === 0) {
        console.log(`[Crawler] Idol ${idolId} not found`);
        return { success: false, message: 'Idol not found' };
      }

      const idol = result.rows[0];
      console.log(`[Crawler] Immediate crawl for ${idol.name} (${idol.weibo_uid})`);

      if (!idol.birthday) {
        await this.fetchAndUpdateBirthday(idol);
      }

      const weibos = await this.fetchIdolWeibos(idol);
      const saved = await this.saveWeibos(idol, weibos);

      console.log(`[Crawler] ${idol.name}: fetched ${weibos.length}, saved ${saved} new`);
      return { success: true, fetched: weibos.length, saved };
    } catch (err) {
      console.error(`[Crawler] Error crawling idol ${idolId}:`, err.message);
      return { success: false, message: err.message };
    }
  }

  startScheduler(intervalMinutes = 5) {
    console.log(`[Crawler] Starting scheduler, interval: ${intervalMinutes} minutes`);

    // Run immediately
    this.runOnce();

    // Then run on interval
    setInterval(() => {
      this.runOnce();
    }, intervalMinutes * 60 * 1000);
  }
}

module.exports = new CrawlerService();
