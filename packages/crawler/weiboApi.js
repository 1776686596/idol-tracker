const fetch = require('node-fetch');
const fs = require('fs');
const path = require('path');
const CookieJar = require('./cookieJar');

class WeiboApi {
  constructor(config) {
    this.config = config;
    this.cookieJar = new CookieJar(config.weibo.cookieJar || []);
    if (config.weibo.cookie) {
      this.cookieJar.importFromCookieString(config.weibo.cookie, 'weibo.com');
    }

    const weiboCookie = this.cookieJar.getCookieString('https://weibo.com/') || config.weibo.cookie || '';
    const xsrfToken = this.cookieJar.getCookieValue('XSRF-TOKEN', 'https://weibo.com/') || config.weibo.xsrfToken || '';

    this.config.weibo.cookie = weiboCookie;
    this.config.weibo.xsrfToken = xsrfToken;
    this.baseHeaders = {
      ...config.weibo.headers,
      'Cookie': weiboCookie,
      'x-xsrf-token': xsrfToken
    };

    // 初始化内存中的cookie结构，但不立即写文件
    this.syncCookieState({ save: false });
  }

  /**
   * 获取微博列表
   * @param {number} page 页码，默认为1
   * @param {string} sinceId 上次获取的最后一条微博ID
   * @returns {Promise<Object>} 微博列表数据
   */
  async getWeiboList(page = 1, sinceId = '') {
    const url = `https://weibo.com/ajax/statuses/searchProfile?uid=${this.config.weibo.uid}&page=${page}&since_id=${sinceId}&hasori=1`;
    
    const options = {
      method: 'GET',
      headers: this.baseHeaders
    };

    try {
      const response = await fetch(url, options);
      const text = await response.text();
      // console.log('获取微博列表原始响应:', text);
      
      // 检查是否遇到访客机制
      if (text.includes('visitor2') || text.includes('访客')) {
        console.log('检测到访客机制，需要更新Cookie');
        return { error: 'visitor_required', message: '需要更新访客Cookie' };
      }
      
      // 尝试解析JSON响应
      try {
        const data = JSON.parse(text);
        
        if (data.ok === 1) {
          return {
            success: true,
            data: data.data,
            list: data.data.list || [],
            since_id: data.data.since_id
          };
        } else if (data.ok === -100) {
          // 根据todo.txt说明，当返回-100时需要特殊处理
          console.log('检测到ok=-100，Cookie需要刷新');
          return { 
            error: 'cookie_refresh_required', 
            message: 'Cookie需要通过特定接口刷新',
            redirectUrl: data.url
          };
        } else {
          // 检查是否是Cookie过期或认证失败
          const errorMsg = data.msg || '获取微博列表失败';
          const isCookieExpired = errorMsg.includes('登录') || 
                                 errorMsg.includes('认证') || 
                                 errorMsg.includes('权限') ||
                                 errorMsg.includes('未登录') ||
                                 data.errno === 100005 ||
                                 data.errno === 100006;
          
          return {
            success: false,
            error: isCookieExpired ? 'cookie_expired' : 'api_error',
            message: errorMsg
          };
        }
      } catch (parseError) {
        // JSON解析失败，检查是否是登录重定向响应
        if (text.includes('login.php') || text.includes('weibo.com/login')) {
          console.log('检测到登录重定向，Cookie已过期');
          return { error: 'cookie_expired', message: 'Cookie已过期，需要重新获取' };
        }
        
        // 其他解析错误
        console.error('响应解析失败:', parseError);
        return {
          success: false,
          error: 'parse_error',
          message: '响应解析失败，可能是Cookie过期'
        };
      }
    } catch (error) {
      console.error('获取微博列表出错:', error);
      
      // 检查是否是Cookie过期导致的错误
      const errorMsg = error.message || '';
      const isCookieExpired = errorMsg.includes('Unexpected token') || 
                             errorMsg.includes('JSON') ||
                             errorMsg.includes('登录') ||
                             errorMsg.includes('访客') ||
                             errorMsg.includes('visitor');
      
      return {
        success: false,
        error: isCookieExpired ? 'cookie_expired' : 'network_error',
        message: error.message
      };
    }
  }

