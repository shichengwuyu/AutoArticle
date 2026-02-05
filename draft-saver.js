/**
 * 微信公众号草稿保存模块
 * 复用 wechatsync 项目的 URL 和逻辑
 * @see d:\ideal\win2021-2025\UpdateAuto\temp\wechatsync\packages\core\src\adapters\platforms\weixin.ts
 */

// ============ 常量定义（与 wechatsync 保持一致） ============

const WEIXIN_URLS = {
  // 主页，用于获取 token
  HOME: 'https://mp.weixin.qq.com/',
  // 发布/保存草稿接口
  OPERATE_APPMSG: 'https://mp.weixin.qq.com/cgi-bin/operate_appmsg',
  // 图片上传接口
  UPLOAD_IMAGE: 'https://mp.weixin.qq.com/cgi-bin/filetransfer',
  // 草稿编辑页面
  DRAFT_EDIT: 'https://mp.weixin.qq.com/cgi-bin/appmsg',
};

// 微信公众号的默认 CSS 样式（与 wechatsync 保持一致）
const WEIXIN_CSS = `
p {
  color: rgb(51, 51, 51);
  font-size: 15px;
  line-height: 1.75em;
  margin: 0 0 1em 0;
}
h1, h2, h3, h4, h5, h6 {
  font-weight: bold;
}
h1 { font-size: 1.25em; line-height: 1.4em; margin: 1em 0 0.5em 0; }
h2 { font-size: 1.125em; margin: 1em 0 0.5em 0; }
h3 { font-size: 1.05em; margin: 0.8em 0 0.4em 0; }
h4, h5, h6 { font-size: 1em; margin: 0.8em 0 0.4em 0; }
li p { margin: 0; }
ul, ol { margin: 1em 0; padding-left: 2em; }
li { margin-bottom: 0.4em; }
pre, tt, code, kbd, samp { font-family: monospace; }
pre { white-space: pre; margin: 1em 0; }
blockquote { border-left: 4px solid #ddd; padding-left: 1em; margin: 1em 0; color: #666; }
hr { border: none; border-top: 1px solid #ddd; margin: 1.5em 0; }
i, cite, em, var, address { font-style: italic; }
b, strong { font-weight: bolder; }
`;

// 错误码映射（与 wechatsync 保持一致）
const WEIXIN_ERROR_MAP = {
  [-6]: '请输入验证码',
  [-8]: '请输入验证码',
  [-1]: '系统错误，请注意备份内容后重试',
  [-2]: '参数错误，请注意备份内容后重试',
  [-5]: '服务错误，请注意备份内容后重试',
  [-99]: '内容超出字数，请调整',
  [-206]: '服务负荷过大，请稍后重试',
  [200002]: '参数错误，请注意备份内容后重试',
  [200003]: '登录态超时，请重新登录',
  [412]: '图文中含非法外链',
  [62752]: '可能含有具备安全风险的链接，请检查',
  [64502]: '你输入的微信号不存在',
  [64505]: '发送预览失败，请稍后再试',
  [64506]: '保存失败，链接不合法',
  [64507]: '内容不能包含外部链接',
  [64562]: '请勿插入非微信域名的链接',
  [64509]: '正文中不能包含超过3个视频',
  [64515]: '当前素材非最新内容，请重新打开并编辑',
  [64702]: '标题超出64字长度限制',
  [64703]: '摘要超出120字长度限制',
  [64705]: '内容超出字数，请调整',
  [10806]: '正文不能有违规内容，请重新编辑',
  [10807]: '内容不能违反公众平台协议',
  [220001]: '素材管理中的存储数量已达上限',
  [220002]: '图片库已达到存储上限',
};

// ============ 工具函数 ============

/**
 * 延迟函数
 */
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * 格式化错误信息
 */
function formatWeixinError(res) {
  const ret = res.ret ?? res.base_resp?.ret;
  return WEIXIN_ERROR_MAP[ret] || `同步失败 (错误码: ${ret})`;
}

/**
 * 移除外部链接（微信不允许非微信域名的链接）
 * 将 <a href="外部链接">文字</a> 转换为 文字
 */
