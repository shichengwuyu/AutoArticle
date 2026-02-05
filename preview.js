const PLATFORMS = {
  zhihu: {
    id: 'zhihu',
    name: '知乎',
    icon: 'https://static.zhihu.com/static/favicon.ico',
    domains: ['zhihu.com', 'zhuanlan.zhihu.com'],
    authType: 'cookie'
  },
  juejin: {
    id: 'juejin',
    name: '掘金',
    icon: 'https://lf3-cdn-tos.bytescm.com/obj/static/xitu_juejin_web//static/favicons/favicon-32x32.png',
    domains: ['juejin.cn'],
    authType: 'cookie'
  },
  csdn: {
    id: 'csdn',
    name: 'CSDN',
    icon: 'https://g.csdnimg.cn/static/logo/favicon32.ico',
    domains: ['csdn.net'],
    authType: 'cookie'
  },
  wechat: {
    id: 'wechat',
    name: '微信公众号',
    icon: 'https://res.wx.qq.com/a/wx_fed/assets/res/NTI4MWU5.ico',
    domains: ['mp.weixin.qq.com'],
    authType: 'cookie'
  },
  bilibili: {
    id: 'bilibili',
    name: 'B站专栏',
    icon: 'https://www.bilibili.com/favicon.ico',
    domains: ['bilibili.com', 'member.bilibili.com'],
    authType: 'cookie'
  },
  xiaohongshu: {
    id: 'xiaohongshu',
    name: '小红书',
    icon: 'https://creator.xiaohongshu.com/favicon.ico',
    domains: ['xiaohongshu.com', 'creator.xiaohongshu.com'],
    authType: 'cookie'
  },
  yuque: {
    id: 'yuque',
    name: '语雀',
    icon: 'https://www.yuque.com/favicon.ico',
    domains: ['yuque.com'],
    authType: 'cookie'
  }
};

const state = {
  article: null,
  platforms: {},
  selectedPlatforms: new Set(),
  isSyncing: false,
  editorMode: 'edit'
};

document.addEventListener('DOMContentLoaded', async () => {
  await loadPlatformStates();
  await loadArticle();
  renderPlatformGrid();
  bindEvents();
});

async function loadPlatformStates() {
  const result = await chrome.storage.local.get('platformStates');
  state.platforms = result.platformStates || {};
  
  Object.keys(PLATFORMS).forEach(id => {
    if (!state.platforms[id]) {
      state.platforms[id] = {
        isAuthenticated: false,
        cookies: null,
        username: null
      };
    }
  });
}

async function loadArticle() {
  try {
    const result = await chrome.storage.local.get('previewArticle');

    if (result.previewArticle) {
      state.article = result.previewArticle;

      // 填充编辑器
      const editTitle = document.getElementById('editTitle');
      const editContent = document.getElementById('editContent');

      if (editTitle) editTitle.value = state.article.title || '';
      if (editContent) editContent.value = state.article.content || '';

      renderArticle();
    } else {
      showEmptyState();
    }
  } catch (error) {
    console.error('加载文章失败:', error);
    showEmptyState();
  }
}

function renderArticle() {
  if (!state.article) {
    showEmptyState();
    return;
  }

  const { title, content, author, source, coverImage } = state.article;
  const previewArticle = document.getElementById('previewArticle');
  const previewTitle = document.getElementById('previewTitle');

  if (previewTitle) {
    previewTitle.textContent = title || '无标题';
  }

  let html = '';

  if (coverImage) {
    html += `<img src="${coverImage}" class="article-cover" alt="封面图" onerror="this.style.display='none'">`;
  }

  html += `<h1 class="article-title">${escapeHtml(title || '无标题')}</h1>`;

  html += `<div class="article-meta">`;
  if (author) {
    html += `<span>👤 ${escapeHtml(author)}</span>`;
  }
  html += `<span>📅 ${new Date().toLocaleDateString('zh-CN')}</span>`;
  if (source) {
    html += `<span>🔗 <a href="${escapeHtml(source)}" target="_blank">原文链接</a></span>`;
  }
  html += `</div>`;

  const contentHtml = markdownToHtml(content || '');
  html += `<div class="article-body">${contentHtml}</div>`;

  if (previewArticle) {
    previewArticle.innerHTML = html;
  }
}

