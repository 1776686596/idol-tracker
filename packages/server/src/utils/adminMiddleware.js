const jwt = require('jsonwebtoken');
const db = require('../models/db');

const ADMIN_JWT_SECRET = process.env.ADMIN_JWT_SECRET || 'admin-secret-change-in-production';

async function adminMiddleware(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: '未授权访问' });
    }

    const token = authHeader.slice(7);
    const payload = jwt.verify(token, ADMIN_JWT_SECRET, { issuer: 'idol-tracker-admin' });

    const result = await db.query(
      'SELECT id, email, role, is_active FROM admins WHERE id = $1',
      [payload.sub]
    );

    const admin = result.rows[0];
    if (!admin || !admin.is_active) {
      return res.status(403).json({ error: '管理员账号已禁用' });
    }

    req.admin = { id: admin.id, email: admin.email, role: admin.role };
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: '登录已过期' });
    }
    return res.status(401).json({ error: '无效的认证信息' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.admin || !roles.includes(req.admin.role)) {
      return res.status(403).json({ error: '权限不足' });
    }
    next();
  };
}

module.exports = { adminMiddleware, requireRole };
