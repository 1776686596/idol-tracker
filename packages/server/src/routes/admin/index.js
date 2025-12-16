const express = require('express');
const authRoutes = require('./auth');
const usersRoutes = require('./users');
const statsRoutes = require('./stats');
const configRoutes = require('./config');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/stats', statsRoutes);
router.use('/config', configRoutes);

module.exports = router;