function showEmptyState() {
  const previewArticle = document.getElementById('previewArticle');
  const previewTitle = document.getElementById('previewTitle');

  if (previewTitle) {
    previewTitle.textContent = '暂无预览内容';
  }

  if (previewArticle) {
    previewArticle.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📄</div>
        <h3>暂无预览内容</h3>
        <p>请先在扩展主界面编辑文章，然后点击预览按钮</p>
      </div>
    `;
  }
}

// 实时更新预览
function updatePreview() {
  const title = document.getElementById('editTitle')?.value || '';
  const content = document.getElementById('editContent')?.value || '';

  if (state.article) {
    state.article.title = title;
    state.article.content = content;
    renderArticle();
  }
}

// 保存编辑内容
function saveEdit() {
  const title = document.getElementById('editTitle')?.value?.trim() || '';
  const content = document.getElementById('editContent')?.value || '';

  if (!title || !content) {
    showMessage('标题和内容不能为空', 'error');
    return;
  }

  state.article = {
    ...state.article,
    title,
    content
  };

  chrome.storage.local.set({ previewArticle: state.article });

  renderArticle();
  showMessage('文章已更新', 'success');
}

function insertMarkdown(command) {
  const textarea = document.getElementById('editContent');
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const text = textarea.value;
  const selectedText = text.substring(start, end);
  
  let insertion = '';
  let cursorOffset = 0;
  
  switch (command) {
    case 'bold':
      insertion = `**${selectedText || '粗体文字'}**`;
      cursorOffset = selectedText ? 0 : -2;
      break;
    case 'italic':
      insertion = `*${selectedText || '斜体文字'}*`;
      cursorOffset = selectedText ? 0 : -1;
      break;
    case 'strike':
      insertion = `~~${selectedText || '删除线文字'}~~`;
      cursorOffset = selectedText ? 0 : -2;
      break;
    case 'h1':
      insertion = `# ${selectedText || '一级标题'}`;
      break;
    case 'h2':
      insertion = `## ${selectedText || '二级标题'}`;
      break;
    case 'h3':
      insertion = `### ${selectedText || '三级标题'}`;
      break;
    case 'ul':
      insertion = `- ${selectedText || '列表项'}`;
      break;
    case 'ol':
      insertion = `1. ${selectedText || '列表项'}`;
      break;
    case 'quote':
      insertion = `> ${selectedText || '引用内容'}`;
      break;
    case 'code':
      insertion = '`' + (selectedText || '代码') + '`';
      cursorOffset = selectedText ? 0 : -1;
      break;
    case 'codeblock':
      insertion = '```\n' + (selectedText || '代码块') + '\n```';
      break;
    case 'link':
      insertion = `[${selectedText || '链接文字'}](url)`;
      break;
    case 'image':
      insertion = `![${selectedText || '图片描述'}](url)`;
      break;
    case 'hr':
      insertion = '\n---\n';
      break;
  }
  
  textarea.value = text.substring(0, start) + insertion + text.substring(end);
  textarea.focus();
  
  const newPos = start + insertion.length + cursorOffset;
  textarea.setSelectionRange(newPos, newPos);
  
  updateMarkdownPreview();
}

function renderPlatformGrid() {
  const container = document.getElementById('platformGrid');
  if (!container) return;
  
  container.innerHTML = '';
  
  Object.values(PLATFORMS).forEach(platform => {
    const status = state.platforms[platform.id];
    const card = document.createElement('div');
    card.className = `platform-card ${state.selectedPlatforms.has(platform.id) ? 'selected' : ''} ${!status.isAuthenticated ? 'disabled' : ''}`;
    card.innerHTML = `
      <img src="${platform.icon}" alt="${platform.name}">
      <div class="name">${platform.name}</div>
    `;
    
    if (status.isAuthenticated) {
      card.onclick = () => togglePlatform(platform.id);
    }
    
    container.appendChild(card);
  });
  
  updateSelectedCount();
}

