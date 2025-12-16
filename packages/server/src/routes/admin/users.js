const express = require('express');
const db = require('../../models/db');
const { adminMiddleware } = require('../../utils/adminMiddleware');

const router = express.Router();
router.use(adminMiddleware);

router.get('/', async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page || '1', 10), 1);
    const pageSize = Math.min(Math.max(parseInt(req.query.pageSize || '20', 10), 1), 100);
    const offset = (page - 1) * pageSize;
    const status = req.query.status;

    let whereClause = '';
    const params = [];

    if (status === 'active') {
      whereClause = 'WHERE u.is_active = true';
    } else if (status === 'disabled') {
      whereClause = 'WHERE u.is_active = false';
    }

    const listQuery = `
      SELECT u.id, u.email, u.is_active, u.created_at,
             COALESCE(subs.count, 0)::int AS subscription_count,
             COALESCE(bindings.count, 0)::int AS binding_count
      FROM users u
      LEFT JOIN (SELECT user_id, COUNT(*) as count FROM subscriptions GROUP BY user_id) subs ON subs.user_id = u.id
      LEFT JOIN (SELECT user_id, COUNT(*) as count FROM user_weibo_bindings GROUP BY user_id) bindings ON bindings.user_id = u.id
      ${whereClause}
      ORDER BY u.created_at DESC
      LIMIT $1 OFFSET $2
    `;

    const countQuery = `SELECT COUNT(*) FROM users u ${whereClause}`;

    const [listResult, countResult] = await Promise.all([
      db.query(listQuery, [pageSize, offset]),
      db.query(countQuery)
    ]);

    res.json({
      users: listResult.rows,
      page,
      pageSize,
      total: parseInt(countResult.rows[0].count, 10)
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: '获取用户列表失败' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const userResult = await db.query(
      `SELECT u.*,
              COALESCE(subs.count, 0)::int AS subscription_count,
              COALESCE(bindings.count, 0)::int AS binding_count
       FROM users u
       LEFT JOIN (SELECT user_id, COUNT(*) as count FROM subscriptions GROUP BY user_id) subs ON subs.user_id = u.id
       LEFT JOIN (SELECT user_id, COUNT(*) as count FROM user_weibo_bindings GROUP BY user_id) bindings ON bindings.user_id = u.id
       WHERE u.id = $1`,
      [id]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: '用户不存在' });
    }

    const subsResult = await db.query(
      `SELECT s.*, i.name as idol_name, i.weibo_uid, i.avatar_url
       FROM subscriptions s
       JOIN idols i ON i.id = s.idol_id
       WHERE s.user_id = $1`,
      [id]
    );

    const bindingResult = await db.query(
      'SELECT weibo_uid, weibo_name, created_at FROM user_weibo_bindings WHERE user_id = $1',
      [id]
    );

    const user = userResult.rows[0];
    delete user.password_hash;

    res.json({
      user,
      subscriptions: subsResult.rows,
      weibo_binding: bindingResult.rows[0] || null
    });
  } catch (error) {
    console.error('Get user detail error:', error);
    res.status(500).json({ error: '获取用户详情失败' });
  }
});

router.patch('/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { is_active } = req.body;

    if (typeof is_active !== 'boolean') {
      return res.status(400).json({ error: 'is_active 必须是布尔值' });
    }

    const result = await db.query(
      'UPDATE users SET is_active = $1 WHERE id = $2 RETURNING id, email, is_active',
      [is_active, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: '用户不存在' });
    }

    res.json({ success: true, user: result.rows[0] });
  } catch (error) {
    console.error('Update user status error:', error);
    res.status(500).json({ error: '更新用户状态失败' });
  }
});

module.exports = router;
