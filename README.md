<div align="center">
  <h1>✨ Idol Tracker (追星神器)</h1>

  <p>
    <strong>为爱发电，不止于此 —— 你的专属一站式追星管家</strong>
  </p>

  <p>
    <a href="#-功能特性">功能特性</a> •
    <a href="#-界面预览">界面预览</a> •
    <a href="#-技术栈">技术栈</a> •
    <a href="#-快速开始">快速开始</a> •
    <a href="#-配置说明">配置说明</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Next.js-14-black?style=flat-square&logo=next.js" alt="Next.js" />
    <img src="https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react" alt="React" />
    <img src="https://img.shields.io/badge/TailwindCSS-3.0-38B2AC?style=flat-square&logo=tailwind-css" alt="Tailwind" />
    <img src="https://img.shields.io/badge/Express.js-4.x-000000?style=flat-square&logo=express" alt="Express" />
    <img src="https://img.shields.io/badge/PostgreSQL-15-336791?style=flat-square&logo=postgresql" alt="PostgreSQL" />
    <img src="https://img.shields.io/badge/Weibo-API-E6162D?style=flat-square&logo=sina-weibo" alt="Weibo" />
    <img src="https://img.shields.io/badge/License-MIT-yellow?style=flat-square" alt="License" />
  </p>
</div>

<br />

## 📖 项目介绍

**Idol Tracker** 是一款专为粉丝打造的现代化追星工具。它集成了微博动态聚合、超话自动签到、美图画廊以及多渠道消息推送等功能。

无论是想要第一时间获取爱豆的最新动态，还是希望解放双手自动完成每日打卡，亦或是想要一个私有的精美照片墙，**Idol Tracker** 都能完美满足你的需求。

> 🎯 *记录偶像的每一个瞬间，不错过每一份热爱*

<br />

## ✨ 功能特性

### 🤖 自动化与聚合
| 功能 | 描述 |
|------|------|
| **📝 微博动态聚合** | 全自动抓取爱豆最新微博，时间轴展示，支持查看评论 |
| **✅ 超话自动签到** | 每天早上 8:00 定时自动执行所有超话签到，再也不用担心断签 |
| **📱 扫码极速登录** | 集成微博扫码登录，安全快捷绑定账号 |
| **🔄 手动刷新** | 支持手动触发爬虫，即时获取最新动态 |

### 📢 消息与提醒
| 功能 | 描述 |
|------|------|
| **💬 企业微信推送** | 新动态实时推送到企业微信群机器人 |
| **📧 邮件通知** | 支持 SMTP 邮件推送签到结果 |
| **🎂 生日倒计时** | 专属生日提醒模块，为爱豆的每一个重要时刻倒数 |

### 🎨 视觉与管理
| 功能 | 描述 |
|------|------|
| **🌸 沉浸式照片墙** | 瀑布流展示爱豆高清美图，打造专属电子相册 |
| **👥 用户管理** | 管理员可查看、禁用用户账号 |
| **📊 数据统计** | 用户数、动态数、签到数等数据一目了然 |
| **⚙️ 系统配置** | 可视化配置爬虫参数、推送设置 |

<br />

## 📸 界面预览

### 用户端

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./screenshot/web/dashboard.png" alt="用户主页" />
      <br />
      <strong>📋 用户仪表盘</strong>
      <br />
      <sub>关注管理 / 动态时间轴 / 微博绑定</sub>
    </td>
    <td align="center" width="50%">
      <img src="./screenshot/web/gallery.png" alt="照片墙" />
      <br />
      <strong>🌸 纯享美颜墙</strong>
      <br />
      <sub>瀑布流布局 / 大图预览 / 无限滚动</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./screenshot/web/checkin.png" alt="超话签到" />
      <br />
      <strong>✅ 超话签到</strong>
      <br />
      <sub>一键签到 / 签到记录 / 自动定时</sub>
    </td>
    <td align="center" width="50%">
      <img src="./screenshot/web/add-idol.png" alt="添加爱豆" />
      <br />
      <strong>➕ 添加爱豆</strong>
      <br />
      <sub>从关注列表选择 / 批量添加</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./screenshot/web/bind-weibo.png" alt="绑定微博" />
      <br />
      <strong>🔗 绑定微博</strong>
      <br />
      <sub>扫码登录 / 手动输入</sub>
    </td>
    <td align="center" width="50%">
      <img src="./screenshot/web/login.png" alt="登录页" />
      <br />
      <strong>🔐 登录注册</strong>
      <br />
      <sub>简洁登录界面</sub>
    </td>
  </tr>
</table>

### 管理端

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./screenshot/admin/dashboard.png" alt="管理后台" />
      <br />
      <strong>📊 数据概览</strong>
      <br />
      <sub>统计卡片 / 签到趋势图</sub>
    </td>
    <td align="center" width="50%">
      <img src="./screenshot/admin/users.png" alt="用户管理" />
      <br />
      <strong>👥 用户管理</strong>
      <br />
      <sub>用户列表 / 状态管理 / 详情查看</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./screenshot/admin/settings.png" alt="系统设置" />
      <br />
      <strong>⚙️ 系统配置</strong>
      <br />
      <sub>爬虫设置 / 推送配置</sub>
    </td>
    <td align="center" width="50%">
      <img src="./screenshot/admin/login.png" alt="管理登录" />
      <br />
      <strong>🔐 管理员登录</strong>
      <br />
      <sub>独立的管理员认证系统</sub>
    </td>
  </tr>
