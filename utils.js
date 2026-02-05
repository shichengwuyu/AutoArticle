// 文章同步助手 - 工具函数库
// 存放通用工具函数，避免重复代码

const Utils = {
  // ============ Cookie 处理工具 ============

  /**
   * 格式化 Cookie 数组为字符串
   * @param {Array} cookies - Cookie 数组
   * @returns {string} 格式化后的 Cookie 字符串
   */
  formatCookies(cookies) {
    if (!Array.isArray(cookies)) return '';
    return cookies.map(c => `${c.name}=${c.value}`).join('; ');
  },

  /**
   * 解析 Cookie 字符串为 Map
   * @param {string} cookieStr - Cookie 字符串
   * @returns {Object} Cookie Map
   */
  parseCookieString(cookieStr) {
    const cookieMap = {};
    if (!cookieStr || typeof cookieStr !== 'string') return cookieMap;

    const cookies = cookieStr.split(';');
    for (const cookie of cookies) {
      const [name, ...valueParts] = cookie.trim().split('=');
      if (name && valueParts.length > 0) {
        cookieMap[name] = valueParts.join('=').trim();
      }
    }
    return cookieMap;
  },

  // ============ HTML/Markdown 转换工具 ============

  /**
   * 清理 HTML 内容
   * @param {string} html - HTML 字符串
   * @param {Object} options - 清理选项
   * @returns {string} 清理后的 HTML
   */
  cleanHtml(html, options = {}) {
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
  },

  /**
   * HTML 转 Markdown（简化版）
   * @param {string} html - HTML 字符串
   * @returns {string} Markdown 字符串
   */
  htmlToMarkdown(html) {
    if (!html) return '';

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
    markdown = markdown.replace(/<img[^>]*src="([^"]+)"[^>]*alt="([^"]*)"[^>]*>/gi, '![$2]($1)');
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
  },

  /**
   * Markdown 转 HTML（增强版）
   * @param {string} markdown - Markdown 字符串
   * @returns {string} HTML 字符串
   */
  markdownToHtml(markdown) {
    if (!markdown) return '<p style="color: var(--text-muted); text-align: center;">暂无内容</p>';

    let html = markdown;

    // 预处理：保护代码块内容
    const codeBlocks = [];
    html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (match, lang, code) => {
      codeBlocks.push({ lang, code: code.trim() });
      return `___CODE_BLOCK_${codeBlocks.length - 1}___`;
    });

    // 处理行内代码（必须在代码块之后）
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

    // 处理标题（从大到小）
    html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
    html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
    html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');

    // 处理粗体和斜体
    html = html.replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>');
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
    html = html.replace(/___(.*?)___/g, '<strong>$1</strong>');
    html = html.replace(/__(.*?)__/g, '<strong>$1</strong>');
    html = html.replace(/_(.*?)_/g, '<em>$1</em>');
    html = html.replace(/~~(.*?)~~/g, '<del>$1</del>');

    // 处理删除线
    html = html.replace(/~~(.*?)~~/g, '<del>$1</del>');

    // 处理引用
    html = html.replace(/^> (.*$)/gim, '<blockquote>$1</blockquote>');
    html = html.replace(/^>\s*$/gim, '<br>');

    // 处理水平线
    html = html.replace(/^[-*_]{3,}$/gim, '<hr>');

    // 处理无序列表
    html = html.replace(/^[-*+] (.*$)/gim, '<ul>\n<li>$1</li>\n</ul>');
    html = html.replace(/<\/ul>\n<ul>/g, '');

    // 处理有序列表
    html = html.replace(/^\d+\. (.*$)/gim, '<ol>\n<li>$1</li>\n</ol>');
    html = html.replace(/<\/ol>\n<ol>/g, '');

    // 处理链接
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');

    // 处理图片
    html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" loading="lazy">');

    // 处理脚注
    html = html.replace(/\[\^(\w+)\]/g, '<sup id="fnref:$1"><a href="#fn:$1" rel="footnote">$1</a></sup>');

    // 处理表格（简化版）
    html = html.replace(/\|(.+)\|/g, (match) => {
      const cells = match.split('|').filter(c => c.trim());
      if (cells.every(c => c.trim().startsWith('-') || c.trim() === '')) {
        return ''; // 跳过表头分隔行
      }
      const row = cells.map(cell => `<td>${cell.trim()}</td>`).join('');
      return `<tr>${row}</tr>`;
    });

    // 恢复代码块（保留格式）
    codeBlocks.forEach((block, index) => {
      const code = this.escapeHtml(block.code).replace(/\n/g, '<br>');
      html = html.replace(`___CODE_BLOCK_${index}___`,
        `<pre><code class="language-${block.lang}">${code}</code></pre>`);
    });

    // 处理段落
    const paragraphs = html.split(/\n\n+/);
    html = paragraphs.map(p => {
      p = p.trim();
      if (!p) return '';

      // 如果已经是 HTML 标签，不处理
      if (p.startsWith('<h1') || p.startsWith('<h2') || p.startsWith('<h3') ||
          p.startsWith('<pre') || p.startsWith('<blockquote') ||
          p.startsWith('<ul') || p.startsWith('<ol') ||
          p.startsWith('<hr') || p.startsWith('<tr')) {
        return p;
      }

      // 清理空的列表标签
      if (p === '<ul></ul>' || p === '<ol></ol>') return '';

      return `<p>${p}</p>`;
    }).filter(p => p).join('');

    // 清理连续的 br 标签
    html = html.replace(/(<br>\s*){3,}/g, '<br><br>');

    return html || '<p style="color: var(--text-muted); text-align: center;">无法渲染内容</p>';
  },

  // ============ HTML 转义工具 ============

  /**
   * HTML 转义
   * @param {string} text - 原始文本
   * @returns {string} 转义后的文本
   */
  escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  },

  /**
   * 反转义 HTML
   * @param {string} html - HTML 字符串
   * @returns {string} 反转义后的文本
   */
  unescapeHtml(html) {
    if (!html) return '';
    const div = document.createElement('div');
    div.innerHTML = html;
    return div.textContent;
  },

  // ============ 图片处理工具 ============

  /**
   * 将远程图片复制为 Data URL（绕过防盗链）
   * @param {string} src - 图片 URL
   * @param {Object} options - 配置选项
   * @returns {Promise<string|null>} Data URL 或 null
   */
  async copyImageToDataUrl(src, options = {}) {
    const { timeout = 10000, quality = 0.92 } = options;

    return new Promise((resolve) => {
      const img = new Image();

      // 设置跨域属性
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';

      const timeoutId = setTimeout(() => {
        console.log('[ArticleSync] Image load timeout:', src.substring(0, 80));
        resolve(null);
      }, timeout);

      img.onload = () => {
        clearTimeout(timeoutId);

        try {
          const canvas = document.createElement('canvas');
          const width = img.naturalWidth || img.width || 800;
          const height = img.naturalHeight || img.height || 600;
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            console.log('[ArticleSync] Canvas context failed');
            resolve(null);
            return;
          }

          ctx.drawImage(img, 0, 0, width, height);

          const dataUrl = canvas.toDataURL('image/jpeg', quality);

          if (dataUrl && dataUrl.length > 100) {
            console.log('[ArticleSync] Image copied:', src.substring(0, 50), `(${width}x${height})`);
            resolve(dataUrl);
          } else {
            console.log('[ArticleSync] Canvas toDataURL returned empty');
            resolve(null);
          }
        } catch (e) {
          console.log('[ArticleSync] Canvas error:', e.message);
          resolve(null);
        }
      };

      img.onerror = () => {
        clearTimeout(timeoutId);
        console.log('[ArticleSync] Image load error:', src.substring(0, 80));
        resolve(null);
      };

      try {
        const url = new URL(src, window.location.href);
        img.src = url.href;
      } catch (e) {
        console.log('[ArticleSync] Invalid URL:', src.substring(0, 80));
        resolve(null);
      }
    });
  },

  /**
   * 将远程图片复制为 Blob
   * @param {string} src - 图片 URL
   * @returns {Promise<Blob>} 图片 Blob
   */
  async copyImageAsBlob(src) {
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
  },

  // ============ 平台检测工具 ============

  /**
   * 检测当前平台
   * @param {string} url - 页面 URL
   * @returns {string|null} 平台 ID 或 null
   */
  detectPlatform(url) {
    if (!url) return null;
    if (url.includes('zhihu.com')) return 'zhihu';
    if (url.includes('juejin.cn')) return 'juejin';
    if (url.includes('csdn.net')) return 'csdn';
    if (url.includes('weixin.qq.com')) return 'wechat';
    if (url.includes('bilibili.com')) return 'bilibili';
    if (url.includes('xiaohongshu.com')) return 'xiaohongshu';
    if (url.includes('yuque.com')) return 'yuque';
    if (url.includes('linux.do')) return 'linuxdo';
    return null;
  },

  /**
   * 检查 URL 是否匹配平台域名
   * @param {string} url - 要检查的 URL
   * @param {Object} platform - 平台配置
   * @returns {boolean} 是否匹配
   */
  isPlatformUrl(url, platform) {
    if (!url || !platform || !platform.domains) return false;
    return platform.domains.some(domain => url.includes(domain));
  },

  // ============ 异步工具 ============

  /**
   * 带超时的 Promise
   * @param {Promise} promise - 原始 Promise
   * @param {number} timeoutMs - 超时时间（毫秒）
   * @param {string} errorMessage - 超时错误信息
   * @returns {Promise} 带超时的 Promise
   */
  async withTimeout(promise, timeoutMs, errorMessage = '操作超时') {
    return Promise.race([
      promise,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error(errorMessage)), timeoutMs)
      )
    ]);
  },

  /**
   * 延迟执行
   * @param {number} ms - 延迟毫秒数
   * @returns {Promise<void>}
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  },

  // ============ 存储工具 ============

  /**
   * 从 Chrome 存储获取数据
   * @param {string} key - 存储键名
   * @param {*} defaultValue - 默认值
   * @returns {Promise<*>} 存储的数据
   */
  async getStorage(key, defaultValue = null) {
    try {
      const result = await chrome.storage.local.get(key);
      return result[key] !== undefined ? result[key] : defaultValue;
    } catch (error) {
      console.error('获取存储失败:', error);
      return defaultValue;
    }
  },

  /**
   * 保存数据到 Chrome 存储
   * @param {string} key - 存储键名
   * @param {*} value - 要存储的数据
   * @returns {Promise<boolean>} 是否成功
   */
  async setStorage(key, value) {
    try {
      await chrome.storage.local.set({ [key]: value });
      return true;
    } catch (error) {
      console.error('保存存储失败:', error);
      return false;
    }
  },

  // ============ 字符串工具 ============

  /**
   * 截断字符串
   * @param {string} str - 原始字符串
   * @param {number} maxLength - 最大长度
   * @param {string} suffix - 后缀
   * @returns {string} 截断后的字符串
   */
  truncate(str, maxLength, suffix = '...') {
    if (!str || str.length <= maxLength) return str;
    return str.substring(0, maxLength - suffix.length) + suffix;
  },

  /**
   * 生成唯一 ID
   * @returns {string} 唯一 ID
   */
  generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }
};

// 导出工具函数
if (typeof module !== 'undefined' && module.exports) {
  module.exports = Utils;
}