function stripExternalLinks(content) {
  return content.replace(
    /<a\s+[^>]*href=["']([^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi,
    (match, href, text) => {
      // 保留微信域名的链接
      if (href && (
        href.includes('mp.weixin.qq.com') ||
        href.includes('weixin.qq.com') ||
        href.startsWith('#') ||
        href.startsWith('javascript:')
      )) {
        return match;
      }
      // 外部链接只保留文字
      return text;
    }
  );
}

/**
 * 清理 HTML 内容
 */
function cleanHtml(content, options = {}) {
  let result = content;

  // 移除 iframe
  if (options.removeIframes !== false) {
    result = result.replace(/<iframe[^>]*>[\s\S]*?<\/iframe>/gi, '');
    result = result.replace(/<iframe[^>]*\/>/gi, '');
  }

  // 移除 SVG 图片
  if (options.removeSvgImages !== false) {
    result = result.replace(/<img[^>]+src="[^"]*\.svg"[^>]*>/gi, '');
  }

  // 移除指定标签
  if (options.removeTags) {
    options.removeTags.forEach(tag => {
      const regex = new RegExp(`<${tag}[^>]*>[\\s\\S]*?<\\/${tag}>`, 'gi');
      result = result.replace(regex, '');
      const selfClosing = new RegExp(`<${tag}[^>]*\/?>`, 'gi');
      result = result.replace(selfClosing, '');
    });
  }

  // 移除指定属性
  if (options.removeAttrs) {
    options.removeAttrs.forEach(attr => {
      if (attr === 'data-*') {
        result = result.replace(/\s*data-[\w-]+="[^"]*"/gi, '');
      } else {
        const regex = new RegExp(`\\s*${attr}="[^"]*"`, 'gi');
        result = result.replace(regex, '');
      }
    });
  }

  return result;
}

/**
 * 处理 LaTeX 公式
 */
function isLatexFormula(text) {
  if (/[\\^_{}]/.test(text)) return true;
  if (/[α-ωΑ-Ω]/.test(text)) return true;
  if (/[∑∏∫∂∇∞≠≤≥±×÷√]/.test(text)) return true;
  return false;
}

function processLatex(content) {
  const LATEX_API = 'https://latex.codecogs.com/png.latex';

  content = content.replace(/\$\$([^$]+)\$\$/g, (match, latex) => {
    if (!isLatexFormula(latex)) return match;
    const encoded = encodeURIComponent(latex.trim());
    return `<p style="text-align: center;"><img src="${LATEX_API}?\\dpi{150}${encoded}" alt="formula" style="vertical-align: middle; max-width: 100%;"></p>`;
  });

  content = content.replace(/\$([^$]+)\$/g, (match, latex) => {
    if (!isLatexFormula(latex)) return match;
    const encoded = encodeURIComponent(latex.trim());
    return `<img src="${LATEX_API}?\\dpi{120}${encoded}" alt="formula" style="vertical-align: middle;">`;
  });

  return content;
}

/**
 * 处理内容样式（内联 CSS）
 */
function processContent(content) {
  // 简单实现：添加外层 section 包装
  const wrapped = `<section style="margin-left: 6px; margin-right: 6px; line-height: 1.75em;">${content}</section>`;
  return wrapped;
}

/**
 * Markdown 转 HTML（简单实现）
 */
function markdownToHtml(markdown) {
  if (!markdown) return '';

  let html = markdown
    // 代码块
    .replace(/```(\w+)?\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>')
    // 行内代码
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    // 标题
    .replace(/^### (.*$)/gim, '<h3>$1</h3>')
    .replace(/^## (.*$)/gim, '<h2>$1</h2>')
    .replace(/^# (.*$)/gim, '<h1>$1</h1>')
    // 粗体和斜体
    .replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    // 删除线
    .replace(/~~(.*?)~~/g, '<del>$1</del>')
    // 引用
    .replace(/^> (.*$)/gim, '<blockquote>$1</blockquote>')
    // 无序列表
    .replace(/^\* (.*$)/gim, '<ul><li>$1</li></ul>')
    .replace(/^- (.*$)/gim, '<ul><li>$1</li></ul>')
    // 有序列表
    .replace(/^\d+\. (.*$)/gim, '<ol><li>$1</li></ol>')
    // 链接
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
    // 图片
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" />')
    // 水平线
    .replace(/^---$/gim, '<hr />')
    // 段落（将连续换行转换为段落）
    .replace(/\n\n/g, '</p><p>');

  // 确保段落包装
  if (!html.startsWith('<')) {
    html = '<p>' + html + '</p>';
  }

  // 合并相邻的列表项
  html = html.replace(/<\/ul>\s*<ul>/g, '');
  html = html.replace(/<\/ol>\s*<ol>/g, '');

  return html;
}

// ============ 核心类 ============

class WeixinDraftSaver {
  constructor() {
    this.token = null;
    this.ticket = null;
    this.userName = null;
    this.nickName = null;
    this.svrTime = null;
    this.avatar = null;
    this.cookies = null;
  }

  /**
   * 检查登录状态并获取必要参数
   * 复用 wechatsync 的 checkAuth 逻辑
   */
  async checkAuth(cookies) {
    try {
      this.cookies = cookies;

      const response = await fetch(WEIXIN_URLS.HOME, {
        method: 'GET',
        headers: {
          'Cookie': cookies,
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });

      const html = await response.text();

      // 提取 token（与 wechatsync 完全一致的匹配逻辑）
      const tokenMatch = html.match(/data:\s*\{[\s\S]*?t:\s*["']([^"']+)["']/);
      if (!tokenMatch) {
        console.log('[WeixinDraftSaver] No token found');
        return { isAuthenticated: false };
      }

      // 提取其他参数（与 wechatsync 一致）
      const ticketMatch = html.match(/ticket:\s*["']([^"']+)["']/);
      const userNameMatch = html.match(/user_name:\s*["']([^"']+)["']/);
      const nickNameMatch = html.match(/nick_name:\s*["']([^"']+)["']/);
      const timeMatch = html.match(/time:\s*["'](\d+)["']/);
      const headImgMatch = html.match(/head_img:\s*['"]([^'"]+)['"]/);

      // 尝试从头像获取
      const avatarMatch = html.match(/class="weui-desktop-account__thumb"[^>]*src="([^"]+)"/);
      let avatar = avatarMatch ? avatarMatch[1] : (headImgMatch ? headImgMatch[1] : '');
      if (avatar.startsWith('http://')) {
        avatar = avatar.replace('http://', 'https://');
      }

      this.token = tokenMatch[1];
      this.ticket = ticketMatch ? ticketMatch[1] : '';
      this.userName = userNameMatch ? userNameMatch[1] : '';
      this.nickName = nickNameMatch ? nickNameMatch[1] : '';
      this.svrTime = timeMatch ? Number(timeMatch[1]) : Date.now() / 1000;
      this.avatar = avatar;

      console.log('[WeixinDraftSaver] Auth info:', {
        userName: this.userName,
        nickName: this.nickName,
        hasToken: !!this.token,
      });

      return {
        isAuthenticated: true,
        userId: this.userName,
        username: this.nickName,
        avatar: this.avatar,
      };
    } catch (error) {
      console.error('[WeixinDraftSaver] checkAuth error:', error);
      return { isAuthenticated: false, error: error.message };
    }
  }

  /**
   * 处理图片上传
   * 复用 wechatsync 的 uploadImageByUrl 逻辑
   */
  async uploadImageByUrl(src) {
    if (!this.token || !this.userName) {
      throw new Error('未登录');
    }

    // 下载图片为 Blob
    const imageBlob = await this.downloadImageAsBlob(src);

    const formData = new FormData();
    const timestamp = Date.now();
    const fileName = `${timestamp}.jpg`;

    formData.append('type', imageBlob.type || 'image/jpeg');
    formData.append('id', String(timestamp));
    formData.append('name', fileName);
    formData.append('lastModifiedDate', new Date().toString());
    formData.append('size', String(imageBlob.size));
    formData.append('file', imageBlob, fileName);

    const seq = Date.now();

    // 构建上传 URL（与 wechatsync 一致）
    const uploadUrl = `${WEIXIN_URLS.UPLOAD_IMAGE}?action=upload_material&f=json&scene=8&writetype=doublewrite&groupid=1&ticket_id=${this.userName}&ticket=${this.ticket}&svr_time=${this.svrTime}&token=${this.token}&lang=zh_CN&seq=${seq}&t=${Math.random()}`;

    const response = await fetch(uploadUrl, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Cookie': this.cookies,
      },
      body: formData,
    });

    const res = await response.json();

    console.log('[WeixinDraftSaver] Image upload response:', res);

    if (res.base_resp?.err_msg !== 'ok' || !res.cdn_url) {
      throw new Error('图片上传失败: ' + src);
    }

    return {
      url: res.cdn_url,
    };
  }

  /**
   * 下载远程图片为 Blob
   */
  async downloadImageAsBlob(url) {
    console.log('[WeixinDraftSaver] Downloading image:', url);

    // 处理 data URI
    if (url.startsWith('data:')) {
      const response = await fetch(url);
      return response.blob();
    }

    // 普通 URL 下载
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to download image: ${response.status}`);
    }

    return response.blob();
  }

  /**
   * 处理文章中的图片
   * 复用 wechatsync 的 processImages 逻辑
   */
  async processImages(content, options = {}) {
    const { skipPatterns = [], onProgress } = options;

    // 提取所有图片（HTML + Markdown）
    const matches = [];

    // 1. HTML 格式: <img ... src="url" ...>
    const htmlImgRegex = /<img[^>]+src="([^"]+)"[^>]*>/gi;
    let match;
    while ((match = htmlImgRegex.exec(content)) !== null) {
      matches.push({ full: match[0], src: match[1], type: 'html' });
    }

    // 2. Markdown 格式: ![alt](url)
    const mdImgRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
    while ((match = mdImgRegex.exec(content)) !== null) {
      matches.push({ full: match[0], src: match[2], alt: match[1], type: 'markdown' });
    }

    if (matches.length === 0) {
      return content;
    }

    console.log(`[WeixinDraftSaver] Found ${matches.length} images to process`);

    let result = content;
    const uploadedMap = new Map();
    let processed = 0;

    for (const { full, src, alt, type } of matches) {
      if (!src) continue;

      // 跳过匹配的模式（但不跳过 data URI）
      if (!src.startsWith('data:')) {
        const shouldSkip = skipPatterns.some(pattern => src.includes(pattern));
        if (shouldSkip) {
          console.log(`[WeixinDraftSaver] Skipping matched pattern: ${src}`);
          continue;
        }
      }

      processed++;
      onProgress?.(processed, matches.length);

      try {
        let uploadResult = uploadedMap.get(src);

        if (!uploadResult) {
          console.log(`[WeixinDraftSaver] Uploading image ${processed}/${matches.length}`);
          uploadResult = await this.uploadImageByUrl(src);
          uploadedMap.set(src, uploadResult);
        }

        // 根据格式构建替换内容
        let replacement;
        if (type === 'html') {
          replacement = `<img src="${uploadResult.url}" />`;
        } else {
          replacement = `![${alt || ''}](${uploadResult.url})`;
        }

        result = result.replace(full, replacement);
        console.log(`[WeixinDraftSaver] Image uploaded: ${uploadResult.url}`);
      } catch (error) {
        console.error(`[WeixinDraftSaver] Failed to upload image: ${src}`, error);
      }

      // 避免请求过快
      await delay(300);
    }

    return result;
  }

  /**
   * 保存草稿到微信公众号
   * 复用 wechatsync 的 publish 逻辑
   */
  async saveDraft(article) {
    console.log('[WeixinDraftSaver] Starting save draft...');

    try {
      // 检查登录状态
      if (!this.token) {
        throw new Error('请先登录微信公众号');
      }

      // 处理内容
      let content = article.html || markdownToHtml(article.markdown || article.content || '');

      // 清理 HTML
      content = cleanHtml(content, {
        removeIframes: true,
        removeSvgImages: true,
        removeTags: ['qqmusic'],
        removeAttrs: ['data-reader-unique-id', '_src'],
      });

      // 处理 LaTeX
      content = processLatex(content);

      // 移除外部链接
      content = stripExternalLinks(content);

      // 处理图片上传
      content = await this.processImages(content, {
        skipPatterns: ['mmbiz.qpic.cn', 'mmbiz.qlogo.cn'],
      });

      // 处理内容样式
      content = processContent(content);

      // 构建表单数据（与 wechatsync 完全一致）
      const formData = new URLSearchParams({
        token: this.token,
        lang: 'zh_CN',
        f: 'json',
        ajax: '1',
        random: String(Math.random()),
        AppMsgId: '',
        count: '1',
        data_seq: '0',
        operate_from: 'Chrome',
        isnew: '0',
        ad_video_transition0: '',
        can_reward0: '0',
        related_video0: '',
        is_video_recommend0: '-1',
        title0: article.title,
        author0: '',
        writerid0: '0',
        fileid0: '',
        digest0: '',
        auto_gen_digest0: '1',
        content0: content,
        sourceurl0: '',
        need_open_comment0: '1',
        only_fans_can_comment0: '0',
        cdn_url0: '',
        cdn_235_1_url0: '',
        cdn_1_1_url0: '',
        cdn_url_back0: '',
        crop_list0: '',
        music_id0: '',
        video_id0: '',
        voteid0: '',
        voteismlt0: '',
        supervoteid0: '',
        cardid0: '',
        cardquantity0: '',
        cardlimit0: '',
        vid_type0: '',
        show_cover_pic0: '0',
        shortvideofileid0: '',
        copyright_type0: '0',
        releasefirst0: '',
        platform0: '',
        reprint_permit_type0: '',
        allow_reprint0: '',
        allow_reprint_modify0: '',
        original_article_type0: '',
        ori_white_list0: '',
        free_content0: '',
        fee0: '0',
        ad_id0: '',
        guide_words0: '',
        is_share_copyright0: '0',
        share_copyright_url0: '',
        source_article_type0: '',
        reprint_recommend_title0: '',
        reprint_recommend_content0: '',
        share_page_type0: '0',
        share_imageinfo0: '{"list":[]}',
        share_video_id0: '',
        dot0: '{}',
        share_voice_id0: '',
        insert_ad_mode0: '',
        categories_list0: '[]',
      });

      // 发送保存请求（与 wechatsync 一致）
      const response = await fetch(
        `${WEIXIN_URLS.OPERATE_APPMSG}?t=ajax-response&sub=create&type=77&token=${this.token}&lang=zh_CN`,
        {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Cookie': this.cookies,
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Referer': `https://mp.weixin.qq.com/cgi-bin/appmsg?t=media/appmsg_edit&action=edit&type=77&isMul=1&isNew=1&share=1&lang=zh_CN&token=${this.token}`,
          },
          body: formData,
        }
      );

      const res = await response.json();

      console.log('[WeixinDraftSaver] Save response:', res);

      if (!res.appMsgId) {
        const errMsg = formatWeixinError(res);
        throw new Error(errMsg);
      }

      // 构建草稿编辑 URL
      const draftUrl = `${WEIXIN_URLS.DRAFT_EDIT}?t=media/appmsg_edit&action=edit&type=77&appmsgid=${res.appMsgId}&token=${this.token}&lang=zh_CN`;

      console.log('[WeixinDraftSaver] Draft saved successfully');

      return {
        success: true,
        postId: res.appMsgId,
        postUrl: draftUrl,
        draftOnly: true,
        platform: 'weixin',
        timestamp: Date.now(),
      };
    } catch (error) {
      console.error('[WeixinDraftSaver] Save draft failed:', error);
      return {
        success: false,
        error: error.message,
        platform: 'weixin',
        timestamp: Date.now(),
      };
    }
  }
}

