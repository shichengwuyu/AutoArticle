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
 * 批量处理图片（复制粘贴模式）
 * 将容器中所有图片转换为 Data URL，绕过防盗链
 */
async function processImagesWithCopyPaste(container, options = {}) {
  const { concurrency = CONFIG.IMAGE_CONFIG.maxConcurrency, onProgress } = options;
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

    if (src.startsWith('data:') || src.startsWith('blob:')) {
      console.log('[ArticleSync] Image already processed, skipping');
      processed++;
      success++;
      onProgress?.(processed, total);
      return;
    }

    try {
      const dataUrl = await Utils.copyImageToDataUrl(src, {
        timeout: CONFIG.IMAGE_CONFIG.timeout,
        quality: CONFIG.IMAGE_CONFIG.quality
      });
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

/**
 * 处理懒加载图片
 */
function processLazyImages(container) {
  const images = container.querySelectorAll('img');

  images.forEach((img) => {
    const originalSrc = img.getAttribute('src') || '';

    // 查找真实图片 URL
    const possibleSources = CONFIG.LAZY_IMAGE_ATTRIBUTES
      .map(attr => img.getAttribute(attr))
      .filter(src => src && src.length > 10 && !src.startsWith('data:image'));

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
    CONFIG.LAZY_IMAGE_ATTRIBUTES.forEach(attr => img.removeAttribute(attr));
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
      const escapedText = Utils.escapeHtml(text);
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
  const { titleSelectors, contentSelectors } = CONFIG.EXTRACTION_CONFIG;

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
        concurrency: CONFIG.IMAGE_CONFIG.maxConcurrency,
        onProgress: onProgress,
      });

      result.content = tempDiv.innerHTML;

      // 处理封面图
      if (result.leadingImage) {
        const coverDataUrl = await Utils.copyImageToDataUrl(result.leadingImage, {
          timeout: CONFIG.IMAGE_CONFIG.timeout,
          quality: CONFIG.IMAGE_CONFIG.quality
        });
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
    return Utils.htmlToMarkdown(html); // 使用 utils.js 中的简化版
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

    // 添加表格规则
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
    return Utils.htmlToMarkdown(html); // 降级使用简化版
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
      platform: Utils.detectPlatform(window.location.href),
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

// 注入脚本
injectScript();

console.log('[ArticleSync] 内容脚本已加载');