function togglePlatform(platformId) {
  if (state.selectedPlatforms.has(platformId)) {
    state.selectedPlatforms.delete(platformId);
  } else {
    state.selectedPlatforms.add(platformId);
  }
  renderPlatformGrid();
}

function updateSelectedCount() {
  const countEl = document.getElementById('selectedCount');
  if (countEl) {
    countEl.textContent = state.selectedPlatforms.size;
  }
  
  const btnConfirm = document.getElementById('btnConfirmSync');
  if (btnConfirm) {
    btnConfirm.disabled = state.selectedPlatforms.size === 0;
  }
}

function showPlatformSelector() {
  document.getElementById('platformSelector').classList.remove('hidden');
  setTimeout(() => {
    document.getElementById('platformSelector').classList.add('show');
  }, 10);
}

function hidePlatformSelector() {
  document.getElementById('platformSelector').classList.remove('show');
  setTimeout(() => {
    document.getElementById('platformSelector').classList.add('hidden');
  }, 300);
}

async function startSync() {
  if (!state.article || !state.article.title || !state.article.content) {
    showMessage('文章内容不完整', 'error');
    return;
  }

  if (state.selectedPlatforms.size === 0) {
    showPlatformSelector();
    return;
  }

  hidePlatformSelector();
  
  state.isSyncing = true;
  showSyncProgress();

  const progressList = document.getElementById('syncProgressList');
  progressList.innerHTML = '';

  const platforms = Array.from(state.selectedPlatforms);
  
  for (const platformId of platforms) {
    await syncToPlatform(platformId);
  }

  state.isSyncing = false;
  setTimeout(() => {
    hideSyncProgress();
    showMessage('同步完成！', 'success');
  }, 1000);
}

async function syncToPlatform(platformId) {
  const platform = PLATFORMS[platformId];
  const progressList = document.getElementById('syncProgressList');
  
  const item = document.createElement('div');
  item.className = 'sync-progress-item';
  item.innerHTML = `
    <img src="${platform.icon}" alt="${platform.name}">
    <div class="info">
      <div class="name">${platform.name}</div>
      <div class="status">同步中...</div>
    </div>
  `;
  progressList.appendChild(item);

  const statusEl = item.querySelector('.status');

  try {
    const result = await chrome.runtime.sendMessage({
      action: 'publishArticle',
      platform: platformId,
      article: {
        title: state.article.title,
        content: state.article.content,
        author: state.article.author || '',
        source: state.article.source || '',
        coverImage: state.article.coverImage || null
      },
      cookies: state.platforms[platformId].cookies
    });

    if (result.success) {
      statusEl.textContent = '✓ 同步成功';
      statusEl.classList.add('success');
    } else {
      statusEl.textContent = '✗ ' + (result.error || '同步失败');
      statusEl.classList.add('error');
    }
  } catch (error) {
    statusEl.textContent = '✗ ' + error.message;
    statusEl.classList.add('error');
  }
}

function showSyncProgress() {
  document.getElementById('syncProgressOverlay').classList.remove('hidden');
}

function hideSyncProgress() {
  document.getElementById('syncProgressOverlay').classList.add('hidden');
}