  /**
   * 给微博点赞
   * @param {string} weiboId 微博ID
   * @param {boolean} isRetry 是否为重试请求
   * @returns {Promise<Object>} 点赞结果
   */
  async likeWeibo(weiboId, isRetry = false) {
    const url = 'https://weibo.com/ajax/statuses/setLike';
    
    const data = JSON.stringify({
      "id": weiboId
    });

    const options = {
      method: 'POST',
      headers: {
        ...this.baseHeaders,
        'Content-Type': 'application/json',
        'origin': 'https://weibo.com'
      },
      body: data
    };

    try {
      const response = await fetch(url, options);
      const text = await response.text();
      // console.log('点赞原始响应:', text);
      
      // 检查是否遇到访客机制
      if (text.includes('visitor2') || text.includes('访客')) {
        console.log('点赞时检测到访客机制，需要更新Cookie');
        return { error: 'visitor_required', message: '需要更新访客Cookie' };
      }

      const result = JSON.parse(text);
      
      if (result.ok === 1) {
        return {
          success: true,
          message: '点赞成功',
          data: result.data
        };
      } else {
        // 检查是否是CSRF token过期
        const errorMessage = result.message || result.msg || '';
        if (errorMessage.includes('invalid csrf token') || errorMessage.includes('csrf')) {
          console.log('检测到CSRF token过期，尝试刷新token');
          
          // 如果不是重试请求，尝试刷新token后重试
          if (!isRetry) {
            const refreshResult = await this.refreshXsrfToken();
            if (refreshResult.success) {
              console.log('CSRF token刷新成功，重试点赞');
              // 递归调用，标记为重试
              return await this.likeWeibo(weiboId, true);
            } else {
              console.log('CSRF token刷新失败:', refreshResult.message);
              return {
                success: false,
                error: 'csrf_refresh_failed',
                message: `CSRF token刷新失败: ${refreshResult.message}`
              };
            }
          } else {
            // 如果是重试请求仍然失败，返回错误
            return {
              success: false,
              error: 'csrf_token_invalid',
              message: 'CSRF token刷新后仍然无效'
            };
          }
        }
        
        return {
          success: false,
          error: 'like_failed',
          message: result.msg || result.message || '点赞失败'
        };
      }
    } catch (error) {
      console.error('点赞出错:', error);
      return {
        success: false,
        error: 'network_error',
        message: error.message
      };
    }
  }

  /**
   * 批量点赞微博列表
   * @param {Array} weiboList 微博列表
   * @param {number} delay 点赞间隔时间（毫秒）
   * @returns {Promise<Object>} 批量点赞结果
   */
  async batchLikeWeibos(weiboList, delay = 2000) {
    const results = {
      total: weiboList.length,
      success: 0,
      failed: 0,
      errors: []
    };

    for (let i = 0; i < weiboList.length; i++) {
      const weibo = weiboList[i];
      console.log(`正在点赞第 ${i + 1}/${weiboList.length} 条微博: ${weibo.id}`);
      
      const result = await this.likeWeibo(weibo.id);
      
      if (result.success) {
        results.success++;
        console.log(`✓ 点赞成功: ${weibo.text_raw?.substring(0, 50) || ''}...`);
      } else {
        results.failed++;
        results.errors.push({
          weiboId: weibo.id,
          error: result.error,
          message: result.message
        });
        console.log(`✗ 点赞失败: ${result.message}`);
        
        // 如果遇到访客机制，停止批量点赞
        if (result.error === 'visitor_required') {
          break;
        }
      }
      
      // 延迟避免请求过快
      if (i < weiboList.length - 1) {
        await this.sleep(delay);
      }
    }

    return results;
  }

  /**
   * 获取所有微博（分页获取）
   * @param {number} maxPages 最大页数，默认10页
   * @returns {Promise<Array>} 所有微博列表
   */
  async getAllWeibos(maxPages = 10) {
    let allWeibos = [];
    let page = 1;
    let sinceId = '';

    while (page <= maxPages) {
      console.log(`正在获取第 ${page} 页微博...`);
      
      const result = await this.getWeiboList(page, sinceId);
      
      if (!result.success) {
        console.error(`获取第 ${page} 页失败:`, result.message);
        break;
      }

      const weiboList = result.list || [];
      
      if (weiboList.length === 0) {
        console.log('没有更多微博了');
        break;
      }

      allWeibos = allWeibos.concat(weiboList);
      sinceId = result.since_id || '';
      page++;
      
      // 延迟避免请求过快
      await this.sleep(1000);
    }

    console.log(`总共获取到 ${allWeibos.length} 条微博`);
    return allWeibos;
  }

