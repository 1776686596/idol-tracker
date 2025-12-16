const express = require('express');
const db = require('../../models/db');
const { adminMiddleware } = require('../../utils/adminMiddleware');

const router = express.Router();
router.use(adminMiddleware);

router.get('/overview', async (req, res) => {
  try {
    const queries = {
      userCount: 'SELECT COUNT(*) FROM users',
      activeUserCount: 'SELECT COUNT(*) FROM users WHERE is_active = true',
      idolCount: 'SELECT COUNT(*) FROM idols',
      subscriptionCount: 'SELECT COUNT(*) FROM subscriptions',
      postCount: 'SELECT COUNT(*) FROM weibo_posts',
      checkinCount: 'SELECT COUNT(*) FROM checkin_records',
      todayCheckinCount: "SELECT COUNT(*) FROM checkin_records WHERE checkin_date = CURRENT_DATE"
    };

    const results = await Promise.all(
      Object.values(queries).map(q => db.query(q))
    );

    const keys = Object.keys(queries);
    const stats = {};
    results.forEach((r, i) => {
      stats[keys[i]] = parseInt(r.rows[0].count, 10);
    });

    res.json(stats);
  } catch (error) {
    console.error('Get stats overview error:', error);
    res.status(500).json({ error: '获取统计数据失败' });
  }
});

router.get('/checkins', async (req, res) => {
  try {
    const days = Math.min(Math.max(parseInt(req.query.days || '30', 10), 1), 90);

    const result = await db.query(`
      SELECT DATE(checkin_date) as date, COUNT(*)::int as count
      FROM checkin_records
      WHERE checkin_date >= CURRENT_DATE - $1 * INTERVAL '1 day'
      GROUP BY DATE(checkin_date)
      ORDER BY date ASC
    `, [days]);

    res.json({ data: result.rows });
  } catch (error) {
    console.error('Get checkin stats error:', error);
    res.status(500).json({ error: '获取签到统计失败' });
  }
});

router.get('/posts', async (req, res) => {
  try {
    const days = Math.min(Math.max(parseInt(req.query.days || '30', 10), 1), 90);

    const result = await db.query(`
      SELECT DATE(created_at) as date, COUNT(*)::int as count
      FROM weibo_posts
      WHERE created_at >= CURRENT_DATE - $1 * INTERVAL '1 day'
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `, [days]);

    res.json({ data: result.rows });
  } catch (error) {
    console.error('Get post stats error:', error);
    res.status(500).json({ error: '获取动态统计失败' });
  }
});

router.get('/users', async (req, res) => {
  try {
    const days = Math.min(Math.max(parseInt(req.query.days || '30', 10), 1), 90);

    const result = await db.query(`
      SELECT DATE(created_at) as date, COUNT(*)::int as count
      FROM users
      WHERE created_at >= CURRENT_DATE - $1 * INTERVAL '1 day'
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `, [days]);

    res.json({ data: result.rows });
  } catch (error) {
    console.error('Get user stats error:', error);
    res.status(500).json({ error: '获取用户统计失败' });
  }
});

module.exports = router;
