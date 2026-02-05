// 平台登录验证模块
// 负责所有平台的登录状态检测

// 平台配置
const PLATFORMS = {
  zhihu: {
    name: '知乎',
    domains: ['zhihu.com', 'zhuanlan.zhihu.com'],
    apiBase: 'https://zhuanlan.zhihu.com/api'
  },
  juejin: {
    name: '掘金',
    domains: ['juejin.cn'],
    apiBase: 'https://api.juejin.cn',
    capabilities: ['draft', 'markdown', 'categories', 'tags'],
    imageUpload: 'imagex',
    homepage: 'https://juejin.cn'
  },
  csdn: {
    name: 'CSDN',
    domains: ['csdn.net'],
    apiBase: 'https://blog-console-api.csdn.net'
  },
  wechat: {
    name: '微信公众号',
    domains: ['mp.weixin.qq.com'],
    apiBase: 'https://mp.weixin.qq.com'
  },
  bilibili: {
    name: 'B站专栏',
    domains: ['bilibili.com', 'member.bilibili.com'],
    apiBase: 'https://member.bilibili.com'
  },
  xiaohongshu: {
    name: '小红书',
    domains: ['xiaohongshu.com', 'creator.xiaohongshu.com'],
    apiBase: 'https://creator.xiaohongshu.com'
  },
  yuque: {
    name: '语雀',
    domains: ['yuque.com'],
    apiBase: 'https://www.yuque.com'
  },
  linuxdo: {
    name: 'Linux.do',
    domains: ['linux.do'],
    apiBase: 'https://linux.do'
  }
};

// Cookie 工具函数
async function getCookies(url) {
  try {
    const cookies = await chrome.cookies.getAll({ url });
    return cookies || [];
  } catch (error) {
    console.error('获取 Cookie 失败:', error);
    return [];
  }
}

function formatCookies(cookies) {
  return cookies.map(c => `${c.name}=${c.value}`).join('; ');
}

// 检查单个平台的登录状态
async function checkPlatformAuth(platformId) {
  const platform = PLATFORMS[platformId];
  if (!platform) {
    return { platformId, isAuthenticated: false, error: '平台不存在' };
  }

  try {
    // 获取该平台的所有域名下的 cookie
    const allCookies = [];
    for (const domain of platform.domains) {
      const cookies = await getCookies(`https://${domain}`);
      allCookies.push(...cookies);
    }

    if (allCookies.length === 0) {
      return { platformId, isAuthenticated: false, error: '未找到 cookie' };
    }

    const cookieStr = formatCookies(allCookies);

    // 根据平台调用不同的验证 API
    let authResult;
    switch (platformId) {
      case 'zhihu':
        authResult = await checkZhihuAuth(cookieStr);
        break;
      case 'juejin':
        authResult = await checkJuejinAuth(cookieStr);
        break;
      case 'csdn':
        authResult = await checkCsdnAuth(cookieStr);
        break;
      case 'wechat':
        authResult = await checkWeixinAuth(cookieStr);
        break;
      case 'bilibili':
        authResult = await checkBilibiliAuth(cookieStr);
        break;
      case 'xiaohongshu':
        authResult = await checkXiaohongshuAuth(cookieStr);
        break;
      case 'yuque':
        authResult = await checkYuqueAuth(cookieStr);
        break;
      case 'linuxdo':
        authResult = await checkLinuxdoAuth(cookieStr);
        break;
      default:
        // 对于其他平台，只要有 cookie 就认为可能已登录
        authResult = { isAuthenticated: true, username: null };
    }

    return {
      platformId,
      platformName: platform.name,
      isAuthenticated: authResult.isAuthenticated,
      username: authResult.username,
      cookies: cookieStr,
      cookieCount: allCookies.length
    };
  } catch (error) {
    console.error(`检查 ${platform.name} 登录状态失败:`, error);
    return { platformId, isAuthenticated: false, error: error.message };
  }
}

// 检查知乎登录状态
async function checkZhihuAuth(cookies) {
  try {
    if (!cookies || !cookies.includes('z_c0')) {
      return { isAuthenticated: false, error: '缺少必要的登录凭证' };
    }

    const response = await fetch('https://www.zhihu.com/api/v4/me', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'zh-CN,zh;q=0.9'
      }
    });

    if (!response.ok) {
      return { isAuthenticated: false, error: `HTTP ${response.status}` };
    }

    const data = await response.json();
    if (data.id) {
      return { 
        isAuthenticated: true, 
        username: data.name || data.id,
        userId: data.id
      };
    }
    return { isAuthenticated: false, error: '未获取到用户信息' };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查掘金登录状态
