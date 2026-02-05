// 内容脚本 - 文章提取器
// 使用 Safari ReaderArticleFinder + Mozilla Readability + Turndown
// 参考 wechatsync 实现，使用 Canvas 复制粘贴模式处理图片

// 向页面注入脚本
function injectScript() {
  const script = document.createElement('script');
  script.src = chrome.runtime.getURL('injected.js');
  script.onload = function() {
    this.remove();
  };
  (document.head || document.documentElement).appendChild(script);
}

/**
 * 将远程图片复制为 Data URL（绕过防盗链）
 * 使用 Canvas 绘制图片，模拟用户复制粘贴行为
 * 这是处理防盗链图片最可靠的方法
 */
async function copyImageToDataUrl(src) {
  return new Promise((resolve) => {
    const img = new Image();

    // 设置跨域属性
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';

    const timeout = setTimeout(() => {
      console.log('[ArticleSync] Image load timeout:', src.substring(0, 80));
      resolve(null);
    }, 10000);

    img.onload = () => {
      clearTimeout(timeout);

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

        const dataUrl = canvas.toDataURL('image/jpeg', 0.92);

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
      clearTimeout(timeout);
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
}

/**
 * 批量处理图片（复制粘贴模式）
 * 将容器中所有图片转换为 Data URL，绕过防盗链
 */
async function processImagesWithCopyPaste(container, options = {}) {
  const { concurrency = 3, onProgress } = options;
  const images = Array.from(container.querySelectorAll('img'));

  if (images.length === 0) {
    console.log('[ArticleSync] No images found to process');
    return;
  }

  console.log(`[ArticleSync] Found ${images.length} images, processing with copy-paste mode`);

  let processed = 0;
  let success = 0;
  let failed = 0;
  const total = images.length;

  const processImage = async (img) => {
    const src = img.getAttribute('src');
    if (!src) {
      console.log('[ArticleSync] Image has no src attribute, skipping');
      processed++;
      failed++;
      onProgress?.(processed, total);
      return;
    }

    if (src.startsWith('data:')) {
      console.log('[ArticleSync] Image already data URL, skipping');
      processed++;
      success++;
      onProgress?.(processed, total);
      return;
    }

    if (src.startsWith('blob:')) {
      console.log('[ArticleSync] Image already blob URL, skipping');
      processed++;
      success++;
      onProgress?.(processed, total);
      return;
    }

    try {
      const dataUrl = await copyImageToDataUrl(src);
      if (dataUrl) {
        img.setAttribute('src', dataUrl);
        success++;
        console.log('[ArticleSync] Image processed successfully:', src.substring(0, 50));
      } else {
        failed++;
        console.log('[ArticleSync] Image processing returned null:', src.substring(0, 50));
      }
    } catch (e) {
      failed++;
      console.log('[ArticleSync] Image processing error:', src.substring(0, 50), e.message);
    }

    processed++;
    onProgress?.(processed, total);
  };

  // 分批处理
  for (let i = 0; i < images.length; i += concurrency) {
    const batch = images.slice(i, i + concurrency);
    await Promise.allSettled(batch.map(processImage));
  }

  console.log(`[ArticleSync] Image processing complete: ${success}/${total} succeeded, ${failed} failed`);
}

function processLazyImages(container) {
  const images = container.querySelectorAll('img');

  images.forEach((img) => {
    const originalSrc = img.getAttribute('src') || '';
    
    // 查找真实图片 URL
    const possibleSources = [
      img.getAttribute('data-src'),
      img.getAttribute('data-original'),
      img.getAttribute('data-actualsrc'),
      img.getAttribute('_src'),
      img.getAttribute('data-srcset')?.split(',')[0]?.trim().split(' ')[0],
      img.getAttribute('lazy-src'),
      img.getAttribute('data-url'),
      img.getAttribute('data-lazy-src'),
      img.getAttribute('data-ks-lazyload'),
      img.getAttribute('data-original-src'),
      img.getAttribute('data-hd-src'),
      img.getAttribute('data-cover'),
      img.getAttribute('data-thumbnail'),
      img.getAttribute('data-img'),
      img.getAttribute('data-image'),
      img.getAttribute('data-async-src'),
      img.getAttribute('data-inline-src'),
      img.getAttribute('data-cdn-src'),
    ].filter(src => src && src.length > 10 && !src.startsWith('data:image'));

    // 选择最佳图片源
    for (const src of possibleSources) {
      if (src && src !== originalSrc) {
        img.setAttribute('src', src);
        console.log('[ArticleSync] Lazy image resolved:', originalSrc.substring(0, 50), '->', src.substring(0, 50));
        break;
      }
    }

    // 处理 picture 标签
    const parent = img.parentElement;
    if (parent && parent.tagName === 'PICTURE') {
      parent.querySelectorAll('source').forEach(source => {
        const srcset = source.getAttribute('srcset') ||
                      source.getAttribute('data-srcset') ||
                      source.getAttribute('data-src');
        if (srcset && !srcset.startsWith('data:')) {
          const firstSrc = srcset.split(',')[0].trim().split(' ')[0];
          if (firstSrc && firstSrc.length > 10 && !img.getAttribute('src')) {
            img.setAttribute('src', firstSrc);
            console.log('[ArticleSync] Picture source resolved:', firstSrc.substring(0, 50));
          }
        }
      });
    }

    // 添加 alt
    if (!img.getAttribute('alt')) {
      img.setAttribute('alt', '文章图片');
    }

    // 清理懒加载属性
    const lazyAttrs = [
      'data-src', 'data-original', 'data-actualsrc', 'data-srcset', '_src',
      'lazy-src', 'data-url', 'data-lazy-src', 'data-ks-lazyload',
      'data-original-src', 'data-hd-src', 'data-bg-src', 'data-cover',
      'data-thumbnail', 'data-img', 'data-image', 'data-async-src',
      'data-inline-src', 'data-cdn-src', 'data-ratio', 'data-w',
      'data-type', 'data-s'
    ];
    lazyAttrs.forEach(attr => img.removeAttribute(attr));
  });
}

/**
 * 处理代码块
 */
function processCodeBlocks(container) {
  const pres = container.querySelectorAll('pre');

  pres.forEach((pre) => {
    try {
      const text = pre.innerText || pre.textContent || '';

      const escapedText = text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');

      pre.innerHTML = `<code>${escapedText}</code>`;

      pre.removeAttribute('class');
      pre.removeAttribute('style');
      pre.removeAttribute('data-lang');
    } catch (e) {
      console.error('processCodeBlocks error:', e);
    }
  });
}

/**
 * 预处理内容
 */
function preprocessContent(container) {
  processLazyImages(container);
  processCodeBlocks(container);
}

/**
 * 使用 Safari ReaderArticleFinder 提取
 */
function extractWithSafariReader() {
  try {
    if (typeof window.ReaderArticleFinder === 'undefined') {
      console.log('[ArticleSync] ReaderArticleFinder not available');
      return null;
    }

    const reader = new window.ReaderArticleFinder(document);

    if (!reader.isReaderModeAvailable()) {
      return null;
    }

    const articleNode = reader.adoptableArticle(true);
    if (!articleNode) {
      return null;
    }

    // 克隆并处理
    const cloned = articleNode.cloneNode(true);
    preprocessContent(cloned);

    // 获取首图
    const firstImg = cloned.querySelector('img');
    const leadingImage = firstImg?.src || undefined;

    return {
      title: reader.articleTitle() || document.title,
      content: cloned.outerHTML,
      textContent: reader.articleTextContent(),
      excerpt: reader.pageDescription(),
      leadingImage: leadingImage,
      extractor: 'safari-reader',
    };
  } catch (e) {
    console.error('[ArticleSync] Safari ReaderArticleFinder error:', e);
    return null;
  }
}

/**
 * 使用 Mozilla Readability 提取
 */
function extractWithReadability() {
  try {
    if (typeof window.Readability === 'undefined') {
      console.log('[ArticleSync] Readability not available in content script context');
      return null;
    }

    const docClone = document.cloneNode(true);
    const reader = new window.Readability(docClone);
    const article = reader.parse();

    if (!article) {
      return null;
    }

    const container = document.createElement('div');
    container.innerHTML = article.content;
    preprocessContent(container);

    const firstImg = container.querySelector('img');
    const leadingImage = firstImg?.src || undefined;

    return {
      title: article.title || document.title,
      content: container.innerHTML,
      textContent: article.textContent,
      excerpt: article.excerpt,
      byline: article.byline || undefined,
      siteName: article.siteName || undefined,
      leadingImage: leadingImage,
      extractor: 'readability',
    };
  } catch (e) {
    console.error('[ArticleSync] Readability error:', e);
    return null;
  }
}

/**
 * 使用 CSS 选择器提取 (最后手段)
 */
function extractWithSelectors() {
  const titleSelectors = [
    'h1',
    'article h1',
    '.article-title',
    '.post-title',
    '[itemprop="headline"]',
  ];

  const contentSelectors = [
    'article',
    '.article-content',
    '.post-content',
    '.entry-content',
    '[itemprop="articleBody"]',
    'main',
  ];

  let title = null;
  for (const selector of titleSelectors) {
    const el = document.querySelector(selector);
    if (el?.textContent?.trim()) {
      title = el.textContent.trim();
      break;
    }
  }

  let html = null;
  for (const selector of contentSelectors) {
    const el = document.querySelector(selector);
    if (el?.innerHTML) {
      const clonedContent = el.cloneNode(true);
      preprocessContent(clonedContent);
      html = clonedContent.innerHTML;
      break;
    }
  }

  if (!title) {
    title = document.querySelector('meta[property="og:title"]')?.getAttribute('content')
      || document.title;
  }

  if (!title || !html) {
    return null;
  }

  const cover = document.querySelector('meta[property="og:image"]')?.getAttribute('content');
  const summary = document.querySelector('meta[property="og:description"]')?.getAttribute('content');

  return {
    title,
    content: html,
    excerpt: summary || undefined,
    leadingImage: cover || undefined,
    extractor: 'selector',
  };
}

/**
 * 提取文章（异步）
 * 按优先级尝试: Safari Reader -> Readability -> CSS 选择器
 * 然后立即处理图片（这是关键区别）
 */
async function extractArticle(options = {}) {
  const { copyPasteImages = true, onProgress } = options;

  // 1. 尝试 Safari ReaderArticleFinder (最佳效果)
  let result = extractWithSafariReader();
  if (result) {
    console.log('[ArticleSync] Extracted with Safari ReaderArticleFinder');
  } else {
    // 2. 尝试 Mozilla Readability
    result = extractWithReadability();
    if (result) {
      console.log('[ArticleSync] Extracted with Readability');
    } else {
      // 3. 尝试 CSS 选择器
      result = extractWithSelectors();
      if (result) {
        console.log('[ArticleSync] Extracted with CSS selectors');
      }
    }
  }

  if (!result) {
    console.log('[ArticleSync] No article found');
    return null;
  }

  // 处理图片（复制粘贴模式，反爬虫）
  // 关键：在返回结果前立即处理图片
  if (copyPasteImages) {
    try {
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = result.content;

      await processImagesWithCopyPaste(tempDiv, {
        concurrency: 3,
        onProgress: onProgress,
      });

      result.content = tempDiv.innerHTML;

      // 处理封面图
      if (result.leadingImage) {
        const coverDataUrl = await copyImageToDataUrl(result.leadingImage);
        if (coverDataUrl) {
          result.leadingImage = coverDataUrl;
        }
      }

      console.log('[ArticleSync] Images processed with copy-paste mode');
    } catch (e) {
      console.error('[ArticleSync] Failed to process images:', e);
    }
  }

  return result;
}

/**
 * 将 HTML 转换为 Markdown
 */
function htmlToMarkdown(html) {
  if (typeof window.TurndownService === 'undefined') {
    console.error('[ArticleSync] TurndownService not available');
    return '';
  }

  try {
    const turndownService = new window.TurndownService({
      headingStyle: 'atx',
      bulletListMarker: '-',
      codeBlockStyle: 'fenced',
      fence: '```',
      emDelimiter: '*',
      strongDelimiter: '**',
    });

    turndownService.addRule('tableCell', {
      filter: ['th', 'td'],
      replacement: function(content, node) {
        return ' ' + content + ' |';
      }
    });

    turndownService.addRule('tableRow', {
      filter: 'tr',
      replacement: function(content, node) {
        const cells = node.querySelectorAll('th, td');
        if (cells.length === 0) return content;

        let borderCells = '';
        cells.forEach(() => {
          borderCells += ' --- |';
        });

        return '\n|' + content + (borderCells ? '\n|' + borderCells : '');
      }
    });

    turndownService.addRule('table', {
      filter: 'table',
      replacement: function(content) {
        return '\n\n' + content + '\n\n';
      }
    });

    const container = document.createElement('div');
    container.innerHTML = html;

    return turndownService.turndown(container);
  } catch (err) {
    console.error('[ArticleSync] Turndown conversion failed:', err);
    return '';
  }
}

// 监听来自页面的消息
window.addEventListener('message', (event) => {
  if (event.source !== window) return;

  if (event.data.type === 'ARTICLE_SYNC_REQUEST') {
    chrome.runtime.sendMessage(event.data.payload, (response) => {
      window.postMessage(
        {
          type: 'ARTICLE_SYNC_RESPONSE',
          requestId: event.data.requestId,
          payload: response,
        },
        '*'
      );
    });
  }
});

// 监听来自 background script 的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getPageInfo') {
    sendResponse({
      url: window.location.href,
      title: document.title,
      platform: detectPlatform(),
    });
  } else if (request.action === 'extractArticle') {
    // 提取文章（异步处理）
    const handleExtractArticle = async () => {
      try {
        const result = await extractArticle({
          copyPasteImages: request.copyPasteImages !== false,
          onProgress: (current, total) => {
            console.log(`[ArticleSync] Processing images: ${current}/${total}`);
          },
        });

        if (!result) {
          sendResponse({
            success: false,
            error: '无法提取文章内容，可能该页面不支持阅读模式',
          });
          return;
        }

        const markdown = htmlToMarkdown(result.content);

        let author = result.byline || '';
        if (!author) {
          author = document.querySelector('meta[name="author"]')?.getAttribute('content') ||
                   document.querySelector('meta[property="article:author"]')?.getAttribute('content') ||
                   '';
        }

        let coverImage = result.leadingImage;
        if (!coverImage) {
          coverImage = document.querySelector('meta[property="og:image"]')?.getAttribute('content') ||
                       document.querySelector('meta[name="twitter:image"]')?.getAttribute('content') ||
                       '';
        }

        sendResponse({
          success: true,
          title: result.title,
          content: result.content,
          htmlContent: result.content,
          textContent: result.textContent,
          excerpt: result.excerpt,
          author: author,
          byline: result.byline || '',
          siteName: result.siteName || '',
          coverImage: coverImage,
          leadingImage: result.leadingImage,
          markdown: markdown,
          extractor: result.extractor,
          url: window.location.href,
        });
      } catch (error) {
        console.error('[ArticleSync] Extract article error:', error);
        sendResponse({
          success: false,
          error: '提取文章失败: ' + error.message,
        });
      }
    };

    handleExtractArticle();
    return true;
  }
});

// 检测当前平台
function detectPlatform() {
  const url = window.location.href;
  if (url.includes('zhihu.com')) return 'zhihu';
  if (url.includes('juejin.cn')) return 'juejin';
  if (url.includes('csdn.net')) return 'csdn';
  if (url.includes('weixin.qq.com')) return 'weixin';
  if (url.includes('bilibili.com')) return 'bilibili';
  if (url.includes('xiaohongshu.com')) return 'xiaohongshu';
  if (url.includes('yuque.com')) return 'yuque';
  return null;
}

// 注入脚本
injectScript();

console.log('[ArticleSync] 内容脚本已加载');
