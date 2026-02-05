// 平台发布模块
// 负责所有平台的文章发布和草稿保存

// 执行发布到指定平台
async function publishToPlatform(platformId, article, cookies, draftOnly = false) {
  console.log(`========== 开始${draftOnly ? '保存草稿到' : '发布到'} ${platformId} ==========`);
  console.log('文章标题:', article.title);
  console.log('仅保存草稿:', draftOnly);

  try {
    switch (platformId) {
      case 'zhihu':
        return await publishToZhihu(article, cookies, draftOnly);
      case 'juejin':
        return await publishToJuejin(article, cookies, draftOnly);
      case 'csdn':
        return await publishToCsdn(article, cookies, draftOnly);
      case 'wechat':
        return await publishToWeixin(article, cookies, draftOnly);
      case 'bilibili':
        return await publishToBilibili(article, cookies, draftOnly);
      case 'xiaohongshu':
        return await publishToXiaohongshu(article, cookies, draftOnly);
      case 'yuque':
        return await publishToYuque(article, cookies, draftOnly);
      case 'linuxdo':
        return await publishToLinuxdo(article, cookies, draftOnly);
      default:
        return { success: false, error: '不支持的平台' };
    }
  } catch (error) {
    console.error(`发布到 ${platformId} 失败:`, error);
    return { success: false, error: error.message };
  }
}

// 批量发布到多个平台（并发）
async function publishToMultiplePlatforms(platformIds, article, platformStates, draftOnly = false) {
  const publishPromises = platformIds.map(async (platformId) => {
    const platformState = platformStates[platformId];
    if (!platformState || !platformState.isAuthenticated) {
      return { platform: platformId, success: false, error: '平台未登录' };
    }

    const result = await publishToPlatform(platformId, article, platformState.cookies, draftOnly);
    return { platform: platformId, ...result };
  });

  return await Promise.all(publishPromises);
}

// 知乎发布
async function publishToZhihu(article, cookies, draftOnly = false) {
  // 这里放置知乎发布的具体逻辑
  // 从原 background.js 中迁移
  console.log('知乎发布功能待实现');
  return { success: false, error: '功能迁移中' };
}

// 掘金发布
async function publishToJuejin(article, cookies, draftOnly = false) {
  // 这里放置掘金发布的具体逻辑
  console.log('掘金发布功能待实现');
  return { success: false, error: '功能迁移中' };
}

// CSDN 发布
async function publishToCsdn(article, cookies, draftOnly = false) {
  // 这里放置 CSDN 发布的具体逻辑
  console.log('CSDN 发布功能待实现');
  return { success: false, error: '功能迁移中' };
}

// 微信公众号发布
async function publishToWeixin(article, cookies, draftOnly = false) {
  // 这里放置微信公众号发布的具体逻辑
  console.log('微信公众号发布功能待实现');
  return { success: false, error: '功能迁移中' };
}

// B站专栏发布
async function publishToBilibili(article, cookies, draftOnly = false) {
  // 这里放置 B站专栏发布的具体逻辑
  console.log('B站专栏发布功能待实现');
  return { success: false, error: '功能迁移中' };
}

// 小红书发布
async function publishToXiaohongshu(article, cookies, draftOnly = false) {
  // 这里放置小红书发布的具体逻辑
  console.log('小红书发布功能待实现');
  return { success: false, error: '功能迁移中' };
}

