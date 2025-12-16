require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const authRoutes = require('./routes/auth');
const idolRoutes = require('./routes/idol');
const subscriptionRoutes = require('./routes/subscription');
const postRoutes = require('./routes/post');
const checkinRoutes = require('./routes/checkin');
const adminRoutes = require('./routes/admin');
const crawlerService = require('./services/crawler');
const checkinService = require('./services/checkin');
const birthdayService = require('./services/birthday');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/idols', idolRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/checkin', checkinRoutes);
app.use('/api/admin', adminRoutes);

// Crawler trigger API
const authMiddleware = require('./utils/authMiddleware');
app.post('/api/crawler/run', authMiddleware, async (req, res) => {
  try {
    console.log('[Crawler] Manual refresh triggered by user');
    const result = await crawlerService.runOnce();
    res.json({ success: true, ...result });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);

  // Start crawler scheduler if cookie is configured
  if (process.env.WEIBO_COOKIE) {
    crawlerService.startScheduler(5); // every 5 minutes
  } else {
    console.log('[Warning] WEIBO_COOKIE not configured, crawler disabled');
  }

  // Schedule daily checkin at 8:00 AM
  const scheduleCheckin = () => {
    const now = new Date();
    const target = new Date();
    target.setHours(8, 0, 0, 0);

    if (now >= target) {
      target.setDate(target.getDate() + 1);
    }

    const delay = target - now;
    console.log(`[Checkin] Next scheduled checkin at ${target.toLocaleString('zh-CN')}`);

    setTimeout(() => {
      checkinService.runScheduledCheckin();
      setInterval(() => {
        checkinService.runScheduledCheckin();
      }, 24 * 60 * 60 * 1000); // 每24小时
    }, delay);
  };

  // Schedule daily push test at 9:00 AM
  const scheduleDailyPushTest = () => {
    const { WechatPush } = require('@idol-tracker/crawler');
    const wechatConfig = {
      wechat: {
        webhookUrl: 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send',
        webhookKey: process.env.WECHAT_WEBHOOK_KEY || ''
      }
    };

    if (!wechatConfig.wechat.webhookKey) {
      console.log('[PushTest] WeChat webhook key not configured, skipping daily test');
      return;
    }

    const wechatPush = new WechatPush(wechatConfig);

    const runTest = async () => {
      const message = `🔔 idol-tracker 每日推送测试\n\n` +
        `✅ 企业微信推送功能正常运行中！\n` +
        `📊 当前监控爱豆数：${(await crawlerService.runOnce()).totalSaved !== undefined ? '正常' : '异常'}\n` +
        `⏰ ${new Date().toLocaleString('zh-CN')}`;

      try {
        await wechatPush.sendText(message);
        console.log('[PushTest] Daily push test sent successfully');
      } catch (err) {
        console.error('[PushTest] Daily push test failed:', err.message);
      }
    };

    const now = new Date();
    const target = new Date();
    target.setHours(9, 0, 0, 0);

    if (now >= target) {
      target.setDate(target.getDate() + 1);
    }

    const delay = target - now;
    console.log(`[PushTest] Next daily push test at ${target.toLocaleString('zh-CN')}`);

    setTimeout(() => {
      runTest();
      setInterval(runTest, 24 * 60 * 60 * 1000);
    }, delay);
  };

  scheduleCheckin();
  scheduleDailyPushTest();

  // Daily birthday reminders at 9:00 AM
  birthdayService.startScheduler(9);
});

module.exports = app;
