const express = require('express');
const db = require('../models/db');
const authMiddleware = require('../utils/authMiddleware');

const router = express.Router();

// 获取用户订阅的爱豆动态
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    const result = await db.query(
      `SELECT p.*, i.name as idol_name, i.avatar_url as idol_avatar
       FROM weibo_posts p
       JOIN idols i ON p.idol_id = i.id
       JOIN subscriptions s ON s.idol_id = i.id
       WHERE s.user_id = $1
       ORDER BY p.created_at DESC
       LIMIT $2 OFFSET $3`,
      [req.userId, limit, offset]
    );

    res.json({ posts: result.rows });
  } catch (error) {
    console.error('Get posts error:', error);
    res.status(500).json({ error: '获取动态失败' });
  }
});

// 获取指定爱豆的动态
router.get('/idol/:idolId', authMiddleware, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    const result = await db.query(
      `SELECT p.*, i.name as idol_name, i.avatar_url as idol_avatar
       FROM weibo_posts p
       JOIN idols i ON p.idol_id = i.id
       WHERE p.idol_id = $1
       ORDER BY p.created_at DESC
       LIMIT $2 OFFSET $3`,
      [req.params.idolId, limit, offset]
    );

    res.json({ posts: result.rows });
  } catch (error) {
    console.error('Get idol posts error:', error);
    res.status(500).json({ error: '获取动态失败' });
  }
});

// 获取所有图片（美颜墙）
router.get('/images', authMiddleware, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    const result = await db.query(
      `SELECT p.id, p.weibo_id, p.content, p.images, p.created_at,
              i.name as idol_name, i.avatar_url as idol_avatar
       FROM weibo_posts p
       JOIN idols i ON p.idol_id = i.id
       JOIN subscriptions s ON s.idol_id = i.id
       WHERE s.user_id = $1 AND p.images IS NOT NULL AND p.images != '[]'
       ORDER BY p.created_at DESC
       LIMIT $2 OFFSET $3`,
      [req.userId, limit, offset]
    );

    // 展开图片数组
    const images = [];
    for (const row of result.rows) {
      const imgList = typeof row.images === 'string' ? JSON.parse(row.images) : row.images;
      for (const url of imgList) {
        images.push({
          id: row.id,
          url,
          idol_name: row.idol_name,
          idol_avatar: row.idol_avatar,
          post_time: row.created_at,
          post_text: row.content?.substring(0, 100) || ''
        });
      }
    }

    res.json({ success: true, images });
  } catch (error) {
    console.error('Get images error:', error);
    res.status(500).json({ success: false, message: '获取图片失败' });
  }
});

// 获取微博评论
router.get('/:weiboId/comments', authMiddleware, async (req, res) => {
  try {
    const { page = 1, count = 20 } = req.query;
    const { WeiboApi } = require('@idol-tracker/crawler');

    const config = {
      weibo: {
        uid: '',
        cookie: process.env.WEIBO_COOKIE || '',
        xsrfToken: process.env.WEIBO_XSRF_TOKEN || '',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'application/json, text/plain, */*',
          'Accept-Language': 'zh-CN,zh;q=0.9',
          'Referer': 'https://weibo.com/'
        }
      }
    };

    const api = new WeiboApi(config);
    const result = await api.getComments(req.params.weiboId, parseInt(page), parseInt(count));

    res.json(result);
  } catch (error) {
    console.error('Get comments error:', error);
    res.status(500).json({ success: false, message: '获取评论失败' });
  }
});

module.exports = router;