  /**
   * 刷新XSRF Token - 根据todo.txt说明的新机制
   * @returns {Promise<Object>} 刷新结果
   */
  async refreshXsrfToken() {
    const axios = require('axios');
    
    // 构建不包含XSRF-TOKEN的Cookie
    let cookieWithoutXsrf = this.config.weibo.cookie
      .split(';')
      .filter(cookie => !cookie.trim().startsWith('XSRF-TOKEN='))
      .join(';');
    
    let config = {
      method: 'GET',
      url: 'https://weibo.com/ajax/log/action?type=pic&uicode=20000390&fid=232150&act_code=4874&ext=module%3A01&luicode=&t=' + Date.now(),
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.6261.95 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'authority': 'weibo.com',
        'accept-language': 'zh-CN,zh;q=0.9',
        'cache-control': 'no-cache',
        'client-version': 'v2.47.109',
        'dnt': '1',
        'pragma': 'no-cache',
        'referer': 'https://weibo.com/',
        'sec-ch-ua': '"Chromium";v="122", "Not(A:Brand";v="24", "Google Chrome";v="122"',
        'sec-ch-ua-mobile': '?0',
        'sec-ch-ua-platform': '"Windows"',
        'sec-fetch-dest': 'empty',
        'sec-fetch-mode': 'cors',
        'sec-fetch-site': 'same-origin',
        'server-version': 'v2025.09.11.1',
        'x-requested-with': 'XMLHttpRequest',
        'Cookie': cookieWithoutXsrf
      }
    };
    