// 语雀发布
async function publishToYuque(article, cookies, draftOnly = false) {
  console.log('========== 开始保存草稿到语雀 ==========');
  console.log('文章标题:', article.title);
  console.log('仅保存草稿:', draftOnly);

  try {
    // 解析 cookie 字符串
    const cookieMap = parseCookieString(cookies);
    const csrfToken = cookieMap['yuque_ctoken'];

    if (!csrfToken) {
      throw new Error('未找到语雀 CSRF token (yuque_ctoken)，请确保已登录语雀');
    }

    // 获取用户信息和知识库
    console.log('正在获取用户信息...');
    const userInfo = await getYuqueUserInfo(csrfToken);
    console.log('用户信息:', userInfo);

    if (!userInfo.books || userInfo.books.length === 0) {
      throw new Error('未找到语雀知识库');
    }

    const firstBook = userInfo.books[0];
    const bookId = firstBook.target_id;
    console.log('使用知识库 ID:', bookId);

    // 创建文档
    console.log('正在创建文档...');
    const createResult = await createYuqueDoc(article.title, bookId, csrfToken);
    const postId = createResult.data.id;
    console.log('文档创建成功, ID:', postId);

    // 处理内容 - 转换 HTML 为 Markdown 并处理图片
    let content = article.html || '';
    content = cleanHtml(content, {
      removeIframes: true,
      removeSvgImages: true,
      removeTags: ['qqmusic'],
      removeAttrs: ['data-reader-unique-id']
    });

    // 处理图片上传
    content = await processYuqueImages(content, postId, csrfToken);
    const markdown = htmlToMarkdown(content);
    console.log('Markdown 转换完成, 长度:', markdown.length);

    // 转换 Markdown 为 Lake 格式
    console.log('正在转换内容格式...');
    const convertResult = await convertToLakeFormat(markdown, csrfToken);
    const lakeContent = convertResult.data.content;
    console.log('Lake 格式转换完成');

    // 保存文档内容
    console.log('正在保存文档内容...');
    await saveYuqueDocContent(postId, lakeContent, csrfToken);
    console.log('文档内容保存成功');

    const draftUrl = `https://www.yuque.com/go/doc/${postId}/edit`;

    return {
      success: true,
      postId: String(postId),
      postUrl: draftUrl,
      draftOnly: true
    };

  } catch (error) {
    console.error('发布到语雀失败:', error);
    return { success: false, error: error.message };
  }
}

// 解析 Cookie 字符串为 Map
function parseCookieString(cookieStr) {
  const cookieMap = {};
  if (!cookieStr) return cookieMap;

  const cookies = cookieStr.split(';');
  for (const cookie of cookies) {
    const [name, ...valueParts] = cookie.trim().split('=');
    if (name && valueParts.length > 0) {
      cookieMap[name] = valueParts.join('=').trim();
    }
  }
  return cookieMap;
}

// 获取语雀用户信息
async function getYuqueUserInfo(csrfToken) {
  const response = await fetch('https://www.yuque.com/api/mine/common_used', {
    method: 'GET',
    credentials: 'include',
    headers: {
      'x-csrf-token': csrfToken,
      'Origin': 'https://www.yuque.com',
      'Referer': 'https://www.yuque.com/dashboard'
    }
  });

  const res = await response.json();

  if (res.data?.books && res.data.books.length > 0) {
    return res.data;
  }

  throw new Error('获取用户信息失败，请确保已登录语雀');
}

// 创建语雀文档
async function createYuqueDoc(title, bookId, csrfToken) {
  const response = await fetch('https://www.yuque.com/api/docs', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-csrf-token': csrfToken,
      'Origin': 'https://www.yuque.com',
      'Referer': 'https://www.yuque.com/dashboard'
    },
    body: JSON.stringify({
      title: title,
      type: 'Doc',
      format: 'lake',
      book_id: bookId,
      status: 0
    })
  });

  const res = await response.json();

  if (!res.data?.id) {
    throw new Error(res.message || '创建文档失败');
  }

  return res;
}

// 转换 Markdown 为 Lake 格式
async function convertToLakeFormat(markdown, csrfToken) {
  const response = await fetch('https://www.yuque.com/api/docs/convert', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-csrf-token': csrfToken,
      'Origin': 'https://www.yuque.com',
      'Referer': 'https://www.yuque.com/dashboard'
    },
    body: JSON.stringify({
      from: 'markdown',
      to: 'lake',
      content: markdown
    })
  });

  const res = await response.json();

  if (!res.data?.content) {
    throw new Error('内容转换失败');
  }

  return res;
}