function markdownToHtml(markdown) {
  if (!markdown) return '';

  let html = markdown;

  const codeBlocks = [];
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (match, lang, code) => {
    codeBlocks.push({ lang, code: code.trim() });
    return `___CODE_BLOCK_${codeBlocks.length - 1}___`;
  });

  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
  html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
  html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');

  html = html.replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>');
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
  html = html.replace(/~~(.*?)~~/g, '<del>$1</del>');

  html = html.replace(/^> (.*$)/gim, '<blockquote>$1</blockquote>');
  html = html.replace(/^[-*_]{3,}$/gim, '<hr>');

  html = html.replace(/^[-*+] (.*$)/gim, '<li>$1</li>');
  html = html.replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>');

  html = html.replace(/^\d+\. (.*$)/gim, '<li>$1</li>');

  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');

  html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" loading="lazy" onerror="this.style.display=\'none\'">');

  codeBlocks.forEach((block, index) => {
    const code = escapeHtml(block.code).replace(/\n/g, '<br>');
    html = html.replace(`___CODE_BLOCK_${index}___`, 
      `<pre><code class="language-${block.lang}">${code}</code></pre>`);
  });

  const paragraphs = html.split(/\n\n+/);
  html = paragraphs.map(p => {
    p = p.trim();
    if (!p) return '';
    if (p.startsWith('<h') || p.startsWith('<pre') || p.startsWith('<blockquote') ||
        p.startsWith('<ul') || p.startsWith('<ol') || p.startsWith('<hr') || p.startsWith('<img')) {
      return p;
    }
    return `<p>${p}</p>`;
  }).filter(p => p).join('');

  html = html.replace(/<ul>\s*<ul>/g, '<ul>');
  html = html.replace(/<\/ul>\s*<\/ul>/g, '</ul>');
  html = html.replace(/<li><\/li>/g, '');

  return html;
}

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

async function copyMarkdownToClipboard() {
  if (!state.article) {
    showMessage('没有可复制的内容', 'error');
    return;
  }

  try {
    const content = state.article.content || '';
    await navigator.clipboard.writeText(content);
    showMessage('已复制到剪贴板', 'success');
  } catch (error) {
    showMessage('复制失败', 'error');
  }
}

function showMessage(text, type = 'info') {
  const message = document.createElement('div');
  message.className = `message ${type}`;
  message.textContent = text;
  message.style.cssText = `
    position: fixed;
    bottom: 24px;
    left: 50%;
    transform: translateX(-50%);
    padding: 12px 24px;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 500;
    z-index: 10000;
    background: ${type === 'success' ? '#22c55e' : type === 'error' ? '#ef4444' : '#667eea'};
    color: white;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
  `;
  document.body.appendChild(message);

  setTimeout(() => {
    message.remove();
  }, 2000);
}

function bindEvents() {
  // 刷新按钮
  const btnRefresh = document.getElementById('btnRefresh');
  if (btnRefresh) {
    btnRefresh.onclick = () => {
      loadArticle();
      showMessage('已刷新', 'success');
    };
  }

  // 复制Markdown按钮
  const btnCopyHtml = document.getElementById('btnCopyHtml');
  if (btnCopyHtml) {
    btnCopyHtml.onclick = copyMarkdownToClipboard;
  }

  // 同步按钮
  const btnSync = document.getElementById('btnSync');
  if (btnSync) {
    btnSync.onclick = startSync;
  }

  // 关闭平台选择器
  const btnClosePlatformSelector = document.getElementById('btnClosePlatformSelector');
  if (btnClosePlatformSelector) {
    btnClosePlatformSelector.onclick = hidePlatformSelector;
  }

  // 确认同步
  const btnConfirmSync = document.getElementById('btnConfirmSync');
  if (btnConfirmSync) {
    btnConfirmSync.onclick = startSync;
  }

  // 工具栏按钮
  document.querySelectorAll('.toolbar-btn').forEach(btn => {
    btn.onclick = () => insertMarkdown(btn.dataset.command);
  });

  // 编辑区域输入时实时更新预览
  const editTitle = document.getElementById('editTitle');
  const editContent = document.getElementById('editContent');

  if (editTitle) {
    editTitle.addEventListener('input', updatePreview);
  }

  if (editContent) {
    editContent.addEventListener('input', updatePreview);
  }
}
