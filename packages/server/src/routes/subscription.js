const express = require('express');
const db = require('../models/db');
const authMiddleware = require('../utils/authMiddleware');
const crawler = require('../services/crawler');

const router = express.Router();

// 获取用户的订阅列表
router.get('/', authMiddleware, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT s.*, i.weibo_uid, i.name, i.avatar_url
       FROM subscriptions s
       JOIN idols i ON s.idol_id = i.id
       WHERE s.user_id = $1
       ORDER BY s.created_at DESC`,
      [req.userId]
    );
    res.json({ subscriptions: result.rows });
  } catch (error) {
    console.error('Get subscriptions error:', error);
    res.status(500).json({ error: '获取订阅列表失败' });
  }
});

// 添加订阅
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { idol_id, notify_channels } = req.body;

    if (!idol_id) {
      return res.status(400).json({ error: '爱豆ID不能为空' });
    }

    // 检查是否已订阅
    const existing = await db.query(
      'SELECT id FROM subscriptions WHERE user_id = $1 AND idol_id = $2',
      [req.userId, idol_id]
    );

    if (existing.rows.length > 0) {
      return res.status(400).json({ error: '已订阅该爱豆' });
    }

    const result = await db.query(
      'INSERT INTO subscriptions (user_id, idol_id, notify_channels) VALUES ($1, $2, $3) RETURNING *',
      [req.userId, idol_id, notify_channels || { wechat: true, email: false }]
    );

    // Trigger immediate crawl for the new idol (async, don't wait)
    crawler.crawlIdol(idol_id).catch(err => {
      console.error('[Subscription] Background crawl error:', err.message);
    });

    res.status(201).json({ subscription: result.rows[0] });
  } catch (error) {
    console.error('Add subscription error:', error);
    res.status(500).json({ error: '添加订阅失败' });
  }
});

// 更新订阅设置
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const { notify_channels } = req.body;

    const result = await db.query(
      'UPDATE subscriptions SET notify_channels = $1 WHERE id = $2 AND user_id = $3 RETURNING *',
      [notify_channels, req.params.id, req.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: '订阅不存在' });
    }

    res.json({ subscription: result.rows[0] });
  } catch (error) {
    console.error('Update subscription error:', error);
    res.status(500).json({ error: '更新订阅失败' });
  }
});

// 取消订阅
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const result = await db.query(
      'DELETE FROM subscriptions WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: '订阅不存在' });
    }

    res.json({ message: '取消订阅成功' });
  } catch (error) {
    console.error('Delete subscription error:', error);
    res.status(500).json({ error: '取消订阅失败' });
  }
});

module.exports = router;