// 保存语雀文档内容
async function saveYuqueDocContent(postId, lakeContent, csrfToken) {
  const response = await fetch(`https://www.yuque.com/api/docs/${postId}/content`, {
    method: 'PUT',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-csrf-token': csrfToken,
      'Origin': 'https://www.yuque.com',
      'Referer': 'https://www.yuque.com/dashboard'
    },
    body: JSON.stringify({
      format: 'lake',
      body_asl: lakeContent,
      body_html: `<div class="lake-content" typography="classic">${lakeContent}</div>`,
      draft_version: 1,
      edit_type: 'lake',
      save_type: 'user',
      sync_dynamic_data: false,
      target_uuid: null
    })
  });

  const res = await response.json();
  console.log('保存文档响应:', res);
  return res;
}

// 处理语雀文档中的图片
async function processYuqueImages(content, postId, csrfToken) {
  const imgRegex = /<img[^>]+src="([^"]+)"[^>]*>/g;
  let result = content;
  let match;

  const matches = [];
  while ((match = imgRegex.exec(content)) !== null) {
    matches.push(match[1]);
  }

  console.log(`找到 ${matches.length} 张图片需要处理`);

  for (const src of matches) {
    // 跳过已上传的图片和语雀CDN图片
    if (src.includes('yuque.com') || src.includes('cdn.nlark.com')) {
      continue;
    }

    try {
      const uploadResult = await uploadYuqueImage(src, postId, csrfToken);
      result = result.replace(src, uploadResult.url);
      console.log('图片上传成功:', src.substring(0, 50), '->', uploadResult.url.substring(0, 50));
    } catch (error) {
      console.error('图片上传失败:', src.substring(0, 50), error.message);
    }
  }

  return result;
}

// 上传图片到语雀
async function uploadYuqueImage(src, postId, csrfToken) {
  const imageBlob = await copyImageAsBlob(src);

  const formData = new FormData();
  formData.append('file', imageBlob, 'image.jpg');

  const uploadUrl = `https://www.yuque.com/api/upload/attach?attachable_type=Doc&attachable_id=${postId}&type=image`;

  const response = await fetch(uploadUrl, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'x-csrf-token': csrfToken,
      'Origin': 'https://www.yuque.com',
      'Referer': 'https://www.yuque.com/dashboard'
    },
    body: formData
  });

  const res = await response.json();

  if (!res.data?.url) {
    throw new Error('图片上传失败');
  }

  return { url: res.data.url };
}

// 将远程图片复制为 Blob
async function copyImageAsBlob(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;

      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);

      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('图片转换失败'));
        }
      }, 'image/jpeg', 0.92);
    };

    img.onerror = () => {
      reject(new Error('图片加载失败'));
    };

    img.src = src;
  });
}

// 清理 HTML 内容
function cleanHtml(html, options = {}) {
  const {
    removeIframes = false,
    removeSvgImages = false,
    removeTags = [],
    removeAttrs = []
  } = options;

  let result = html;

  // 移除 iframe
  if (removeIframes) {
    result = result.replace(/<iframe[^>]*>[\s\S]*?<\/iframe>/gi, '');
  }

  // 移除 SVG 图片
  if (removeSvgImages) {
    result = result.replace(/<img[^>]*src="[^"]*\.svg[^"]*"[^>]*>/gi, '');
  }

  // 移除指定标签
  for (const tag of removeTags) {
    const regex = new RegExp(`<${tag}[^>]*>[\\s\\S]*?<\\/${tag}>`, 'gi');
    result = result.replace(regex, '');
    const selfClosing = new RegExp(`<${tag}[^>]*\\/>`, 'gi');
    result = result.replace(selfClosing, '');
  }

  // 移除指定属性
  for (const attr of removeAttrs) {
    const regex = new RegExp(`\\s*${attr}=["'][^"']*["']`, 'gi');
    result = result.replace(regex, '');
  }

  return result;
}

