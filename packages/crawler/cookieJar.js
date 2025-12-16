const { URL } = require('url');

/**
 * 简易 CookieJar，实现多域/路径 Cookie 管理和匹配。
 * 仅实现当前项目所需能力（GET 请求、手动跟随重定向）。
 */
class CookieJar {
  constructor(initialCookies = []) {
    this.store = [];
    if (Array.isArray(initialCookies) && initialCookies.length > 0) {
      this.load(initialCookies);
    }
  }

  load(cookies) {
    if (!Array.isArray(cookies)) return;
    this.store = cookies.map(cookie => ({ ...cookie }));
  }

  serialize() {
    return this.store.map(cookie => ({ ...cookie }));
  }

  clone() {
    return new CookieJar(this.serialize());
  }

  /**
   * 将普通 Cookie 字符串导入到指定域（默认宿主域）
   */
  importFromCookieString(cookieString, domain) {
    if (!cookieString) return;
    const normalizedDomain = this.normalizeDomainInput(domain);
    cookieString.split(';').forEach(part => {
      const trimmed = part.trim();
      if (!trimmed) return;
      const idx = trimmed.indexOf('=');
      if (idx <= 0) return;
      const name = trimmed.slice(0, idx).trim();
      const value = trimmed.slice(idx + 1).trim();
      if (!name) return;

      this.setCookie({
        name,
        value,
        domain: normalizedDomain,
        path: '/',
        hostOnly: true,
        secure: false,
        httpOnly: false
      });
    });
  }

  /**
   * 根据响应头写入 Cookie
   */
  setCookieFromHeader(header, requestUrl) {
    if (!header) return;
    const [nameValue, ...attributeParts] = header.split(';');
    const eqIndex = nameValue.indexOf('=');
    if (eqIndex <= 0) return;

    const name = nameValue.slice(0, eqIndex).trim();
    const value = nameValue.slice(eqIndex + 1).trim();
    if (!name) return;

    const attributes = {};
    attributeParts.forEach(part => {
      const trimmed = part.trim();
      if (!trimmed) return;
      const [rawKey, rawVal] = trimmed.split('=');
      const key = rawKey.trim().toLowerCase();
      if (rawVal === undefined) {
        attributes[key] = true;
      } else {
        attributes[key] = rawVal.trim();
      }
    });

    const urlObj = this.parseUrl(requestUrl);
    const defaultDomain = urlObj.hostname || '';
    const hostOnly = !attributes.domain;
    const normalizedDomain = this.normalizeDomainInput(attributes.domain || defaultDomain);
    const path = attributes.path
      ? attributes.path
      : this.deriveDefaultPath(urlObj.pathname || '/');
    const secure = Boolean(attributes.secure);
    const httpOnly = Boolean(attributes.httponly);

    let expires = null;
    if (attributes['max-age']) {
      const maxAge = parseInt(attributes['max-age'], 10);
      if (!isNaN(maxAge)) {
        expires = Date.now() + maxAge * 1000;
      }
    } else if (attributes.expires) {
      const expiresTime = Date.parse(attributes.expires);
      if (!isNaN(expiresTime)) {
        expires = expiresTime;
      }
    }

    this.setCookie({
      name,
      value,
      domain: normalizedDomain,
      path,
      hostOnly,
      secure,
      httpOnly,
      expires
    });
  }

  /**
   * 写入/覆盖 Cookie；若 value=deleted 或过期则移除
   */
  setCookie(cookie) {
    if (!cookie || !cookie.name) return;
    const normalizedDomain = (cookie.domain || '').toLowerCase();
    const normalizedPath = cookie.path || '/';
    const keyMatcher = existing =>
      existing.name === cookie.name &&
      existing.domain === normalizedDomain &&
      existing.path === normalizedPath;

    const expiresTime = cookie.expires || null;
    const shouldRemove =
      !cookie.value ||
      cookie.value.toLowerCase() === 'deleted' ||
      (expiresTime && expiresTime <= Date.now());

    const idx = this.store.findIndex(keyMatcher);
    if (shouldRemove) {
      if (idx >= 0) {
        this.store.splice(idx, 1);
      }
      return;
    }

    const record = {
      name: cookie.name,
      value: cookie.value,
      domain: normalizedDomain,
      path: normalizedPath || '/',
      secure: Boolean(cookie.secure),
      httpOnly: Boolean(cookie.httpOnly),
      hostOnly: Boolean(cookie.hostOnly),
      expires: expiresTime || null
    };

    if (idx >= 0) {
      this.store[idx] = record;
    } else {
      this.store.push(record);
    }
  }

