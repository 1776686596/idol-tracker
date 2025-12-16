const express = require('express');
const checkinService = require('../services/checkin');
const authMiddleware = require('../utils/authMiddleware');
const { WeiboQRLogin } = require('@idol-tracker/crawler');

const router = express.Router();

// 存储扫码会话
const qrSessions = new Map();

// 获取扫码二维码
router.get('/qrcode', authMiddleware, async (req, res) => {
  try {
    const qrLogin = new WeiboQRLogin();
    const result = await qrLogin.getQRCode();

    if (result.success) {
      // 存储会话
      qrSessions.set(result.qrid, {
        userId: req.userId,
        createdAt: Date.now(),
        status: 'waiting'
      });

      // 5分钟后清理
      setTimeout(() => qrSessions.delete(result.qrid), 5 * 60 * 1000);

      res.json({
        success: true,
        qrid: result.qrid,
        image: result.image
      });
    } else {
      res.status(500).json({ success: false, message: result.message });
    }
  } catch (error) {
    console.error('Get QR code error:', error);
    res.status(500).json({ success: false, message: '获取二维码失败' });
  }
});

// 检查扫码状态
router.get('/qrcode/check/:qrid', authMiddleware, async (req, res) => {
  try {
    const { qrid } = req.params;
    const session = qrSessions.get(qrid);

    if (!session || session.userId !== req.userId) {
      return res.status(400).json({ success: false, message: '无效的二维码会话' });
    }

    const qrLogin = new WeiboQRLogin();
    const result = await qrLogin.checkQRCode(qrid);
    console.log('[QRLogin] checkQRCode result:', JSON.stringify(result));

    if (result.status === 'confirmed' && result.alt) {
      // 扫码成功，获取 Cookie
      console.log('[QRLogin] Got alt token, calling loginWithAlt...');
      const loginResult = await qrLogin.loginWithAlt(result.alt);
      console.log('[QRLogin] loginWithAlt result:', JSON.stringify(loginResult));

      if (loginResult.success) {
        // 自动绑定
        await checkinService.bindWeibo(
          req.userId,
          loginResult.uid,
          '',
          loginResult.cookie,
          loginResult.xsrfToken || ''
        );

        qrSessions.delete(qrid);

        res.json({
          success: true,
          status: 'success',
          message: '登录成功，已自动绑定',
          uid: loginResult.uid
        });
      } else {
        res.json({
          success: false,
          status: 'error',
          message: loginResult.message || '登录失败'
        });
      }
    } else {
      res.json({
        success: true,
        status: result.status,
        message: result.message
      });
    }
  } catch (error) {
    console.error('Check QR code error:', error);
    res.status(500).json({ success: false, message: '检查状态失败' });
  }
});

// 绑定微博账号
router.post('/bindWeibo', authMiddleware, async (req, res) => {
  try {
    const { weibo_uid, weibo_name, cookie, xsrf_token } = req.body;

    if (!weibo_uid || !cookie) {
      return res.status(400).json({ error: '微博UID和Cookie不能为空' });
    }

    const binding = await checkinService.bindWeibo(
      req.userId,
      weibo_uid,
      weibo_name || '',
      cookie,
      xsrf_token || ''
    );

    res.json({
      success: true,
      message: '绑定成功',
      binding: {
        weibo_uid: binding.weibo_uid,
        weibo_name: binding.weibo_name,
        created_at: binding.created_at
      }
    });
  } catch (error) {
    console.error('Bind weibo error:', error);
    res.status(500).json({ error: '绑定失败' });
  }
});

// 获取绑定状态
router.get('/bindStatus', authMiddleware, async (req, res) => {
  try {
    const binding = await checkinService.getBinding(req.userId);

    if (binding) {
      res.json({
        bound: true,
        weibo_uid: binding.weibo_uid,
        weibo_name: binding.weibo_name,
        updated_at: binding.updated_at
      });
    } else {
      res.json({ bound: false });
    }
  } catch (error) {
    console.error('Get bind status error:', error);
    res.status(500).json({ error: '获取状态失败' });
  }
});

// 执行签到
router.post('/run', authMiddleware, async (req, res) => {
  try {
    const result = await checkinService.doCheckin(req.userId);
    res.json(result);
  } catch (error) {
    console.error('Checkin error:', error);
    res.status(500).json({ error: '签到失败', message: error.message });
  }
});

// 获取今日签到状态
router.get('/today', authMiddleware, async (req, res) => {
  try {
    const records = await checkinService.getTodayStatus(req.userId);
    res.json({ records });
  } catch (error) {
    console.error('Get today status error:', error);
    res.status(500).json({ error: '获取状态失败' });
  }
});

// 获取签到历史
router.get('/history', authMiddleware, async (req, res) => {
  try {
    const days = parseInt(req.query.days) || 7;
    const history = await checkinService.getCheckinHistory(req.userId, days);
    res.json({ history });
  } catch (error) {
    console.error('Get history error:', error);
    res.status(500).json({ error: '获取历史失败' });
  }
});

// 获取微博关注列表
router.get('/following', authMiddleware, async (req, res) => {
  try {
    const binding = await checkinService.getBinding(req.userId);
    if (!binding) {
      return res.status(400).json({ success: false, message: '请先绑定微博账号' });
    }

    const page = parseInt(req.query.page) || 1;
    const { SuperTopicApi } = require('@idol-tracker/crawler');
    const api = new SuperTopicApi(binding.cookie, binding.xsrf_token);
    const result = await api.getFollowingList(binding.weibo_uid, page);

    res.json(result);
  } catch (error) {
    console.error('Get following error:', error);
    res.status(500).json({ success: false, message: '获取关注列表失败' });
  }
});

module.exports = router;