async function checkJuejinAuth(cookies) {
  try {
    const response = await fetch('https://api.juejin.cn/user_api/v1/user/get', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json, text/plain, */*'
      }
    });

    if (!response.ok) {
      return { isAuthenticated: false };
    }

    const data = await response.json();
    if (data.data && data.data.user_id) {
      return { isAuthenticated: true, username: data.data.user_name };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查 CSDN 登录状态
async function checkCsdnAuth(cookies) {
  try {
    const response = await fetch('https://blog-console-api.csdn.net/v1/user/info', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json, text/plain, */*'
      }
    });

    if (!response.ok) {
      return { isAuthenticated: false };
    }

    const data = await response.json();
    if (data.data && data.data.id) {
      return { isAuthenticated: true, username: data.data.nickName };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查微信公众号登录状态
async function checkWeixinAuth(cookies) {
  try {
    const response = await fetch('https://mp.weixin.qq.com/cgi-bin/home?t=home/index&lang=zh_CN', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
      }
    });

    if (!response.ok) {
      return { isAuthenticated: false };
    }

    const html = await response.text();
    // 检查页面中是否包含用户信息
    if (html.includes('nickname') || html.includes('user_name')) {
      return { isAuthenticated: true, username: null };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查 Bilibili 登录状态
async function checkBilibiliAuth(cookies) {
  try {
    const response = await fetch('https://api.bilibili.com/x/web-interface/nav', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Referer': 'https://www.bilibili.com'
      }
    });

    if (!response.ok) {
      return { isAuthenticated: false };
    }

    const data = await response.json();
    if (data.data && data.data.isLogin) {
      return { 
        isAuthenticated: true, 
        username: data.data.uname 
      };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查小红书登录状态
async function checkXiaohongshuAuth(cookies) {
  try {
    const response = await fetch('https://creator.xiaohongshu.com/api/user/info', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Referer': 'https://creator.xiaohongshu.com'
      }
    });

    if (!response.ok) {
      return { isAuthenticated: false };
    }

    const data = await response.json();
    if (data.data && data.data.user_id) {
      return { isAuthenticated: true, username: data.data.nickname };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查语雀登录状态
async function checkYuqueAuth(cookies) {
  try {
    const response = await fetch('https://www.yuque.com/api/v2/user', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json, text/plain, */*',
        'X-Requested-With': 'XMLHttpRequest'
      }
    });

    if (!response.ok) {
      return { isAuthenticated: false };
    }

    const data = await response.json();
    if (data.data && data.data.id) {
      return { isAuthenticated: true, username: data.data.name };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查 Linux.do 登录状态
async function checkLinuxdoAuth(cookies) {
  try {
    const response = await fetch('https://linux.do/latest', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Referer': 'https://linux.do/'
      }
    });

    if (!response.ok) {
      return { isAuthenticated: false, error: '请求失败' };
    }

    const html = await response.text();

    // 获取 class="hidden" 的 data-preloaded 元素
    // 只要能匹配到，就说明已登录
    const preloadedMatch = html.match(/<div class="hidden" id="data-preloaded" data-preloaded="([^"]*)"/);

    if (!preloadedMatch) {
      return { isAuthenticated: false, error: '未登录' };
    }

    // 解码 HTML entities
    const preloadedData = preloadedMatch[1]
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');

    // 从 linux.do/945/{size} 格式中提取用户名
    const userPathMatch = preloadedData.match(/linux\.do\/(\d+)\/\{size\}/);
    const username = userPathMatch ? userPathMatch[1] : null;

    return {
      isAuthenticated: true,
      username: username
    };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 批量检测所有平台的登录状态
async function checkAllPlatformsAuth() {
  const platformIds = Object.keys(PLATFORMS);
  const promises = platformIds.map(id => checkPlatformAuth(id));
  return await Promise.all(promises);
}

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    PLATFORMS,
    checkPlatformAuth,
    checkAllPlatformsAuth,
    checkZhihuAuth,
    checkJuejinAuth,
    checkCsdnAuth,
    checkWeixinAuth,
    checkBilibiliAuth,
    checkXiaohongshuAuth,
    checkYuqueAuth,
    checkLinuxdoAuth
  };
}
