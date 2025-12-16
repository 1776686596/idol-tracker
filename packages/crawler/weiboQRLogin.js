const fetch = require('node-fetch');

class WeiboQRLogin {
  constructor() {
    this.baseHeaders = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': '*/*',
      'Accept-Language': 'zh-CN,zh;q=0.9',
      'Referer': 'https://weibo.com/'
    };
  }

  /**
   * 获取二维码
   * @returns {Promise<{success: boolean, qrid?: string, image?: string}>}
   */
  async getQRCode() {
    try {
      const timestamp = Date.now();
      const url = `https://login.sina.com.cn/sso/qrcode/image?entry=weibo&size=180&callback=STK_${timestamp}`;

      const response = await fetch(url, {
        method: 'GET',
        headers: this.baseHeaders
      });

      const text = await response.text();

      // 解析 JSONP 响应: STK_xxx({"retcode":...})
      const jsonMatch = text.match(/STK_\d+\((.*)\)/);
      if (!jsonMatch) {
        return { success: false, message: '解析二维码响应失败' };
      }

      const data = JSON.parse(jsonMatch[1]);

      if (data.retcode === 20000000 && data.data) {
        return {
          success: true,
          qrid: data.data.qrid,
          image: data.data.image // base64 图片
        };
      }

      return { success: false, message: data.msg || '获取二维码失败' };
    } catch (error) {
      console.error('获取二维码出错:', error);
      return { success: false, message: error.message };
    }
  }

  /**
   * 检查扫码状态
   * @param {string} qrid 二维码ID
   * @returns {Promise<{status: string, ...}>}
   */
  async checkQRCode(qrid) {
    try {
      const timestamp = Date.now();
      const url = `https://login.sina.com.cn/sso/qrcode/check?entry=weibo&qrid=${qrid}&callback=STK_${timestamp}`;

      const response = await fetch(url, {
        method: 'GET',
        headers: this.baseHeaders
      });

      const text = await response.text();

      // 解析 JSONP 响应
      const jsonMatch = text.match(/STK_\d+\((.*)\)/);
      if (!jsonMatch) {
        return { status: 'error', message: '解析响应失败' };
      }

      const data = JSON.parse(jsonMatch[1]);

      // retcode 状态码:
      // 20000000 - 成功(已扫码确认)
      // 50114001 - 等待扫码
      // 50114002 - 已扫码,等待确认
      // 50114003 - 二维码已过期

      if (data.retcode === 20000000 && data.data?.alt) {
        // 扫码成功，获取到 alt token
        return {
          status: 'confirmed',
          alt: data.data.alt
        };
      } else if (data.retcode === 50114001) {
        return { status: 'waiting', message: '等待扫码' };
      } else if (data.retcode === 50114002) {
        return { status: 'scanned', message: '已扫码，请在手机上确认' };
      } else if (data.retcode === 50114003) {
        return { status: 'expired', message: '二维码已过期' };
      }

      return { status: 'error', message: data.msg || '未知状态' };
    } catch (error) {
      console.error('检查扫码状态出错:', error);
      return { status: 'error', message: error.message };
    }
  }

  /**
   * 使用 alt token 获取登录 Cookie
   * @param {string} alt
   * @returns {Promise<{success: boolean, cookie?: string, uid?: string}>}
   */
  async loginWithAlt(alt) {
    try {
      const timestamp = Date.now();
      const url = `https://login.sina.com.cn/sso/login.php?entry=weibo&returntype=TEXT&crossdomain=1&cdult=3&domain=weibo.com&alt=${alt}&savestate=30&callback=STK_${timestamp}`;

      console.log('[QRLogin] loginWithAlt URL:', url);

      const response = await fetch(url, {
        method: 'GET',
        headers: this.baseHeaders,
        redirect: 'manual'
      });

      const text = await response.text();
      console.log('[QRLogin] loginWithAlt response:', text.substring(0, 500));

      // 解析响应获取 ticket
      const jsonMatch = text.match(/STK_\d+\((.*)\)/);
      if (!jsonMatch) {
        console.log('[QRLogin] Failed to parse JSONP response');
        return { success: false, message: '解析登录响应失败' };
      }

      const data = JSON.parse(jsonMatch[1]);
      console.log('[QRLogin] loginWithAlt parsed data:', JSON.stringify(data));

      if (data.retcode === '0') {
        // 新版 API 返回 crossDomainUrlList
        if (data.crossDomainUrlList && data.crossDomainUrlList.length > 0) {
          return await this.getCookieFromCrossDomainUrls(data.uid, data.crossDomainUrlList);
        }
        // 旧版 API 返回 ticket
        if (data.ticket) {
          return await this.getLoginCookie(data.uid, data.ticket);
        }
      }

      return { success: false, message: data.reason || '登录失败' };
    } catch (error) {
      console.error('[QRLogin] loginWithAlt error:', error);
      return { success: false, message: error.message };
    }
  }

  /**
   * 从 crossDomainUrlList 获取 Cookie（新版 API）
   */
  async getCookieFromCrossDomainUrls(uid, urlList) {
    try {
      const allCookies = [];
      let xsrfToken = '';

      // 找到 weibo.com 的跨域 URL
      const weiboUrl = urlList.find(u => u.includes('passport.weibo.com/wbsso/login'));

      if (weiboUrl) {
        console.log('[QRLogin] Visiting weibo crossdomain URL:', weiboUrl);
        const response = await fetch(weiboUrl, {
          method: 'GET',
          headers: this.baseHeaders,
          redirect: 'manual'
        });

        const setCookies = response.headers.raw()['set-cookie'] || [];
        console.log('[QRLogin] Got cookies from weibo:', setCookies.length);

        for (const cookie of setCookies) {
          const cookiePart = cookie.split(';')[0];
          allCookies.push(cookiePart);

          // 提取 XSRF-TOKEN
          if (cookiePart.startsWith('XSRF-TOKEN=')) {
            xsrfToken = cookiePart.replace('XSRF-TOKEN=', '');
          }
        }
      }

      // 访问 weibo.cn 的跨域 URL
      const weiboCnUrl = urlList.find(u => u.includes('passport.weibo.cn'));
      if (weiboCnUrl) {
        console.log('[QRLogin] Visiting weibo.cn crossdomain URL:', weiboCnUrl);
        const response = await fetch(weiboCnUrl, {
          method: 'GET',
          headers: this.baseHeaders,
          redirect: 'manual'
        });

        const setCookies = response.headers.raw()['set-cookie'] || [];
        for (const cookie of setCookies) {
          allCookies.push(cookie.split(';')[0]);
        }
      }

      // 如果没有获取到足够的 cookie，尝试访问 weibo.com 主页获取
      if (allCookies.length === 0 || !xsrfToken) {
        console.log('[QRLogin] Trying to get more cookies from weibo.com...');
        const mainResponse = await fetch('https://weibo.com/', {
          method: 'GET',
          headers: {
            ...this.baseHeaders,
            'Cookie': allCookies.join('; ')
          }
        });

        const mainCookies = mainResponse.headers.raw()['set-cookie'] || [];
        for (const cookie of mainCookies) {
          const cookiePart = cookie.split(';')[0];
          if (!allCookies.includes(cookiePart)) {
            allCookies.push(cookiePart);
          }
          if (cookiePart.startsWith('XSRF-TOKEN=')) {
            xsrfToken = cookiePart.replace('XSRF-TOKEN=', '');
          }
        }
      }

      const finalCookie = allCookies.join('; ');
      console.log('[QRLogin] Final cookie length:', finalCookie.length);
      console.log('[QRLogin] XSRF token:', xsrfToken ? 'found' : 'not found');

      if (finalCookie) {
        return {
          success: true,
          uid: uid,
          cookie: finalCookie,
          xsrfToken: xsrfToken
        };
      }

      return { success: false, message: '获取Cookie失败' };
    } catch (error) {
      console.error('[QRLogin] getCookieFromCrossDomainUrls error:', error);
      return { success: false, message: error.message };
    }
  }

  /**
   * 使用 ticket 获取最终的登录 Cookie
   */
  async getLoginCookie(uid, ticket) {
    try {
      const url = `https://passport.weibo.com/wbsso/login?ticket=${ticket}&ssosavestate=1&callback=sinaSSOController.doCrossDomainCallBack&scriptId=ssoscript0&client=ssologin.js(v1.4.19)&_=${Date.now()}`;

      const response = await fetch(url, {
        method: 'GET',
        headers: this.baseHeaders,
        redirect: 'manual'
      });

      // 从响应头获取 Set-Cookie
      const setCookies = response.headers.raw()['set-cookie'] || [];

      if (setCookies.length === 0) {
        // 尝试另一个接口
        return await this.getCookieFromWeibo(uid, ticket);
      }

      // 合并所有 Cookie
      const cookies = setCookies.map(c => c.split(';')[0]).join('; ');

      return {
        success: true,
        uid: uid,
        cookie: cookies
      };
    } catch (error) {
      console.error('获取Cookie出错:', error);
      return { success: false, message: error.message };
    }
  }

  /**
   * 从 weibo.com 获取 Cookie（备用方案）
   */
  async getCookieFromWeibo(uid, ticket) {
    try {
      const url = `https://weibo.com/ajax/sso/crossdomain?ticket=${ticket}&callback=sinaSSOController.doCrossDomainCallBack`;

      const response = await fetch(url, {
        method: 'GET',
        headers: this.baseHeaders
      });

      const setCookies = response.headers.raw()['set-cookie'] || [];
      const text = await response.text();

      // 解析响应
      const jsonMatch = text.match(/sinaSSOController\.doCrossDomainCallBack\((.*)\)/);
      if (jsonMatch) {
        const data = JSON.parse(jsonMatch[1]);
        if (data.result === true) {
          const cookies = setCookies.map(c => c.split(';')[0]).join('; ');

          // 提取 XSRF-TOKEN
          const xsrfMatch = cookies.match(/XSRF-TOKEN=([^;]+)/);
          const xsrfToken = xsrfMatch ? xsrfMatch[1] : '';

          return {
            success: true,
            uid: uid,
            cookie: cookies,
            xsrfToken: xsrfToken
          };
        }
      }

      return { success: false, message: '获取Cookie失败' };
    } catch (error) {
      console.error('获取weibo Cookie出错:', error);
      return { success: false, message: error.message };
    }
  }

  /**
   * 完整的扫码登录流程（轮询版）
   * @param {string} qrid
   * @param {number} timeout 超时时间(秒)
   * @param {function} onStatusChange 状态变化回调
   */
  async waitForLogin(qrid, timeout = 120, onStatusChange = null) {
    const startTime = Date.now();
    const timeoutMs = timeout * 1000;

    while (Date.now() - startTime < timeoutMs) {
      const result = await this.checkQRCode(qrid);

      if (onStatusChange) {
        onStatusChange(result);
      }

      if (result.status === 'confirmed' && result.alt) {
        // 扫码成功，获取 Cookie
        return await this.loginWithAlt(result.alt);
      } else if (result.status === 'expired') {
        return { success: false, message: '二维码已过期' };
      } else if (result.status === 'error') {
        return { success: false, message: result.message };
      }

      // 等待 2 秒后再次检查
      await new Promise(r => setTimeout(r, 2000));
    }

    return { success: false, message: '登录超时' };
  }
}

module.exports = WeiboQRLogin;