// ============ 导出模块 ============

// 创建单例实例
const weixinDraftSaver = new WeixinDraftSaver();

/**
 * 保存文章到微信公众号草稿箱
 * @param {Object} article - 文章对象
 * @param {string} article.title - 文章标题
 * @param {string} article.content - 文章内容（HTML 或 Markdown）
 * @param {string} cookies - 微信公众号的 Cookie
 * @returns {Promise<Object>} - 保存结果
 */
async function saveToWeixinDraft(article, cookies) {
  console.log('========== 开始保存到微信公众号草稿箱 ==========');
  console.log('文章标题:', article.title);

  // 检查登录状态
  const auth = await weixinDraftSaver.checkAuth(cookies);
  if (!auth.isAuthenticated) {
    return {
      success: false,
      error: auth.error || '请先登录微信公众号',
      platform: 'weixin',
      timestamp: Date.now(),
    };
  }

  // 保存草稿
  const result = await weixinDraftSaver.saveDraft(article);

  console.log('========== 微信公众号草稿保存' + (result.success ? '成功' : '失败') + ' ==========');

  return result;
}

// 导出函数（支持多种模块格式）
if (typeof module !== 'undefined' && module.exports) {
  // CommonJS
  module.exports = {
    WeixinDraftSaver,
    saveToWeixinDraft,
    WEIXIN_URLS,
    WEIXIN_CSS,
    WEIXIN_ERROR_MAP,
  };
} else if (typeof window !== 'undefined') {
  // 浏览器全局变量
  window.WeixinDraftSaver = WeixinDraftSaver;
  window.saveToWeixinDraft = saveToWeixinDraft;
  window.WEIXIN_DRAFT_SAVER = {
    WEIXIN_URLS,
    WEIXIN_CSS,
    WEIXIN_ERROR_MAP,
  };
}

// 也支持 ES Module 导出
export {
  WeixinDraftSaver,
  saveToWeixinDraft,
  WEIXIN_URLS,
  WEIXIN_CSS,
  WEIXIN_ERROR_MAP,
};