</table>

<br />

## 🛠️ 技术栈

本项目采用 **Monorepo** 架构 (npm workspaces) 管理，前后端分离设计。

```
idol-tracker/
├── packages/
│   ├── web/        # 用户前台 (Next.js 14 + TailwindCSS)
│   ├── admin/      # 管理后台 (Next.js 14 + TailwindCSS)
│   ├── server/     # 后端服务 (Express.js + PostgreSQL)
│   └── crawler/    # 爬虫模块 (微博 API 封装)
├── screenshot/     # 项目截图
└── package.json    # Monorepo 配置
```

| 模块 | 技术选型 | 说明 |
|:---|:---|:---|
| **Frontend (Web)** | Next.js 14, TailwindCSS | 粉丝前台，极致流畅的交互体验 |
| **Frontend (Admin)** | Next.js 14, TailwindCSS, Lucide Icons | 管理后台，高效的数据管理 |
| **Backend** | Express.js, PostgreSQL, JWT | 稳健的 RESTful API 服务 |
| **Crawler** | Node.js, Axios | 微博数据抓取与解析引擎 |

<br />

## 🚀 快速开始

### 环境要求

- **Node.js** >= 18.0.0
- **PostgreSQL** >= 14
- **npm** >= 8

### 安装步骤

#### 1. 克隆项目

```bash
git clone https://github.com/yourusername/idol-tracker.git
cd idol-tracker
```

#### 2. 安装依赖

```bash
npm install
```

#### 3. 配置数据库

创建 PostgreSQL 数据库：

```sql
CREATE DATABASE idol_tracker;
CREATE USER idoltracker WITH PASSWORD 'your-password';
GRANT ALL PRIVILEGES ON DATABASE idol_tracker TO idoltracker;
```

初始化表结构：

```bash
psql -U idoltracker -d idol_tracker -f packages/server/sql/init.sql
```

#### 4. 配置环境变量

```bash
cp packages/server/.env.example packages/server/.env
```

编辑 `.env` 文件，填写必要配置（详见 [配置说明](#-配置说明)）。

#### 5. 启动服务

**一键启动所有服务（推荐）：**

```bash
npm run dev
```

这会同时启动：
- 🌐 **Web** 用户前台 - http://localhost:3000
- 🔧 **Admin** 管理后台 - http://localhost:3002
- ⚙️ **Server** 后端服务 - http://localhost:3001

**单独启动：**

```bash
npm run dev:web      # 仅用户前台
npm run dev:admin    # 仅管理后台
npm run dev:server   # 仅后端服务
```

#### 6. 默认账号

| 类型 | 账号 | 密码 |
|------|------|------|
| 管理员 | admin | admin123 |

> ⚠️ **安全提示**：请在生产环境中修改默认密码！

<br />

## ⚙️ 配置说明

编辑 `packages/server/.env` 文件：

```bash
# ===== 服务配置 =====
PORT=3001
NODE_ENV=development

# ===== 数据库 =====
DATABASE_URL=postgresql://idoltracker:your-password@localhost:5432/idol_tracker

# ===== JWT 密钥 =====
JWT_SECRET=your-super-secret-jwt-key-change-in-production

# ===== 微博爬虫 =====
# 从浏览器开发者工具获取 Cookie
WEIBO_COOKIE=your-weibo-cookie-here
WEIBO_XSRF_TOKEN=your-xsrf-token-here

# ===== 企业微信推送（可选）=====
WECHAT_WEBHOOK_KEY=your-wechat-webhook-key

# ===== 邮件推送（可选）=====
SMTP_HOST=smtp.example.com
SMTP_PORT=465
SMTP_USER=notify@example.com
SMTP_PASS=your-smtp-password
SMTP_FROM=Idol Tracker <notify@example.com>
```

### 获取微博 Cookie

1. 登录 [微博](https://weibo.com)
2. 打开浏览器开发者工具 (F12)
3. 切换到 Network 标签
4. 刷新页面，找到任意请求
5. 在 Request Headers 中复制 `Cookie` 值

<br />

## 📋 功能路线图

- [x] 微博动态抓取与展示
- [x] 超话自动签到
- [x] 企业微信推送
- [x] 邮件推送
- [x] 扫码绑定微博
- [x] 美图画廊
- [x] 管理后台
- [ ] 移动端 App
- [ ] 更多平台支持（小红书、抖音等）
- [ ] 数据导出功能

<br />

## 🤝 贡献指南

欢迎提交 Issue 和 Pull Request！

1. Fork 本项目
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 提交 Pull Request

<br />

## 📄 开源协议

本项目基于 [MIT](LICENSE) 协议开源。

<br />

## ⚠️ 免责声明

- 本项目仅供学习交流使用
- 请遵守微博平台的使用条款
- 请勿将本项目用于任何商业用途
- 使用本项目产生的任何后果由使用者自行承担

<br />

---

<div align="center">
  <p>
    <sub>Made with ❤️ for fans</sub>
  </p>
  <p>
    <sub>如果这个项目对你有帮助，请给一个 ⭐ Star 支持一下！</sub>
  </p>
</div>
