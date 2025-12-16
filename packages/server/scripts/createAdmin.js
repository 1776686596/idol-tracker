#!/usr/bin/env node
require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('../src/models/db');

async function createAdmin() {
  const email = process.argv[2];
  const password = process.argv[3];
  const role = process.argv[4] || 'admin';

  if (!email || !password) {
    console.log('Usage: node scripts/createAdmin.js <email> <password> [role]');
    console.log('Roles: superadmin, admin, viewer');
    process.exit(1);
  }

  if (!['superadmin', 'admin', 'viewer'].includes(role)) {
    console.error('Invalid role. Must be: superadmin, admin, or viewer');
    process.exit(1);
  }

  try {
    const existing = await db.query('SELECT id FROM admins WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      console.error('Admin with this email already exists');
      process.exit(1);
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await db.query(
      'INSERT INTO admins (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id, email, role',
      [email, passwordHash, role]
    );

    console.log('Admin created successfully:');
    console.log(result.rows[0]);
    process.exit(0);
  } catch (error) {
    console.error('Error creating admin:', error.message);
    process.exit(1);
  }
}

createAdmin();
