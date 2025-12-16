const db = require('../models/db');
const { EmailPush } = require('@idol-tracker/crawler');

class BirthdayService {
  constructor() {
    this.emailPush = new EmailPush();
  }

  daysUntilBirthday(dateStr) {
    if (!dateStr) return null;

    // Parse birthday as YYYY-MM-DD without timezone conversion
    const match = String(dateStr).match(/(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return null;

    const month = parseInt(match[2], 10) - 1;
    const day = parseInt(match[3], 10);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const target = new Date(today.getFullYear(), month, day);
    if (target < today) {
      target.setFullYear(target.getFullYear() + 1);
    }

    return Math.round((target - today) / (24 * 60 * 60 * 1000));
  }

  async sendReminders() {
    if (!this.emailPush.transporter) {
      console.log('[Birthday] Email not configured, skipping reminders');
      return;
    }

    console.log('[Birthday] Checking for upcoming birthdays...');

    try {
      const res = await db.query(
        `SELECT DISTINCT i.id, i.name, i.birthday, i.avatar_url, u.email
         FROM idols i
         JOIN subscriptions s ON s.idol_id = i.id
         JOIN users u ON u.id = s.user_id
         WHERE i.birthday IS NOT NULL
           AND (s.notify_channels ->> 'email')::boolean = true
           AND u.email IS NOT NULL AND u.email <> ''`
      );

      let sent = 0;
      for (const row of res.rows) {
        const days = this.daysUntilBirthday(row.birthday);
        if (days !== null && days >= 0 && days <= 3) {
          try {
            await this.emailPush.sendBirthdayReminder(row.email, row, days);
            sent++;
            console.log(`[Birthday] Sent reminder for ${row.name} (${days} days) to ${row.email}`);
          } catch (err) {
            console.error(`[Birthday] Failed to send to ${row.email}:`, err.message);
          }
        }
      }

      console.log(`[Birthday] Done, sent ${sent} reminders`);
    } catch (err) {
      console.error('[Birthday] Query error:', err.message);
    }
  }

  startScheduler(hour = 9) {
    const scheduleNext = () => {
      const now = new Date();
      const target = new Date();
      target.setHours(hour, 0, 0, 0);
      if (now >= target) {
        target.setDate(target.getDate() + 1);
      }
      const delay = target - now;
      console.log(`[Birthday] Next reminder at ${target.toLocaleString('zh-CN')}`);

      setTimeout(async () => {
        await this.sendReminders();
        scheduleNext();
      }, delay);
    };

    scheduleNext();
  }
}

module.exports = new BirthdayService();