  /**
   * 为 URL 生成 Cookie Header
   */
  getCookieString(url) {
    const { hostname, pathname, protocol } = this.parseUrl(url);
    if (!hostname) return '';

    const now = Date.now();
    const cookies = this.store.filter(cookie => {
      if (cookie.expires && cookie.expires <= now) return false;
      if (cookie.secure && protocol !== 'https:') return false;
      if (!this.matchDomain(cookie, hostname)) return false;
      if (!this.matchPath(cookie.path, pathname)) return false;
      return true;
    });

    if (cookies.length === 0) return '';
    return cookies.map(cookie => `${cookie.name}=${cookie.value}`).join('; ');
  }

  /**
    * 获取某个 cookie 的值（可指定 URL 做匹配）
    */
  getCookieValue(name, url) {
    if (!name) return '';
    const { hostname, pathname, protocol } = this.parseUrl(
      url || 'https://weibo.com/'
    );
    if (!hostname) return '';

    const now = Date.now();
    for (const cookie of this.store) {
      if (cookie.name !== name) continue;
      if (cookie.expires && cookie.expires <= now) continue;
      if (cookie.secure && protocol !== 'https:') continue;
      if (!this.matchDomain(cookie, hostname)) continue;
      if (!this.matchPath(cookie.path, pathname)) continue;
      return cookie.value;
    }
    return '';
  }

  /**
   * 归一化域输入，支持传入 host 或 URL
   */
  normalizeDomainInput(domain) {
    if (!domain) return '';
    if (domain.startsWith('http')) {
      try {
        const urlObj = new URL(domain);
        return urlObj.hostname.toLowerCase();
      } catch (_) {
        return '';
      }
    }
    return domain.replace(/^\./, '').toLowerCase();
  }

  /**
   * 根据 RFC 默认路径规则推导 Path
   */
  deriveDefaultPath(requestPath) {
    if (!requestPath || !requestPath.startsWith('/')) return '/';
    if (requestPath === '/') return '/';
    const lastSlashIndex = requestPath.lastIndexOf('/');
    if (lastSlashIndex <= 0) return '/';
    return requestPath.slice(0, lastSlashIndex);
  }

  parseUrl(url) {
    if (!url) return { hostname: '', pathname: '/', protocol: 'https:' };
    try {
      const parsed =
        url instanceof URL
          ? url
          : new URL(url.startsWith('http') ? url : `https://${url}`);
      return {
        hostname: parsed.hostname.toLowerCase(),
        pathname: parsed.pathname || '/',
        protocol: parsed.protocol
      };
    } catch (_) {
      return { hostname: '', pathname: '/', protocol: 'https:' };
    }
  }

  matchDomain(cookie, hostname) {
    if (!cookie.domain) return hostname === '';
    if (cookie.hostOnly) {
      return hostname === cookie.domain;
    }
    return (
      hostname === cookie.domain ||
      hostname.endsWith(`.${cookie.domain}`)
    );
  }

  matchPath(cookiePath, requestPath) {
    if (!cookiePath) return true;
    if (requestPath === cookiePath) return true;
    if (requestPath.startsWith(cookiePath)) {
      if (cookiePath.endsWith('/')) return true;
      return requestPath.charAt(cookiePath.length) === '/' || cookiePath === '/';
    }
    return false;
  }
}

module.exports = CookieJar;
