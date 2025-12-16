const express = require('express');
const db = require('../../models/db');
const { adminMiddleware, requireRole } = require('../../utils/adminMiddleware');

const router = express.Router();
router.use(adminMiddleware);

router.get('/', async (req, res) => {
  try {
    const result = await db.query(
      'SELECT key, value, description, is_sensitive, updated_at FROM system_config ORDER BY key ASC'
    );

    const configs = result.rows.map(row =>
      row.is_sensitive ? { ...row, value: '[已隐藏]' } : row
    );

    res.json({ configs });
  } catch (error) {
    console.error('Get configs error:', error);
    res.status(500).json({ error: '获取配置列表失败' });
  }
});

router.get('/:key', async (req, res) => {
  try {
    const { key } = req.params;

    const result = await db.query(
      'SELECT key, value, description, is_sensitive, updated_at FROM system_config WHERE key = $1',
      [key]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: '配置项不存在' });
    }

    const config = result.rows[0];
    if (config.is_sensitive) {
      config.value = '[已隐藏]';
    }

    res.json({ config });
  } catch (error) {
    console.error('Get config error:', error);
    res.status(500).json({ error: '获取配置失败' });
  }
});

router.post('/', requireRole('superadmin', 'admin'), async (req, res) => {
  try {
    const { key, value, description, is_sensitive } = req.body;

    if (!key || value === undefined) {
      return res.status(400).json({ error: 'key 和 value 不能为空' });
    }

    const result = await db.query(
      `INSERT INTO system_config (key, value, description, is_sensitive, updated_by_admin_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [key, JSON.stringify(value), description || null, !!is_sensitive, req.admin.id]
    );

    res.status(201).json({ config: result.rows[0] });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(400).json({ error: '配置项已存在' });
    }
    console.error('Create config error:', error);
    res.status(500).json({ error: '创建配置失败' });
  }
});

router.put('/:key', requireRole('superadmin', 'admin'), async (req, res) => {
  try {
    const { key } = req.params;
    const { value, description, is_sensitive } = req.body;

    if (value === undefined) {
      return res.status(400).json({ error: 'value 不能为空' });
    }

    const result = await db.query(
      `INSERT INTO system_config (key, value, description, is_sensitive, updated_by_admin_id)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (key) DO UPDATE SET
         value = EXCLUDED.value,
         description = EXCLUDED.description,
         is_sensitive = EXCLUDED.is_sensitive,
         updated_by_admin_id = EXCLUDED.updated_by_admin_id,
         updated_at = NOW()
       RETURNING *`,
      [key, JSON.stringify(value), description || null, !!is_sensitive, req.admin.id]
    );

    res.json({ config: result.rows[0] });
  } catch (error) {
    console.error('Update config error:', error);
    res.status(500).json({ error: '更新配置失败' });
  }
});

router.delete('/:key', requireRole('superadmin'), async (req, res) => {
  try {
    const { key } = req.params;

    const result = await db.query(
      'DELETE FROM system_config WHERE key = $1 RETURNING key',
      [key]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: '配置项不存在' });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Delete config error:', error);
    res.status(500).json({ error: '删除配置失败' });
  }
});

module.exports = router;
