const fetch = require('node-fetch');

class SuperTopicApi {
  constructor(cookie, xsrfToken) {
    this.cookie = cookie;
    this.xsrfToken = xsrfToken;
    this.headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'application/json, text/plain, */*',
      'Accept-Language': 'zh-CN,zh;q=0.9',
      'Referer': 'https://weibo.com/',
      'Cookie': cookie,
      'X-Xsrf-Token': xsrfToken
    };
  }

  /**
   * 获取用户关注的人列表
   */
  async getFollowingList(uid, page = 1) {
    const url = `https://weibo.com/ajax/friendships/friends?uid=${uid}&page=${page}`;

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: this.headers
      });

      const data = await response.json();
      console.log('[SuperTopic] getFollowingList response ok:', data.ok);

      if (data.ok === 1 && data.users) {
        return {
          success: true,
          users: data.users.map(user => ({
            uid: String(user.id || user.idstr),
            name: user.screen_name || user.name,
            avatar: user.avatar_large || user.profile_image_url,
            description: user.description,
            followers_count: user.followers_count,
            verified: user.verified,
            verified_reason: user.verified_reason
          })),
          total: data.total_number || data.users.length,
          hasMore: data.users.length >= 20
        };
      }

      return { success: false, message: data.msg || '获取关注列表失败', users: [] };
    } catch (error) {
      console.error('获取关注列表出错:', error);
      return { success: false, message: error.message, users: [] };
    }
  }

  /**
   * 获取用户详细信息（包括生日）
   */
  async getUserInfo(uid) {
    const url = `https://weibo.com/ajax/profile/detail?uid=${uid}`;

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          ...this.headers,
          'Referer': `https://weibo.com/u/${uid}`
        }
      });

      const data = await response.json();

      if (data.ok === 1 && data.data) {
        const detail = data.data;
        return {
          success: true,
          user: {
            uid: uid,
            birthday: detail.birthday || null,
            created_at: detail.created_at,
            description: detail.description,
            gender: detail.gender
          }
        };
      }

      return { success: false, message: data.msg || '获取用户信息失败' };
    } catch (error) {
      console.error('获取用户信息出错:', error);
      return { success: false, message: error.message };
    }
  }

  /**
   * 获取用户关注的超话列表
   */
  async getFollowedSuperTopics(uid, page = 1) {
    const url = `https://weibo.com/ajax/profile/topicContent?tabid=231093_-_chaohua&uid=${uid}&page=${page}`;

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: this.headers
      });

      const data = await response.json();
      console.log('[SuperTopic] API response:', JSON.stringify(data).substring(0, 500));

      if (data.ok === 1 && data.data?.list) {
        const list = data.data.list.map(item => {
          // 尝试从多个字段获取 containerid
          const containerid = item.containerid || item.oid || item.id;
          console.log('[SuperTopic] Item:', item.title || item.topic, 'containerid:', containerid);
          return {
            id: item.oid || item.id,
            containerid: containerid,
            title: item.title || item.topic,
            link: item.scheme || item.link,
            level: item.level,
            score: item.score,
            isCheckin: item.is_checkin === 1
          };
        });
        return { success: true, list };
      }

      return { success: false, message: data.msg || '获取超话列表失败', list: [] };
    } catch (error) {
      console.error('获取超话列表出错:', error);
      return { success: false, message: error.message, list: [] };
    }
  }

  /**
   * 超话签到
   */
  async checkin(containerId) {
    if (!containerId) {
      return { success: false, message: 'containerid 为空' };
    }

    // 处理 containerid 格式：可能是 "1022:100808xxx" 或 "100808xxx"
    let cleanId = containerId;
    if (containerId.includes(':')) {
      cleanId = containerId.split(':')[1];
    }
    console.log('[SuperTopic] Original containerId:', containerId, '-> cleanId:', cleanId);

    const url = `https://weibo.com/p/aj/general/button?api=http://i.huati.weibo.com/aj/super/checkin&id=${cleanId}`;

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          ...this.headers,
          'X-Requested-With': 'XMLHttpRequest'
        }
      });

      const data = await response.json();
      console.log('[SuperTopic] Checkin response for', cleanId, ':', JSON.stringify(data));

      // code: 100000 表示签到成功
      // code: 382004 表示已经签到过
      const code = String(data.code);
      if (code === '100000') {
        return {
          success: true,
          message: '签到成功',
          data: data.data
        };
      } else if (code === '382004') {
        return {
          success: true,
          message: '今日已签到',
          alreadyCheckin: true
        };
      } else {
        return {
          success: false,
          message: data.msg || '签到失败',
          code: data.code
        };
      }
    } catch (error) {
      console.error('签到出错:', error);
      return { success: false, message: error.message };
    }
  }

  /**
   * 批量签到所有超话
   */
  async checkinAll(uid) {
    const results = {
      total: 0,
      success: 0,
      alreadyCheckin: 0,
      failed: 0,
      details: []
    };

    // 获取超话列表
    const topicsResult = await this.getFollowedSuperTopics(uid);

    if (!topicsResult.success || topicsResult.list.length === 0) {
      return {
        success: false,
        message: '获取超话列表失败或没有关注的超话',
        results
      };
    }

    results.total = topicsResult.list.length;

    for (const topic of topicsResult.list) {
      try {
        // 已经签到的跳过
        if (topic.isCheckin) {
          results.alreadyCheckin++;
          results.details.push({
            title: topic.title,
            status: 'already',
            message: '今日已签到'
          });
          continue;
        }

        const checkinResult = await this.checkin(topic.containerid);

        if (checkinResult.success) {
          if (checkinResult.alreadyCheckin) {
            results.alreadyCheckin++;
          } else {
            results.success++;
          }
          results.details.push({
            title: topic.title,
            status: 'success',
            message: checkinResult.message
          });
        } else {
          results.failed++;
          results.details.push({
            title: topic.title,
            status: 'failed',
            message: checkinResult.message
          });
        }

        // 间隔避免请求过快
        await new Promise(r => setTimeout(r, 1000));
      } catch (error) {
        results.failed++;
        results.details.push({
          title: topic.title,
          status: 'error',
          message: error.message
        });
      }
    }

    return {
      success: true,
      results
    };
  }
}

module.exports = SuperTopicApi;