    try {
      const response = await axios.request(config);
      console.log('XSRF Token刷新响应头:', response.headers);
      
      // 检查是否返回了新的WBPSESS
      const setCookieHeaders = response.headers['set-cookie'];
      if (setCookieHeaders) {
        let newWbpsess = null;
        let newXsrfToken = null;
        
        setCookieHeaders.forEach(cookieHeader => {
          if (cookieHeader.includes('WBPSESS=')) {
            const match = cookieHeader.match(/WBPSESS=([^;]+)/);
            if (match) {
              newWbpsess = match[1];
              console.log('检测到新的WBPSESS:', newWbpsess);
            }
          }
          if (cookieHeader.includes('XSRF-TOKEN=')) {
            const match = cookieHeader.match(/XSRF-TOKEN=([^;]+)/);
            if (match) {
              newXsrfToken = match[1];
              console.log('检测到新的XSRF-TOKEN:', newXsrfToken);
            }
          }
        });
        
        // 更新WBPSESS到cookie中
        if (newWbpsess) {
          this.updateWbpsessInCookie(newWbpsess);
        }
        
        // 如果获取到新的XSRF-TOKEN，更新配置
        if (newXsrfToken) {
          this.updateXsrfToken(newXsrfToken);
          return {
            success: true,
            xsrfToken: newXsrfToken,
            wbpsess: newWbpsess,
            message: 'XSRF Token刷新成功'
          };
        }
        
        // 如果没有获取到新的XSRF-TOKEN，需要再次请求
        return await this.getNewXsrfToken();
      }
      
      return {
        success: false,
        message: '未获取到set-cookie响应头'
      };
    } catch (error) {
      console.error('XSRF Token刷新失败:', error);
      return {
        success: false,
        message: `XSRF Token刷新失败: ${error.message}`,
        error: error
      };
    }
  }
  
  /**
   * 获取新的XSRF Token（不携带任何XSRF相关信息）
   * @returns {Promise<Object>} 获取结果
   */
  async getNewXsrfToken() {
    const axios = require('axios');
    
    // 构建不包含XSRF-TOKEN的Cookie和headers
    let cookieWithoutXsrf = this.config.weibo.cookie
      .split(';')
      .filter(cookie => !cookie.trim().startsWith('XSRF-TOKEN='))
      .join(';');
    
    let config = {
      method: 'GET',
      url: 'https://weibo.com/ajax/log/action?type=pic&uicode=20000390&fid=232150&act_code=4874&ext=module%3A01&luicode=&t=' + Date.now(),
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.6261.95 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'authority': 'weibo.com',
        'accept-language': 'zh-CN,zh;q=0.9',
        'cache-control': 'no-cache',
        'client-version': 'v2.47.109',
        'dnt': '1',
        'pragma': 'no-cache',
        'referer': 'https://weibo.com/',
        'sec-ch-ua': '"Chromium";v="122", "Not(A:Brand";v="24", "Google Chrome";v="122"',
        'sec-ch-ua-mobile': '?0',
        'sec-ch-ua-platform': '"Windows"',
        'sec-fetch-dest': 'empty',
        'sec-fetch-mode': 'cors',
        'sec-fetch-site': 'same-origin',
        'server-version': 'v2025.09.11.1',
        'x-requested-with': 'XMLHttpRequest',
        'Cookie': cookieWithoutXsrf
        // 注意：不携带x-xsrf-token header
      }
    };
    
    try {
      const response = await axios.request(config);
      console.log('获取新XSRF Token响应头:', response.headers);
      
      const setCookieHeaders = response.headers['set-cookie'];
      if (setCookieHeaders) {
        let newXsrfToken = null;
        
        setCookieHeaders.forEach(cookieHeader => {
          if (cookieHeader.includes('XSRF-TOKEN=')) {
            const match = cookieHeader.match(/XSRF-TOKEN=([^;]+)/);
            if (match) {
              newXsrfToken = match[1];
              console.log('获取到新的XSRF-TOKEN:', newXsrfToken);
            }
          }
        });
        
        if (newXsrfToken) {
          this.updateXsrfToken(newXsrfToken);
          return {
            success: true,
            xsrfToken: newXsrfToken,
            message: '新XSRF Token获取成功'
          };
        }
      }
      
      return {
        success: false,
        message: '未获取到新的XSRF Token'
      };
    } catch (error) {
      console.error('获取新XSRF Token失败:', error);
      return {
        success: false,
        message: `获取新XSRF Token失败: ${error.message}`,
        error: error
      };
    }
  }
  
  /**
   * 更新Cookie中的WBPSESS
   * @param {string} newWbpsess 新的WBPSESS值
   */
  updateWbpsessInCookie(newWbpsess) {
    this.cookieJar.setCookie({
      name: 'WBPSESS',
      value: newWbpsess,
      domain: 'weibo.com',
      path: '/',
      secure: true,
      httpOnly: true,
      hostOnly: false
    });
    
    this.syncCookieState();
    console.log('WBPSESS已更新到配置中');
  }
  
  /**
   * 更新XSRF Token
   * @param {string} newXsrfToken 新的XSRF Token
   */
  updateXsrfToken(newXsrfToken) {
    this.cookieJar.setCookie({
      name: 'XSRF-TOKEN',
      value: newXsrfToken,
      domain: 'weibo.com',
      path: '/',
      secure: false,
      httpOnly: false,
      hostOnly: false
    });
    
    console.log('XSRF Token已更新到配置中:', newXsrfToken);
    this.syncCookieState();
  }
  
  /**
   * 将内存中的cookie同步到配置与headers
   * @param {{save?: boolean}} options
   */
  syncCookieState({ save = true } = {}) {
    const weiboCookie = this.cookieJar.getCookieString('https://weibo.com/') || '';
    const xsrfToken = this.cookieJar.getCookieValue('XSRF-TOKEN', 'https://weibo.com/') || this.config.weibo.xsrfToken || '';
    
    this.config.weibo.cookie = weiboCookie;
    this.config.weibo.xsrfToken = xsrfToken;
    this.baseHeaders['Cookie'] = weiboCookie;
    this.baseHeaders['x-xsrf-token'] = xsrfToken;
    this.config.weibo.cookieJar = this.cookieJar.serialize();
    
    if (save) {
      this.saveConfigToFile();
    }
  }

  /**
   * 保存配置到文件
   */
  saveConfigToFile() {
    try {
      const configPath = path.join(__dirname, 'config.json');
      fs.writeFileSync(configPath, JSON.stringify(this.config, null, 2), 'utf8');
      console.log('配置已保存到文件');
    } catch (error) {
      console.error('保存配置文件失败:', error);
    }
  }

  /**
   * 从响应文本中提取匹配的字符串
   * @param {string} pattern 正则表达式
   * @param {string} text 文本
   * @returns {Array} 匹配结果数组
   */
  subString(pattern, text) {
    const regex = new RegExp(pattern);
    const match = text.match(regex);
    return match ? [match[1]] : [];
  }

  /**
   * 使用 ALF 和 ALC 重新登录获取新的 SUB
   * 根据抓包数据，完整流程为:
   * [879] weibo.com -> 302 -> login.sina.com.cn (带ALF)
   * [880] login.sina.com.cn -> 302 -> passport.weibo.com (带ALC，返回新SUB/ALC/ALF)
   * [881] passport.weibo.com/sso/crossdomain -> 302 (返回SUB for .weibo.com)
   * [883] passport.weibo.cn/sso/crossdomain -> 302 -> weibo.com
   * [884] weibo.com -> 200 (返回WBPSESS)
   * 
   * @param {string} alf ALF cookie 值
   * @param {string} alc ALC cookie 值
   * @returns {Promise<Object>} 刷新结果，包含新的 SUB
   */
  async reLogin(alf, alc) {
    const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.6261.95 Safari/537.36';
    
    // 用于收集整个流程中获取的所有cookie
    const collectedCookies = {
      SUB: null,
      SUBP: null,
      ALF: null,
      ALC: null,
      WBPSESS: null
    };

    const makeRequest = async (url, cookieString = '', referer = '') => {
      const reqHeaders = {
        'User-Agent': userAgent,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
        'Accept-Language': 'zh-CN,zh;q=0.9',
        'Cache-Control': 'no-cache',
        'DNT': '1',
        'Pragma': 'no-cache',
        'Sec-Ch-Ua': '"Chromium";v="122", "Not(A:Brand";v="24", "Google Chrome";v="122"',
        'Sec-Ch-Ua-Mobile': '?0',
        'Sec-Ch-Ua-Platform': '"Windows"',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Sec-Fetch-User': '?1',
        'Upgrade-Insecure-Requests': '1'
      };
      if (cookieString) {
        reqHeaders['Cookie'] = cookieString;
      }
      if (referer) {
        reqHeaders['Referer'] = referer;
      }
      
      const response = await fetch(url, {
        method: 'GET',
        headers: reqHeaders,
        redirect: 'manual'
      });
      
      return response;
    };

    // 从 set-cookie 头中提取指定 cookie 的值
    const extractCookieFromHeaders = (response, cookieName) => {
      const setCookieHeaders = response.headers.raw()['set-cookie'] || [];
      for (const header of setCookieHeaders) {
        const match = header.match(new RegExp(`${cookieName}=([^;]+)`));
        if (match) {
          return match[1];
        }
      }
      return null;
    };

    try {
      // [879] 步骤1: 访问 weibo.com，带 ALF，获取重定向到 login.sina.com.cn
      console.log('[reLogin] 步骤1: 访问 weibo.com 获取 Location...');
      const res1 = await makeRequest('https://weibo.com/', `ALF=${alf}`);
      const location1 = res1.headers.get('location');
      
      if (!location1 || !location1.includes('login.sina.com.cn/sso/login.php')) {
        console.log('[reLogin] 步骤1失败: 未获取到 login.sina.com.cn 重定向', location1);
        return { success: false, error: 1, message: '获取Location失败，可能ALF已过期' };
      }
      console.log('[reLogin] 步骤1成功, 重定向到:', location1.substring(0, 80) + '...');

      // [880] 步骤2: 访问 login.sina.com.cn，带 ALC，获取新的 SUB/ALC/ALF
      console.log('[reLogin] 步骤2: 访问 login.sina.com.cn...');
      const res2 = await makeRequest(location1, `ALC=${alc}`);
      const location2 = res2.headers.get('location');
      
      // 调试信息
      console.log('[reLogin] 步骤2响应状态:', res2.status);
      console.log('[reLogin] 步骤2 Location:', location2);
      
      if (!location2 || !location2.includes('passport.weibo.com/sso/crossdomain')) {
        // 如果不是302重定向，读取响应内容查看原因
        const res2Text = await res2.text();
        console.log('[reLogin] 步骤2响应内容(前500字符):', res2Text.substring(0, 500));
        
        // 检查是否是 retcode=6102 (ALC过期/无效)
        if (res2Text.includes('retcode=6102')) {
          console.log('[reLogin] 步骤2失败: ALC已过期或无效 (retcode=6102)');
          return { 
            success: false, 
            error: 2, 
            message: 'ALC已过期或无效(retcode=6102)。请重新从浏览器获取ALC：\n' +
                     '1. 在浏览器中登录微博\n' +
                     '2. 打开开发者工具(F12) → Network\n' +
                     '3. 访问 login.sina.com.cn 相关请求\n' +
                     '4. 从响应头 Set-Cookie 中找到 ALC 值\n' +
                     '5. 更新 config.json 中的 weibo.alc 字段'
          };
        }
        
        console.log('[reLogin] 步骤2失败: 未获取到 passport.weibo.com 重定向');
        return { success: false, error: 2, message: '跳转login.sina.com.cn失败，响应异常' };
      }
      
      // 从步骤2提取新的 SUB、ALC、ALF (domain: .sina.com.cn / login.sina.com.cn)
      const sub2 = extractCookieFromHeaders(res2, 'SUB');
      const alc2 = extractCookieFromHeaders(res2, 'ALC');
      const alf2 = extractCookieFromHeaders(res2, 'ALF');
      if (sub2) collectedCookies.SUB = sub2;
      if (alc2) collectedCookies.ALC = alc2;
      if (alf2) collectedCookies.ALF = alf2;
      console.log('[reLogin] 步骤2成功, 获取到新cookie:', { 
        SUB: sub2 ? sub2.substring(0, 20) + '...' : null,
        ALC: alc2 ? alc2.substring(0, 20) + '...' : null,
        ALF: alf2 || null
      });

      // [881] 步骤3: 访问 passport.weibo.com/sso/crossdomain，获取 .weibo.com 域的 SUB
      console.log('[reLogin] 步骤3: 访问 passport.weibo.com/sso/crossdomain...');
      const res3 = await makeRequest(location2);
      const location3 = res3.headers.get('location');
      
      // 从步骤3提取 SUB (domain: .weibo.com) - 这是我们需要的最终 SUB
      const sub3 = extractCookieFromHeaders(res3, 'SUB');
      const alf3 = extractCookieFromHeaders(res3, 'ALF');
      if (sub3) collectedCookies.SUB = sub3; // 覆盖为 .weibo.com 域的 SUB
      if (alf3) collectedCookies.ALF = alf3;
      console.log('[reLogin] 步骤3成功, 获取到 .weibo.com 域 SUB:', sub3 ? sub3.substring(0, 30) + '...' : null);

      // [883] 步骤4: 访问 passport.weibo.cn/sso/crossdomain (可选，但完整流程需要)
      if (location3 && location3.includes('passport.weibo.cn')) {
        console.log('[reLogin] 步骤4: 访问 passport.weibo.cn/sso/crossdomain...');
        const res4 = await makeRequest(location3);
        const location4 = res4.headers.get('location');
        
        // [884] 步骤5: 最终访问 weibo.com 获取 WBPSESS
        if (location4 && location4.includes('weibo.com')) {
          console.log('[reLogin] 步骤5: 最终访问 weibo.com 获取 WBPSESS...');
          // 构建完整的 cookie 字符串用于最终请求
          const finalCookieStr = `SUB=${collectedCookies.SUB}; ALF=${collectedCookies.ALF}`;
          const res5 = await makeRequest(location4, finalCookieStr);
          
          const wbpsess = extractCookieFromHeaders(res5, 'WBPSESS');
          if (wbpsess) {
            collectedCookies.WBPSESS = wbpsess;
            console.log('[reLogin] 步骤5成功, 获取到 WBPSESS:', wbpsess.substring(0, 30) + '...');
          }
        }
      }

      // 验证是否成功获取到 SUB
      if (!collectedCookies.SUB) {
        console.log('[reLogin] 失败: 未能获取到新的 SUB');
        return { success: false, error: 6, message: '获取SUB失败' };
      }
      
      console.log('[reLogin] 成功! 获取到的cookie:', {
        SUB: collectedCookies.SUB.substring(0, 30) + '...',
        ALF: collectedCookies.ALF,
        ALC: collectedCookies.ALC ? collectedCookies.ALC.substring(0, 20) + '...' : null,
        WBPSESS: collectedCookies.WBPSESS ? collectedCookies.WBPSESS.substring(0, 20) + '...' : null
      });
      
      return { 
        success: true, 
        SUB: collectedCookies.SUB,
        ALF: collectedCookies.ALF,
        ALC: collectedCookies.ALC,
        WBPSESS: collectedCookies.WBPSESS,
        message: 'reLogin成功' 
      };
    } catch (error) {
      console.error('[reLogin] 发生错误:', error);
      return { success: false, error: -1, message: `reLogin失败: ${error.message}` };
    }
  }

  /**
   * 使用 reLogin 刷新 Cookie
   * 从当前 cookie 中提取 ALF 和 ALC，然后调用 reLogin 获取新 SUB
   * @param {string} alcOverride 可选，手动传入 ALC 值
   * @returns {Promise<Object>} 刷新结果
   */
  async refreshCookieByReLogin(alcOverride = null) {
    // 从 cookieJar 中获取 ALF
    const alf = this.cookieJar.getCookieValue('ALF', 'https://weibo.com/');
    
    // ALC 优先使用传入值，否则从 cookieJar 或 config 中查找
    let alc = alcOverride || 
              this.cookieJar.getCookieValue('ALC', 'https://login.sina.com.cn/') ||
              this.cookieJar.getCookieValue('ALC', 'https://weibo.com/') ||
              this.config.weibo.alc;
    
    // 尝试从 cookie 字符串中提取
    if (!alc) {
      const alcMatch = this.config.weibo.cookie.match(/ALC=([^;]+)/);
      if (alcMatch) {
        alc = alcMatch[1];
      }
    }
    
    if (!alf) {
      console.log('[refreshCookieByReLogin] 未找到ALF cookie');
      return { success: false, message: '未找到ALF cookie，无法进行reLogin刷新' };
    }
    
    if (!alc) {
      console.log('[refreshCookieByReLogin] 未找到ALC cookie');
      return { success: false, message: '未找到ALC cookie，无法进行reLogin刷新。请在config.json中添加weibo.alc字段，或首次登录时保存ALC值。' };
    }
    
    console.log('[refreshCookieByReLogin] 开始reLogin刷新...');
    console.log('[refreshCookieByReLogin] ALF:', alf.substring(0, 10) + '...');
    console.log('[refreshCookieByReLogin] ALC:', alc.substring(0, 20) + '...');
    
    const result = await this.reLogin(alf, alc);
    
    if (result.success && result.SUB) {
      // 更新 SUB 到 cookieJar (.weibo.com 域)
      this.cookieJar.setCookie({
        name: 'SUB',
        value: result.SUB,
        domain: 'weibo.com',
        path: '/',
        secure: true,
        httpOnly: true,
        hostOnly: false
      });
      
      // 更新 ALF
      if (result.ALF) {
        this.cookieJar.setCookie({
          name: 'ALF',
          value: result.ALF,
          domain: 'weibo.com',
          path: '/',
          secure: true,
          httpOnly: false,
          hostOnly: false
        });
      }
      
      // 更新 ALC 到 config（供下次使用）
      if (result.ALC) {
        this.config.weibo.alc = result.ALC;
        // 同时存入 login.sina.com.cn 域的 cookieJar
        this.cookieJar.setCookie({
          name: 'ALC',
          value: result.ALC,
          domain: 'login.sina.com.cn',
          path: '/',
          secure: true,
          httpOnly: true,
          hostOnly: false
        });
      }
      
      // 更新 WBPSESS
      if (result.WBPSESS) {
        this.cookieJar.setCookie({
          name: 'WBPSESS',
          value: result.WBPSESS,
          domain: 'weibo.com',
          path: '/',
          secure: true,
          httpOnly: true,
          hostOnly: false
        });
      }
      
      // 同步状态并保存
      this.syncCookieState();
      
      console.log('[refreshCookieByReLogin] Cookie已全部更新');
      return {
        success: true,
        SUB: result.SUB,
        ALF: result.ALF,
        ALC: result.ALC,
        WBPSESS: result.WBPSESS,
        cookie: this.config.weibo.cookie,
        message: 'Cookie通过reLogin刷新成功'
      };
    }
    
    return result;
  }

  /**
   * 刷新Cookie - 根据todo.txt说明的新机制
   * @param {string} currentCookie 当前Cookie
   * @returns {Promise<Object>} 刷新结果
   */
  async refreshCookie(currentCookie) {
    const refreshUrl = 'https://weibo.com/';
    const maxRedirects = 10;
    const workingJar = this.cookieJar.clone();
    if (currentCookie) {
      workingJar.importFromCookieString(currentCookie, 'weibo.com');
    }
    const initialSnapshot = JSON.stringify(workingJar.serialize());

    const buildHeaders = (cookie, referer = '', secFetchSite = 'none') => {
      const headers = {
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
        'Accept-Encoding': 'gzip, deflate, br',
        'Accept-Language': 'zh-CN,zh;q=0.9',
        'Cache-Control': 'no-cache',
        'Dnt': '1',
        'Pragma': 'no-cache',
        'Sec-Ch-Ua': '"Chromium";v="122", "Not(A:Brand";v="24", "Google Chrome";v="122"',
        'Sec-Ch-Ua-Mobile': '?0',
        'Sec-Ch-Ua-Platform': '"Windows"',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': secFetchSite,
        'Sec-Fetch-User': '?1',
        'Upgrade-Insecure-Requests': '1',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.6261.95 Safari/537.36'
      };
      if (cookie) {
        headers['Cookie'] = cookie;
      }
      if (referer) {
        headers['Referer'] = referer;
      }
      return headers;
    };

    const resolveUrl = (loc, base) => {
      try {
        return new URL(loc, base).toString();
      } catch (_) {
        return null;
      }
    };

    const detectFetchSite = (current, referer) => {
      if (!referer) return 'none';
      try {
        const cur = new URL(current);
        const ref = new URL(referer);
        return cur.origin === ref.origin ? 'same-origin' : 'cross-site';
      } catch (_) {
        return 'none';
      }
    };

    try {
      let currentUrl = refreshUrl;
      let redirects = 0;
      let lastReferer = '';
      let lastStatus = null;

      while (redirects <= maxRedirects) {
        const cookieHeader = workingJar.getCookieString(currentUrl);
        const response = await fetch(currentUrl, {
          method: 'GET',
          headers: buildHeaders(cookieHeader, lastReferer, detectFetchSite(currentUrl, lastReferer)),
          redirect: 'manual'
        });

        lastStatus = response.status;
        console.log('Cookie刷新响应状态:', response.status);
        console.log('Cookie刷新响应头:', response.headers.raw());

        const setCookieHeaders = response.headers.raw()['set-cookie'];
        if (setCookieHeaders && setCookieHeaders.length > 0) {
          console.log(`检测到 ${setCookieHeaders.length} 个set-cookie头`);
          setCookieHeaders.forEach((header, index) => {
            console.log(`  set-cookie[${index + 1}]: ${header}`);
            workingJar.setCookieFromHeader(header, currentUrl);
          });
        }

        if (![301, 302, 303, 307, 308].includes(response.status)) {
          break;
        }

        const locationHeader = response.headers.get('location') || (response.headers.raw()['location']?.[0]);
        if (!locationHeader) {
          return {
            success: false,
            message: '发现重定向但无Location头，无法继续',
            status: response.status
          };
        }

        const nextUrl = resolveUrl(locationHeader, currentUrl);
        if (!nextUrl) {
          return {
            success: false,
            message: 'Location解析失败，无法继续刷新Cookie',
            status: response.status
          };
        }

        lastReferer = currentUrl;
        currentUrl = nextUrl;
        redirects += 1;
      }

      const refreshedSnapshot = JSON.stringify(workingJar.serialize());
      const jarChanged = refreshedSnapshot !== initialSnapshot;
      if (jarChanged) {
        this.cookieJar = workingJar;
        this.syncCookieState();
        return {
          success: true,
          cookie: this.config.weibo.cookie,
          message: 'Cookie刷新成功（已跟随跳转）'
        };
      }

      return {
        success: false,
        message: '未获取到新的Cookie',
        status: lastStatus || undefined
      };
    } catch (error) {
      console.error('Cookie刷新失败:', error);
      return {
        success: false,
        message: `Cookie刷新失败: ${error.message}`,
        error: error
      };
    }
  }

  /**
   * 更新Cookie和XSRF Token
   * @param {string} newCookie 新的Cookie
   * @param {string} newXsrfToken 新的XSRF Token
   */
  updateCookie(newCookie, newXsrfToken) {
    if (newCookie) {
      this.cookieJar.importFromCookieString(newCookie, 'weibo.com');
    }
    if (newXsrfToken) {
      this.cookieJar.setCookie({
        name: 'XSRF-TOKEN',
        value: newXsrfToken,
        domain: 'weibo.com',
        path: '/',
        secure: false,
        httpOnly: false,
        hostOnly: false
      });
    }
    this.syncCookieState();
  }

  /**
   * 从Cookie字符串中提取XSRF Token
   * @param {string} cookieString Cookie字符串
   * @returns {string} XSRF Token
   */
  extractXsrfToken(cookieString) {
    const match = cookieString.match(/XSRF-TOKEN=([^;]+)/);
    return match ? match[1] : '';
  }

  /**
   * 获取微博评论
   * @param {string} weiboId 微博ID
   * @param {number} page 页码
   * @param {number} count 每页数量
   * @returns {Promise<Object>} 评论列表
   */
  async getComments(weiboId, page = 1, count = 20) {
    const url = `https://weibo.com/ajax/statuses/buildComments?is_reload=1&id=${weiboId}&is_show_bulletin=2&is_mix=0&count=${count}&uid=${this.config.weibo.uid}&fetch_level=0&locale=zh-CN`;

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: this.baseHeaders
      });

      const data = await response.json();

      if (data.ok === 1) {
        return {
          success: true,
          comments: (data.data || []).map(c => ({
            id: c.id,
            text: c.text_raw || c.text,
            user: {
              id: c.user?.id,
              name: c.user?.screen_name,
              avatar: c.user?.avatar_large || c.user?.profile_image_url
            },
            created_at: c.created_at,
            like_count: c.like_counts || 0
          })),
          total: data.total_number || 0,
          hasMore: (data.data || []).length >= count
        };
      }

      return { success: false, message: data.msg || '获取评论失败', comments: [] };
    } catch (error) {
      console.error('获取评论出错:', error);
      return { success: false, message: error.message, comments: [] };
    }
  }

  /**
   * 延迟函数
   * @param {number} ms 延迟毫秒数
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

module.exports = WeiboApi;
