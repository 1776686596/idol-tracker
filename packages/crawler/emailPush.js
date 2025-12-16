const nodemailer = require('nodemailer');

class EmailPush {
  constructor(config = {}) {
    const smtp = config.smtp || {};
    const port = Number(process.env.SMTP_PORT || smtp.port || 465);

    this.smtpConfig = {
      host: process.env.SMTP_HOST || smtp.host,
      port,
      secure: typeof smtp.secure === 'boolean' ? smtp.secure : port === 465,
      auth: {
        user: process.env.SMTP_USER || smtp.user,
        pass: process.env.SMTP_PASS || smtp.pass
      }
    };

    this.from = process.env.SMTP_FROM || smtp.from || this.smtpConfig.auth.user;
    this.transporter = null;

    if (this.smtpConfig.host && this.smtpConfig.auth.user && this.smtpConfig.auth.pass) {
      this.transporter = nodemailer.createTransport({
        host: this.smtpConfig.host,
        port: this.smtpConfig.port,
        secure: this.smtpConfig.secure,
        auth: this.smtpConfig.auth
      });
      console.log('[EmailPush] SMTP configured:', this.smtpConfig.host);
    } else {
      console.log('[EmailPush] SMTP not configured, email disabled');
    }
  }

  escapeHtml(str = '') {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  escapeUrl(url = '') {
    try {
      return new URL(url).href;
    } catch {
      return '';
    }
  }

  wrapHtml(title, body) {
    return `
      <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;line-height:1.6;color:#333;max-width:600px;margin:0 auto;padding:20px;">
        <h2 style="margin:0 0 16px;font-size:18px;color:#111;">${this.escapeHtml(title)}</h2>
        ${body}
      </div>
    `;
  }

  async sendMail({ to, subject, text, html }) {
    if (!this.transporter) {
      return { success: false, error: 'smtp_not_configured', message: 'SMTP未配置' };
    }

    try {
      const info = await this.transporter.sendMail({
        from: this.from,
        to,
        subject,
        text,
        html
      });
      console.log('[EmailPush] Email sent:', info.messageId);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      console.error('[EmailPush] Send failed:', error.message);
      return { success: false, error: error.message };
    }
  }

  async sendText(to, subject, content) {
    const html = this.wrapHtml(subject, `<div style="white-space:pre-line;">${this.escapeHtml(content)}</div>`);
    return this.sendMail({ to, subject, text: content, html });
  }

  async notifyNewWeibo(to, weibo, idolName) {
    const time = weibo.created_at ? new Date(weibo.created_at).toLocaleString('zh-CN') : '';
    const content = weibo.text_raw || weibo.text || '';
    const excerpt = content.length > 200 ? content.slice(0, 200) + '...' : content;
    const weiboUrl = this.escapeUrl(`https://weibo.com/${weibo.user?.id || ''}/${weibo.mblogid || weibo.idstr || weibo.id}`);

    const subject = `🎉 ${idolName} 发布新微博`;
    const text = `${idolName} 发布新微博\n\n时间: ${time}\n\n内容:\n${excerpt}\n\n链接: ${weiboUrl}`;

    const linkHtml = weiboUrl ? `<p style="margin:12px 0 0;"><a href="${weiboUrl}" style="color:#1d9bf0;text-decoration:none;">查看原微博 →</a></p>` : '';
    const html = this.wrapHtml(subject, `
      <p style="margin:0 0 8px;color:#666;">⏰ ${this.escapeHtml(time)}</p>
      <div style="background:#f9fafb;border-radius:8px;padding:16px;margin:12px 0;">
        <p style="margin:0;white-space:pre-line;">${this.escapeHtml(excerpt)}</p>
      </div>
      ${linkHtml}
    `);

    return this.sendMail({ to, subject, text, html });
  }

  async sendBirthdayReminder(to, idol, daysUntil) {
    const name = idol?.name || idol || 'Unknown';
    const birthday = idol?.birthday || '';
    const avatarUrl = this.escapeUrl(idol?.avatar_url || '');
    const isToday = daysUntil === 0;

    const subject = isToday ? `🎂 今天是 ${name} 的生日！` : `🎂 ${name} 的生日还有 ${daysUntil} 天`;
    const text = isToday
      ? `今天是 ${name} 的生日！\n生日: ${birthday}\n\n记得送上祝福哦~`
      : `${name} 的生日还有 ${daysUntil} 天\n生日: ${birthday}`;

    const avatarHtml = avatarUrl ? `<img src="${avatarUrl}" style="width:80px;height:80px;border-radius:50%;margin-bottom:12px;">` : '';
    const html = this.wrapHtml(subject, `
      <div style="text-align:center;padding:20px 0;">
        ${avatarHtml}
        <h3 style="margin:0 0 8px;">${this.escapeHtml(name)}</h3>
        <p style="margin:0;color:#666;">${this.escapeHtml(birthday)}</p>
        <p style="margin:16px 0 0;font-size:24px;">${isToday ? '🎉🎂🎉' : `还有 ${daysUntil} 天`}</p>
      </div>
    `);

    return this.sendMail({ to, subject, text, html });
  }

  async sendCheckinResult(to, results) {
    const subject = `📊 超话签到结果`;
    const time = new Date().toLocaleString('zh-CN');

    const text = `超话签到完成\n\n` +
      `时间: ${time}\n` +
      `总数: ${results.total || 0}\n` +
      `成功: ${results.success || 0}\n` +
      `已签: ${results.alreadyCheckin || 0}\n` +
      `失败: ${results.failed || 0}`;

    let detailsHtml = '';
    if (results.details?.length > 0) {
      const rows = results.details.slice(0, 10).map(d => `
        <tr>
          <td style="padding:8px;border-bottom:1px solid #eee;">${this.escapeHtml(d.title)}</td>
          <td style="padding:8px;border-bottom:1px solid #eee;">${d.status === 'success' ? '✅' : d.status === 'already' ? '⏭️' : '❌'}</td>
        </tr>
      `).join('');
      detailsHtml = `
        <table style="width:100%;border-collapse:collapse;margin-top:16px;">
          <thead><tr><th style="text-align:left;padding:8px;border-bottom:2px solid #eee;">超话</th><th style="padding:8px;border-bottom:2px solid #eee;">状态</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      `;
    }

    const html = this.wrapHtml(subject, `
      <p style="margin:0 0 12px;color:#666;">⏰ ${this.escapeHtml(time)}</p>
      <div style="display:flex;gap:16px;flex-wrap:wrap;">
        <div style="background:#dcfce7;padding:12px 16px;border-radius:8px;"><strong>${results.success || 0}</strong> 成功</div>
        <div style="background:#fef3c7;padding:12px 16px;border-radius:8px;"><strong>${results.alreadyCheckin || 0}</strong> 已签</div>
        <div style="background:#fee2e2;padding:12px 16px;border-radius:8px;"><strong>${results.failed || 0}</strong> 失败</div>
      </div>
      ${detailsHtml}
    `);

    return this.sendMail({ to, subject, text, html });
  }

  async testConnection() {
    if (!this.transporter) {
      return { success: false, message: 'SMTP未配置' };
    }
    try {
      await this.transporter.verify();
      return { success: true, message: 'SMTP连接正常' };
    } catch (error) {
      return { success: false, message: error.message };
    }
  }
}

module.exports = EmailPush;
