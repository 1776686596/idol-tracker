const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../../models/db');

const router = express.Router();

const ADMIN_JWT_SECRET = process.env.ADMIN_JWT_SECRET || 'admin-secret-change-in-production';
const ADMIN_JWT_TTL = process.env.ADMIN_JWT_TTL || '8h';

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: '邮箱和密码不能为空' });
    }

    const result = await db.query(
      'SELECT id, email, password_hash, role, is_active FROM admins WHERE email = $1',
      [email]
    );

    const admin = result.rows[0];
    if (!admin) {
      return res.status(401).json({ error: '邮箱或密码错误' });
    }

    if (!admin.is_active) {
      return res.status(403).json({ error: '账号已被禁用' });
    }

    const isValid = await bcrypt.compare(password, admin.password_hash);
    if (!isValid) {
      return res.status(401).json({ error: '邮箱或密码错误' });
    }

    const token = jwt.sign(
      { sub: admin.id, role: admin.role, email: admin.email },
      ADMIN_JWT_SECRET,
      { issuer: 'idol-tracker-admin', expiresIn: ADMIN_JWT_TTL }
    );

    await db.query('UPDATE admins SET last_login_at = NOW() WHERE id = $1', [admin.id]);

    res.json({
      token,
      admin: { id: admin.id, email: admin.email, role: admin.role }
    });
  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({ error: '登录失败' });
  }
});

router.get('/me', require('../../utils/adminMiddleware').adminMiddleware, async (req, res) => {
  try {
    const result = await db.query(
      'SELECT id, email, role, last_login_at, created_at FROM admins WHERE id = $1',
      [req.admin.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: '管理员不存在' });
    }

    res.json({ admin: result.rows[0] });
  } catch (error) {
    console.error('Get admin error:', error);
    res.status(500).json({ error: '获取管理员信息失败' });
  }
});

module.exports = router;
