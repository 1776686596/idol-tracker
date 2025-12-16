const express = require('express');
const db = require('../models/db');
const authMiddleware = require('../utils/authMiddleware');

const router = express.Router();

// 搜索/添加爱豆
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { weibo_uid, name, avatar_url } = req.body;

    if (!weibo_uid || !name) {
      return res.status(400).json({ error: '微博UID和名称不能为空' });
    }

    // 检查是否已存在
    let result = await db.query(
      'SELECT * FROM idols WHERE weibo_uid = $1',
      [weibo_uid]
    );

    if (result.rows.length > 0) {
      return res.json({ idol: result.rows[0], isNew: false });
    }

    // 创建新爱豆
    result = await db.query(
      'INSERT INTO idols (weibo_uid, name, avatar_url) VALUES ($1, $2, $3) RETURNING *',
      [weibo_uid, name, avatar_url || null]
    );

    res.status(201).json({ idol: result.rows[0], isNew: true });
  } catch (error) {
    console.error('Add idol error:', error);
    res.status(500).json({ error: '添加爱豆失败' });
  }
});

// 获取爱豆列表
router.get('/', authMiddleware, async (req, res) => {
  try {
    const result = await db.query(
      'SELECT * FROM idols ORDER BY created_at DESC'
    );
    res.json({ idols: result.rows });
  } catch (error) {
    console.error('Get idols error:', error);
    res.status(500).json({ error: '获取爱豆列表失败' });
  }
});

// 获取单个爱豆
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const result = await db.query(
      'SELECT * FROM idols WHERE id = $1',
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: '爱豆不存在' });
    }

    res.json({ idol: result.rows[0] });
  } catch (error) {
    console.error('Get idol error:', error);
    res.status(500).json({ error: '获取爱豆信息失败' });
  }
});

// 设置爱豆生日
router.put('/:id/birthday', authMiddleware, async (req, res) => {
  try {
    const { birthday } = req.body;

    const result = await db.query(
      'UPDATE idols SET birthday = $1 WHERE id = $2 RETURNING *',
      [birthday || null, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: '爱豆不存在' });
    }

    res.json({ success: true, idol: result.rows[0] });
  } catch (error) {
    console.error('Set birthday error:', error);
    res.status(500).json({ error: '设置生日失败' });
  }
});

// 获取即将过生日的爱豆
router.get('/birthdays/upcoming', authMiddleware, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT i.*, s.id as subscription_id,
        CASE
          WHEN EXTRACT(DOY FROM i.birthday) >= EXTRACT(DOY FROM CURRENT_DATE)
          THEN EXTRACT(DOY FROM i.birthday) - EXTRACT(DOY FROM CURRENT_DATE)
          ELSE 365 + EXTRACT(DOY FROM i.birthday) - EXTRACT(DOY FROM CURRENT_DATE)
        END as days_until
       FROM idols i
       JOIN subscriptions s ON s.idol_id = i.id
       WHERE s.user_id = $1 AND i.birthday IS NOT NULL
       ORDER BY days_until ASC`,
      [req.userId]
    );

    res.json({ birthdays: result.rows });
  } catch (error) {
    console.error('Get birthdays error:', error);
    res.status(500).json({ error: '获取生日列表失败' });
  }
});

module.exports = router;