// HTML 转 Markdown (简化版)
function htmlToMarkdown(html) {
  let markdown = html;

  // 标题转换
  markdown = markdown.replace(/<h1[^>]*>([^<]+)<\/h1>/gi, '# $1\n\n');
  markdown = markdown.replace(/<h2[^>]*>([^<]+)<\/h2>/gi, '## $1\n\n');
  markdown = markdown.replace(/<h3[^>]*>([^<]+)<\/h3>/gi, '### $1\n\n');
  markdown = markdown.replace(/<h4[^>]*>([^<]+)<\/h4>/gi, '#### $1\n\n');
  markdown = markdown.replace(/<h5[^>]*>([^<]+)<\/h5>/gi, '##### $1\n\n');
  markdown = markdown.replace(/<h6[^>]*>([^<]+)<\/h6>/gi, '###### $1\n\n');

  // 粗体和斜体
  markdown = markdown.replace(/<strong[^>]*>([^<]+)<\/strong>/gi, '**$1**');
  markdown = markdown.replace(/<b[^>]*>([^<]+)<\/b>/gi, '**$1**');
  markdown = markdown.replace(/<em[^>]*>([^<]+)<\/em>/gi, '*$1*');
  markdown = markdown.replace(/<i[^>]*>([^<]+)<\/i>/gi, '*$1*');

  // 删除线
  markdown = markdown.replace(/<del[^>]*>([^<]+)<\/del>/gi, '~~$1~~');
  markdown = markdown.replace(/<s[^>]*>([^<]+)<\/s>/gi, '~~$1~~');

  // 链接
  markdown = markdown.replace(/<a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/gi, '[$2]($1)');

  // 图片
  markdown = markdown.replace(/<img[^>]*src="([^"]+)"[^>]*alt="([^"]+)"[^>]*>/gi, '![$2]($1)');
  markdown = markdown.replace(/<img[^>]*src="([^"]+)"[^>]*>/gi, '![]($1)');

  // 段落
  markdown = markdown.replace(/<p[^>]*>([^<]+)<\/p>/gi, '$1\n\n');
  markdown = markdown.replace(/<br\s*\/?>/gi, '\n');

  // 无序列表
  markdown = markdown.replace(/<ul[^>]*>/gi, '\n');
  markdown = markdown.replace(/<\/ul>/gi, '\n');
  markdown = markdown.replace(/<li[^>]*>([^<]+)<\/li>/gi, '- $1\n');

  // 有序列表
  markdown = markdown.replace(/<ol[^>]*>/gi, '\n');
  markdown = markdown.replace(/<\/ol>/gi, '\n');
  markdown = markdown.replace(/<li[^>]*>([^<]+)<\/li>/gi, '1. $1\n');

  // 引用
  markdown = markdown.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (match, content) => {
    const lines = content.trim().split('\n');
    return lines.map(line => `> ${line}`).join('\n') + '\n\n';
  });

  // 代码块
  markdown = markdown.replace(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/gi, '```\n$1```\n\n');
  markdown = markdown.replace(/<code[^>]*>([^<]+)<\/code>/gi, '`$1`');

  // 水平线
  markdown = markdown.replace(/<hr\s*\/?>/gi, '\n---\n\n');

  // 移除剩余标签但保留内容
  markdown = markdown.replace(/<[^>]+>/g, '');

  // 转换 HTML 实体
  markdown = markdown.replace(/&nbsp;/g, ' ');
  markdown = markdown.replace(/&amp;/g, '&');
  markdown = markdown.replace(/&lt;/g, '<');
  markdown = markdown.replace(/&gt;/g, '>');
  markdown = markdown.replace(/&quot;/g, '"');
  markdown = markdown.replace(/&#39;/g, "'");

  // 清理多余空白
  markdown = markdown.replace(/\n{3,}/g, '\n\n');
  markdown = markdown.trim();

  return markdown;
}

// Linux.do 发布
async function publishToLinuxdo(article, cookies, draftOnly = false) {
  // 这里放置 Linux.do 发布的具体逻辑
  console.log('Linux.do 发布功能待实现');
  return { success: false, error: '功能迁移中' };
}

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    publishToPlatform,
    publishToMultiplePlatforms,
    publishToZhihu,
    publishToJuejin,
    publishToCsdn,
    publishToWeixin,
    publishToBilibili,
    publishToXiaohongshu,
    publishToYuque,
    publishToLinuxdo
  };
}
