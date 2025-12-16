-- idol-tracker 数据库初始化脚本
-- 使用方法: psql -U postgres -d idol_tracker -f init.sql

-- 用户表
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW()
);

-- 管理员表
CREATE TABLE IF NOT EXISTS admins (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) DEFAULT 'admin' CHECK (role IN ('superadmin', 'admin', 'viewer')),
    is_active BOOLEAN DEFAULT TRUE,
    last_login_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- 系统配置表
CREATE TABLE IF NOT EXISTS system_config (
    id SERIAL PRIMARY KEY,
    key VARCHAR(100) UNIQUE NOT NULL,
    value JSONB NOT NULL,
    description TEXT,
    is_sensitive BOOLEAN DEFAULT FALSE,
    updated_by_admin_id INT REFERENCES admins(id),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- 爱豆表
CREATE TABLE IF NOT EXISTS idols (
    id SERIAL PRIMARY KEY,
    weibo_uid VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    avatar_url TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- 订阅关系表
CREATE TABLE IF NOT EXISTS subscriptions (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    idol_id INT REFERENCES idols(id) ON DELETE CASCADE,
    notify_channels JSONB DEFAULT '{"wechat": true, "email": false}',
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id, idol_id)
);

-- 微博动态缓存表
CREATE TABLE IF NOT EXISTS weibo_posts (
    id SERIAL PRIMARY KEY,
    weibo_id VARCHAR(50) UNIQUE NOT NULL,
    idol_id INT REFERENCES idols(id) ON DELETE CASCADE,
    content TEXT,
    images JSONB,
    created_at TIMESTAMP,
    fetched_at TIMESTAMP DEFAULT NOW()
);

-- 用户微博绑定表（超话签到用）
CREATE TABLE IF NOT EXISTS user_weibo_bindings (
    id SERIAL PRIMARY KEY,
    user_id INT UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    weibo_uid VARCHAR(50) NOT NULL,
    weibo_name VARCHAR(100),
    cookie TEXT NOT NULL,
    xsrf_token VARCHAR(100),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- 签到记录表
CREATE TABLE IF NOT EXISTS checkin_records (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    topic_id VARCHAR(100) NOT NULL,
    topic_title VARCHAR(200),
    checkin_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL,
    message TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id, topic_id, checkin_date)
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_idol_id ON subscriptions(idol_id);
CREATE INDEX IF NOT EXISTS idx_weibo_posts_idol_id ON weibo_posts(idol_id);
CREATE INDEX IF NOT EXISTS idx_weibo_posts_created_at ON weibo_posts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_checkin_records_user_date ON checkin_records(user_id, checkin_date);
CREATE INDEX IF NOT EXISTS idx_admins_active ON admins(is_active);
CREATE INDEX IF NOT EXISTS idx_system_config_key ON system_config(key);

-- 默认管理员账号 (admin / admin123)
INSERT INTO admins (email, password_hash, role)
VALUES ('admin', '$2a$10$uRYXX.tgthZQ0b4gW.m/R.Qj5lEukZbybRniUPek.zdwf.X3Q02Uu', 'superadmin')
ON CONFLICT (email) DO NOTHING;
