// 文章同步助手 - 扩展主应用

// 平台配置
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
    icon: 'icons/xiaohongshu.svg',
    domains: ['xiaohongshu.com', 'creator.xiaohongshu.com'],
    authType: 'cookie'
  },
  yuque: {
    id: 'yuque',
    name: '语雀',
    icon: 'https://www.yuque.com/favicon.ico',
    domains: ['yuque.com'],
    authType: 'cookie'
  },
  linuxdo: {
    id: 'linuxdo',
    name: 'Linux.do',
    icon: 'icons/linuxdo.svg',
    domains: ['linux.do'],
    authType: 'cookie'
  }
};

// 应用状态
const state = {
  platforms: {},
  selectedPlatforms: new Set(),
  currentAuthPlatform: null,
  isSyncing: false,
  article: {
    title: '',
    content: '',
    author: '',
    source: '',
    coverImage: null
  },
  editorMode: 'edit' // 'edit' | 'preview'
};

// 初始化
document.addEventListener('DOMContentLoaded', async () => {
  // 1. 先加载缓存的平台状态并立即渲染界面
  await loadPlatformStates();
  renderPlatformList();
  renderPlatformGrid();
  bindEvents();
  initAIConfig();

  console.log('文章同步助手界面已初始化');

  // 2. 在后台异步执行：自动检测所有平台的登录状态 + 提取当前页面文章
  // 使用 requestIdleCallback 或 setTimeout 确保不阻塞界面渲染
  if (typeof requestIdleCallback !== 'undefined') {
    requestIdleCallback(() => {
      performBackgroundTasks();
    }, { timeout: 1000 });
  } else {
    setTimeout(performBackgroundTasks, 100);
  }
});

// 后台任务：检测平台登录状态和提取文章
async function performBackgroundTasks() {
  try {
    // 并发执行检测和提取，但设置超时
    await Promise.all([
      autoDetectAllPlatformsWithTimeout(8000),
      extractCurrentPageArticleWithTimeout(5000)
    ]);
  } catch (error) {
    console.log('后台任务执行完成（可能有超时）:', error.message);
  }
}

// 带超时的平台检测
async function autoDetectAllPlatformsWithTimeout(timeoutMs = 8000) {
  return Promise.race([
    autoDetectAllPlatforms(),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('平台检测超时')), timeoutMs)
    )
  ]);
}

// 带超时的文章提取
async function extractCurrentPageArticleWithTimeout(timeoutMs = 5000) {
  // 稍微延迟提取文章，让页面完全加载
  await new Promise(resolve => setTimeout(resolve, 300));
  return Promise.race([
    extractCurrentPageArticle(),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('文章提取超时')), timeoutMs)
    )
  ]);
}

// 自动提取当前页面文章
async function extractCurrentPageArticle() {
  try {
    // 向 background script 发送提取请求
    const response = await chrome.runtime.sendMessage({
      action: 'extractCurrentArticle'
    });

    if (response && response.success) {
      const titleEl = document.getElementById('articleTitle');
      const contentEl = document.getElementById('articleContent');
      
      if (titleEl && titleEl.value.trim() === '') {
        titleEl.value = response.title || '';
      }
      if (contentEl && contentEl.value.trim() === '') {
        contentEl.value = response.markdown || response.textContent || '';
      }

      // 更新状态
      if (state.article.title === '' && state.article.content === '') {
        state.article.title = response.title || '';
        state.article.content = response.markdown || response.textContent || '';
        updateSyncButton();
        console.log('✅ 已自动提取当前页面文章:', response.title);
      }
    }
  } catch (error) {
    console.log('自动提取文章失败（可能是空白页或无法访问的页面）:', error.message);
  }
}

// 从URL提取文章
async function extractArticleFromUrl(url) {
  if (!url || !url.trim()) {
    showMessage('❌ 请输入有效的URL', 'error');
    return;
  }

  // 验证URL格式
  try {
    new URL(url);
  } catch (e) {
    showMessage('❌ URL格式不正确', 'error');
    return;
  }

  const btnGoExtract = document.getElementById('btnGoExtract');
  if (!btnGoExtract) return;
  
  btnGoExtract.disabled = true;
  const originalText = btnGoExtract.textContent;
  btnGoExtract.textContent = '⏳ 提取中...';

  try {
    // 向 background script 发送URL提取请求
    const response = await chrome.runtime.sendMessage({
      action: 'extractArticleFromUrl',
      url: url.trim()
    });

    if (response && response.success) {
      const titleEl = document.getElementById('articleTitle');
      const contentEl = document.getElementById('articleContent');
      const urlEl = document.getElementById('articleUrl');
      
      if (titleEl) titleEl.value = response.title || '';
      if (contentEl) contentEl.value = response.markdown || response.textContent || '';
      if (urlEl) urlEl.value = url;

      // 更新状态
      state.article.title = response.title || '';
      state.article.content = response.markdown || response.textContent || '';
      state.article.source = url;

      updateSyncButton();
      showMessage('✅ 文章提取成功！', 'success');
    } else {
      showMessage('❌ ' + (response?.error || '未能提取到文章内容'), 'error');
    }
  } catch (error) {
    showMessage('❌ 提取失败: ' + error.message, 'error');
  } finally {
    btnGoExtract.disabled = false;
    btnGoExtract.textContent = originalText;
  }
}

// 自动检测所有平台的登录状态
async function autoDetectAllPlatforms(isManual = false, forceRefresh = false) {
  console.log('开始自动检测所有平台...', forceRefresh ? '(强制刷新)' : '');

  // 显示检测中的状态
  if (isManual) {
    const btn = document.getElementById('btnRefreshPlatforms');
    if (btn) btn.classList.add('spinning');
  }
  showAutoDetectStatus(forceRefresh ? '正在刷新登录状态...' : '正在检测登录状态...');

  try {
    const response = await chrome.runtime.sendMessage({
      action: 'checkAllPlatformsAuth',
      forceRefresh: forceRefresh
    });

    if (response.success && response.results) {
      let loggedInCount = 0;
      let newLoginCount = 0;

      // 更新所有平台的登录状态
      for (const result of response.results) {
        const wasAuthenticated = state.platforms[result.platformId]?.isAuthenticated;

        if (result.isAuthenticated) {
          loggedInCount++;
          if (!wasAuthenticated) {
            newLoginCount++;
          }
          state.platforms[result.platformId] = {
            isAuthenticated: true,
            cookies: result.cookies,
            username: result.username
          };
        } else {
          // 更新为未登录状态（无论之前是什么状态）
          state.platforms[result.platformId] = {
            isAuthenticated: false,
            cookies: null,
            username: null
          };
        }
      }

      // 保存更新后的状态
      await savePlatformStates();

      // 重新渲染界面
      renderPlatformList();
      renderPlatformGrid();

      // 显示检测结果
      if (isManual) {
        if (newLoginCount > 0) {
          showAutoDetectStatus(`新检测到 ${newLoginCount} 个已登录平台`, 'success');
        } else if (loggedInCount > 0) {
          showAutoDetectStatus(`已登录 ${loggedInCount} 个平台`, 'info');
        } else {
          showAutoDetectStatus('未检测到已登录的平台', 'info');
        }
      } else {
        if (loggedInCount > 0) {
          showAutoDetectStatus(`已自动登录 ${loggedInCount} 个平台`, 'success');
        } else {
          showAutoDetectStatus('未检测到已登录的平台', 'info');
        }
      }
      setTimeout(() => hideAutoDetectStatus(), 3000);

      console.log('自动检测完成，已登录平台数:', loggedInCount);
    } else {
      showAutoDetectStatus('检测失败: ' + (response.error || '未知错误'), 'error');
      setTimeout(() => hideAutoDetectStatus(), 3000);
    }
  } catch (error) {
    console.error('自动检测失败:', error);
    showAutoDetectStatus('检测失败: ' + error.message, 'error');
    setTimeout(() => hideAutoDetectStatus(), 3000);
  } finally {
    if (isManual) {
      const btn = document.getElementById('btnRefreshPlatforms');
      if (btn) btn.classList.remove('spinning');
    }
  }
}

// 显示自动检测状态
function showAutoDetectStatus(message, type = 'info') {
  let statusEl = document.getElementById('autoDetectStatus');
  if (!statusEl) {
    statusEl = document.createElement('div');
    statusEl.id = 'autoDetectStatus';
    statusEl.style.cssText = `
      position: fixed;
      top: 10px;
      left: 50%;
      transform: translateX(-50%);
      padding: 8px 16px;
      border-radius: 20px;
      font-size: 12px;
      z-index: 10000;
      transition: all 0.3s ease;
      backdrop-filter: blur(10px);
    `;
    document.body.appendChild(statusEl);
  }

  // 根据类型设置样式
  const colors = {
    info: 'background: rgba(59, 130, 246, 0.9); color: white;',
    success: 'background: rgba(34, 197, 94, 0.9); color: white;',
    error: 'background: rgba(239, 68, 68, 0.9); color: white;'
  };

  statusEl.style.cssText += colors[type] || colors.info;
  statusEl.textContent = message;
  statusEl.style.display = 'block';
}

// 隐藏自动检测状态
function hideAutoDetectStatus() {
  const statusEl = document.getElementById('autoDetectStatus');
  if (statusEl) {
    statusEl.style.display = 'none';
  }
}

// 加载平台状态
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

// 保存平台状态
async function savePlatformStates() {
  await chrome.storage.local.set({ platformStates: state.platforms });
}

// 渲染平台列表（左侧）
function renderPlatformList() {
  const container = document.getElementById('platformList');
  container.innerHTML = '';
  
  Object.values(PLATFORMS).forEach(platform => {
    const status = state.platforms[platform.id];
    const item = document.createElement('div');
    item.className = `platform-item ${status.isAuthenticated ? 'authenticated' : ''}`;
    
    // 显示用户名或登录状态
    let statusText;
    if (status.isAuthenticated) {
      statusText = status.username ? `✓ ${status.username}` : '✓ 已登录';
    } else {
      statusText = '未登录';
    }
    
    item.innerHTML = `
      <img src="${platform.icon}" alt="${platform.name}">
      <div class="info">
        <div class="name">${platform.name}</div>
        <div class="status ${status.isAuthenticated ? 'authenticated' : ''}">
          ${statusText}
        </div>
      </div>
    `;
    // 点击跳转到平台网站
    item.onclick = () => openPlatformWebsite(platform.id);
    container.appendChild(item);
  });
}

// 打开平台网站
function openPlatformWebsite(platformId) {
  const platform = PLATFORMS[platformId];
  if (platform && platform.domains && platform.domains.length > 0) {
    const url = `https://${platform.domains[0]}`;
    chrome.tabs.create({ url: url });
  }
}

// 渲染平台网格（右侧选择区）
function renderPlatformGrid() {
  const container = document.getElementById('platformGrid');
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
    } else {
      card.onclick = () => {
        showMessage(`请先登录 ${platform.name}`, 'info');
        openAuthModal(platform.id);
      };
    }
    
    container.appendChild(card);
  });
}

// 切换平台选择
function togglePlatform(platformId) {
  if (state.selectedPlatforms.has(platformId)) {
    state.selectedPlatforms.delete(platformId);
  } else {
    state.selectedPlatforms.add(platformId);
  }
  renderPlatformGrid();
  updateSyncButton();
}

// 更新同步按钮状态
function updateSyncButton() {
  const btnSync = document.getElementById('btnSync');
  const btnSaveDraft = document.getElementById('btnSaveDraft');

  const titleEl = document.getElementById('articleTitle');
  const contentEl = document.getElementById('articleContent');

  const title = titleEl ? titleEl.value.trim() : '';
  const content = contentEl ? contentEl.value.trim() : '';

  const disabled = state.selectedPlatforms.size === 0 || !title || !content || state.isSyncing;

  if (btnSync) btnSync.disabled = disabled;
  if (btnSaveDraft) btnSaveDraft.disabled = disabled;
}

// 打开登录弹窗
function openAuthModal(platformId) {
  state.currentAuthPlatform = platformId;
  const platform = PLATFORMS[platformId];
  
  document.getElementById('authModalTitle').textContent = `登录 ${platform.name}`;
  document.getElementById('cookieInput').value = '';
  document.getElementById('authModal').classList.remove('hidden');
}

// 关闭登录弹窗
function closeAuthModal() {
  document.getElementById('authModal').classList.add('hidden');
  state.currentAuthPlatform = null;
}

// 自动获取 Cookie
async function autoGetCookie() {
  const btn = document.getElementById('btnAutoGetCookie');
  btn.disabled = true;
  btn.innerHTML = '<span>⏳</span><span>获取中...</span>';
  
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tab) {
      showMessage('无法获取当前页面', 'error');
      return;
    }
    
    const platform = PLATFORMS[state.currentAuthPlatform];
    const isCorrectPlatform = platform.domains.some(domain => tab.url.includes(domain));
    
    if (!isCorrectPlatform) {
      showMessage(`请打开 ${platform.name} 页面后再试`, 'error');
      return;
    }
    
    const response = await chrome.runtime.sendMessage({
      action: 'getCookies',
      url: tab.url
    });
    
    if (response.success && response.cookies) {
      document.getElementById('cookieInput').value = response.cookies;
      showMessage('✅ Cookie 获取成功！', 'success');
    } else {
      showMessage('❌ ' + (response.error || '获取失败'), 'error');
    }
  } catch (error) {
    showMessage('❌ 获取失败: ' + error.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<span>🔄</span><span>自动获取当前页面 Cookie</span>';
  }
}

// 确认登录
async function confirmAuth() {
  const cookies = document.getElementById('cookieInput').value.trim();
  
  if (!cookies) {
    showMessage('请输入 Cookie', 'error');
    return;
  }
  
  const platformId = state.currentAuthPlatform;
  
  // 保存 Cookie
  state.platforms[platformId] = {
    isAuthenticated: true,
    cookies: cookies,
    username: null
  };
  
  await savePlatformStates();
  
  renderPlatformList();
  renderPlatformGrid();
  closeAuthModal();
  
  showMessage('✅ 登录成功！', 'success');
}

// ============ 编辑器功能 ============

// 切换编辑模式
function switchEditorMode(mode) {
  state.editorMode = mode;

  // 更新标签样式
  document.querySelectorAll('.editor-mode-tab').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.mode === mode);
  });

  // 切换容器显示
  document.getElementById('editContainer').classList.toggle('active', mode === 'edit');
  document.getElementById('previewContainer').classList.toggle('active', mode === 'preview');

  // 如果切换到预览模式，更新预览内容
  if (mode === 'preview') {
    updatePreview();
  }
}

// 更新预览内容
function updatePreview() {
  const previewContent = document.getElementById('previewContent');
  const title = document.getElementById('articleTitle').value || '无标题';
  const content = document.getElementById('articleContent').value;

  if (!content || content.trim() === '') {
    previewContent.innerHTML = '<p style="color: var(--text-muted); text-align: center; padding: 40px;">暂无预览内容</p>';
    return;
  }

  // 将 Markdown 转换为 HTML
  const html = markdownToHtml(content);
  previewContent.innerHTML = html;
}

// 打开预览页面
async function openPreviewPage() {
  const title = document.getElementById('articleTitle').value.trim();
  const content = document.getElementById('articleContent').value;

  if (!title || !content) {
    showMessage('请先输入标题和内容', 'error');
    return;
  }

  // 保存文章数据到 storage
  const articleData = {
    title,
    content,
    author: document.getElementById('articleAuthor')?.value || '',
    source: document.getElementById('articleSource')?.value || '',
    coverImage: state.article.coverImage || null
  };

  await chrome.storage.local.set({ previewArticle: articleData });

  // 打开预览页面
  const url = chrome.runtime.getURL('preview.html');
  window.open(url, '_blank');
}

// 预览文章（用于最近文章列表）
async function previewArticle(article) {
  // 保存文章数据到 storage
  const articleData = {
    title: article.title || '',
    content: article.content || '',
    author: article.author || '',
    source: article.source || '',
    coverImage: article.coverImage || null
  };

  await chrome.storage.local.set({ previewArticle: articleData });

  // 打开预览页面
  const url = chrome.runtime.getURL('preview.html');
  window.open(url, '_blank');
}

// HTML转义
function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// 执行编辑器命令
function execEditorCommand(btn) {
  const command = btn.dataset.command;
  const value = btn.dataset.value || null;

  document.getElementById('richEditor').focus();

  if (command === 'formatBlock' && value) {
    document.execCommand(command, false, value);
  } else {
    document.execCommand(command, false, null);
  }

  // 更新按钮状态
  updateToolbarState();
}

// 更新工具栏按钮状态
function updateToolbarState() {
  document.querySelectorAll('.rich-editor-toolbar button').forEach(btn => {
    const command = btn.dataset.command;
    if (command && document.queryCommandState(command)) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
}

// 处理封面上传
function handleCoverUpload(e) {
  const file = e.target.files[0];
  if (file) {
    handleCoverFile(file);
  }
}

// 处理封面文件
function handleCoverFile(file) {
  if (!file.type.startsWith('image/')) {
    showMessage('请选择图片文件', 'error');
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    showMessage('图片大小不能超过5MB', 'error');
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    state.article.coverImage = e.target.result;
    updateCoverDisplay();
    showMessage('封面图上传成功！', 'success');
  };
  reader.readAsDataURL(file);
}

// 更新封面显示
function updateCoverDisplay() {
  const coverUpload = document.getElementById('coverUpload');
  if (state.article.coverImage) {
    coverUpload.innerHTML = `
      <img src="${state.article.coverImage}" alt="封面图">
      <button class="remove-cover" onclick="removeCover(event)" title="删除封面">×</button>
    `;
    coverUpload.classList.add('has-image');
  } else {
    coverUpload.innerHTML = `
      <div class="cover-upload-placeholder">
        <div class="icon">🖼️</div>
        <div>点击上传封面图或拖拽图片到此处</div>
        <div style="font-size: 12px; margin-top: 4px; color: #bbb;">支持 JPG、PNG、GIF 格式</div>
      </div>
    `;
    coverUpload.classList.remove('has-image');
  }
}

// 删除封面
function removeCover(e) {
  e.stopPropagation();
  state.article.coverImage = null;
  document.getElementById('coverInput').value = '';
  updateCoverDisplay();
}

// 更新文章状态
function updateArticleState() {
  state.article.title = document.getElementById('articleTitle').value;
  state.article.author = document.getElementById('articleAuthor').value;
  state.article.source = document.getElementById('articleSource').value;
  updateSyncButton();
}

// 清空文章
function clearArticle() {
  if (!confirm('确定要清空所有内容吗？')) return;

  const titleEl = document.getElementById('articleTitle');
  const contentEl = document.getElementById('articleContent');
  
  if (titleEl) titleEl.value = '';
  if (contentEl) contentEl.value = '';

  state.article = {
    title: '',
    content: '',
    author: '',
    source: '',
    coverImage: null
  };

  updateSyncButton();
  showMessage('内容已清空', 'info');
}

// 插入图片
function insertImage() {
  const url = prompt('请输入图片链接：');
  if (url) {
    document.getElementById('richEditor').focus();
    document.execCommand('insertImage', false, url);
  }
}

// 插入链接
function insertLink() {
  const url = prompt('请输入链接地址：');
  if (url) {
    document.getElementById('richEditor').focus();
    document.execCommand('createLink', false, url);
  }
}

// 提取网页文章（使用 Readability.js）
async function extractArticle() {
  const btn = document.getElementById('btnExtract');
  if (!btn) return;
  
  btn.disabled = true;
  const originalText = btn.textContent;
  btn.textContent = '⏳ 提取中...';

  try {
    // 向 background script 发送提取请求
    const response = await chrome.runtime.sendMessage({
      action: 'extractCurrentArticle'
    });

    if (response && response.success) {
      const titleEl = document.getElementById('articleTitle');
      const contentEl = document.getElementById('articleContent');
      
      if (titleEl) titleEl.value = response.title || '';
      if (contentEl) contentEl.value = response.markdown || response.textContent || '';

      // 更新状态
      state.article.title = response.title || '';
      state.article.content = response.markdown || response.textContent || '';

      updateSyncButton();
      showMessage('✅ 文章提取成功！', 'success');
    } else {
      showMessage('❌ ' + (response?.error || '未能提取到文章内容'), 'error');
    }
  } catch (error) {
    showMessage('❌ 提取失败: ' + error.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = originalText;
  }
}

// Markdown 转 HTML - 增强版
function markdownToHtml(markdown) {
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
    const code = escapeHtml(block.code).replace(/\n/g, '<br>');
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
}

// HTML转义
function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// 开始同步
async function startSync() {
  const titleEl = document.getElementById('articleTitle');
  const contentEl = document.getElementById('articleContent');
  
  const title = titleEl ? titleEl.value.trim() : '';
  const content = contentEl ? contentEl.value.trim() : '';

  if (!title || !content) {
    showMessage('请填写文章标题和内容', 'error');
    return;
  }

  if (state.selectedPlatforms.size === 0) {
    showMessage('请选择要同步的平台', 'error');
    return;
  }

  // 更新文章状态
  state.article = {
    title,
    content,
    author: '',
    source: '',
    coverImage: state.article.coverImage
  };

  state.isSyncing = true;
  updateSyncButton();

  const syncProgress = document.getElementById('syncProgress');
  const progressList = document.getElementById('progressList');
  
  if (syncProgress) syncProgress.classList.remove('hidden');
  if (progressList) progressList.innerHTML = '';

  // 为每个选中的平台创建进度项
  const platforms = Array.from(state.selectedPlatforms);
  platforms.forEach(platformId => {
    const platform = PLATFORMS[platformId];
    const item = document.createElement('div');
    item.className = 'progress-item';
    item.id = `progress-${platformId}`;
    item.innerHTML = `
      <img src="${platform.icon}" alt="${platform.name}">
      <div class="info">
        <div class="name">${platform.name}</div>
        <div class="status">准备同步...</div>
      </div>
    `;
    if (progressList) progressList.appendChild(item);
  });

  // 逐个平台同步并收集结果
  const syncResults = [];
  for (const platformId of platforms) {
    const result = await syncToPlatformWithResult(platformId, title, content, '', '');
    syncResults.push(result);
  }

  state.isSyncing = false;
  updateSyncButton();

  if (title && content) {
    chrome.runtime.sendMessage({
      action: 'saveRecentArticle',
      article: {
        title,
        content,
        author: document.getElementById('articleAuthor')?.value || '',
        source: document.getElementById('articleSource')?.value || '',
        coverImage: state.article.coverImage
      }
    });
  }

  // 发送同步完成通知
  try {
    await chrome.runtime.sendMessage({
      action: 'sendSyncNotification',
      articleTitle: title,
      results: syncResults
    });
  } catch (error) {
    console.log('发送通知失败:', error);
  }

  showMessage('✅ 同步完成！', 'success');
}

// 开始保存草稿
async function startSaveDraft() {
  const titleEl = document.getElementById('articleTitle');
  const contentEl = document.getElementById('articleContent');

  const title = titleEl ? titleEl.value.trim() : '';
  const content = contentEl ? contentEl.value.trim() : '';

  if (!title || !content) {
    showMessage('请填写文章标题和内容', 'error');
    return;
  }

  if (state.selectedPlatforms.size === 0) {
    showMessage('请选择要保存草稿的平台', 'error');
    return;
  }

  // 更新文章状态
  state.article = {
    title,
    content,
    author: '',
    source: '',
    coverImage: state.article.coverImage
  };

  state.isSyncing = true;
  updateSyncButton();

  const syncProgress = document.getElementById('syncProgress');
  const progressList = document.getElementById('progressList');

  if (syncProgress) syncProgress.classList.remove('hidden');
  if (progressList) progressList.innerHTML = '';

  // 为每个选中的平台创建进度项
  const platforms = Array.from(state.selectedPlatforms);
  platforms.forEach(platformId => {
    const platform = PLATFORMS[platformId];
    const item = document.createElement('div');
    item.className = 'progress-item';
    item.id = `progress-${platformId}`;
    item.innerHTML = `
      <img src="${platform.icon}" alt="${platform.name}">
      <div class="info">
        <div class="name">${platform.name}</div>
        <div class="status">准备保存草稿...</div>
      </div>
    `;
    if (progressList) progressList.appendChild(item);
  });

  // 逐个平台保存草稿
  for (const platformId of platforms) {
    await saveDraftToPlatform(platformId, title, content, '', '');
  }

  state.isSyncing = false;
  updateSyncButton();

  if (title && content) {
    chrome.runtime.sendMessage({
      action: 'saveRecentArticle',
      article: {
        title,
        content,
        author: document.getElementById('articleAuthor')?.value || '',
        source: document.getElementById('articleSource')?.value || '',
        coverImage: state.article.coverImage
      }
    });
  }

  showMessage('✅ 草稿保存完成！', 'success');
}

// 保存草稿到单个平台
async function saveDraftToPlatform(platformId, title, content, author, source) {
  const platform = PLATFORMS[platformId];
  const progressItem = document.getElementById(`progress-${platformId}`);
  const statusEl = progressItem.querySelector('.status');

  statusEl.textContent = '保存草稿中...';

  try {
    const result = await chrome.runtime.sendMessage({
      action: 'saveDraft',
      platform: platformId,
      article: {
        title,
        content,
        author,
        source,
        coverImage: state.article.coverImage
      },
      cookies: state.platforms[platformId]?.cookies
    });

    if (result.success) {
      progressItem.classList.add('success');
      statusEl.textContent = result.draftOnly ? '✅ 草稿已保存' : '✅ 已发布';
      statusEl.classList.add('success');

      // 添加链接
      if (result.url) {
        const infoEl = progressItem.querySelector('.info');
        const linkEl = document.createElement('a');
        linkEl.href = result.url;
        linkEl.target = '_blank';
        linkEl.textContent = '查看草稿';
        linkEl.style.cssText = 'color: var(--neon-cyan); font-size: 12px; margin-top: 4px; display: inline-block;';
        infoEl.appendChild(linkEl);
      }
    } else {
      progressItem.classList.add('error');
      statusEl.textContent = `❌ ${result.error || '保存失败'}`;
      statusEl.classList.add('error');
    }
  } catch (error) {
    progressItem.classList.add('error');
    statusEl.textContent = `❌ ${error.message}`;
    statusEl.classList.add('error');
  }
}

// 同步到单个平台
async function syncToPlatform(platformId, title, content, author, source) {
  await syncToPlatformWithResult(platformId, title, content, author, source);
}

// 同步到单个平台并返回结果
async function syncToPlatformWithResult(platformId, title, content, author, source) {
  const platform = PLATFORMS[platformId];
  const progressItem = document.getElementById(`progress-${platformId}`);
  const statusEl = progressItem.querySelector('.status');

  statusEl.textContent = '同步中...';

  try {
    const result = await chrome.runtime.sendMessage({
      action: 'publishArticle',
      platform: platformId,
      article: {
        title,
        content,
        author,
        source,
        coverImage: state.article.coverImage
      },
      cookies: state.platforms[platformId].cookies
    });

    if (result.success) {
      progressItem.classList.add('success');
      statusEl.textContent = '✓ 同步成功';
      statusEl.classList.add('success');
      return { platform: platformId, success: true };
    } else {
      progressItem.classList.add('error');
      statusEl.textContent = '✗ ' + (result.error || '同步失败');
      statusEl.classList.add('error');
      return { platform: platformId, success: false, error: result.error || '同步失败' };
    }
  } catch (error) {
    progressItem.classList.add('error');
    statusEl.textContent = '✗ ' + error.message;
    statusEl.classList.add('error');
    return { platform: platformId, success: false, error: error.message };
  }
}

// 显示消息
function showMessage(text, type = 'info') {
  const message = document.createElement('div');
  message.className = `message ${type}`;
  message.textContent = text;
  document.body.appendChild(message);

  setTimeout(() => {
    message.remove();
  }, 3000);
}

// ============ 定时任务功能 ============

// 切换标签页
function switchTab(tabName) {
  document.querySelectorAll('.tab').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.tab === tabName);
  });
  document.querySelectorAll('.tab-content').forEach(content => {
    content.classList.toggle('active', content.id === `tab-${tabName}`);
  });

  if (tabName === 'scheduler') {
    loadScheduledTasks();
  } else if (tabName === 'recent') {
    loadRecentArticles();
  }
}

// 渲染定时任务平台选择
function renderSchedulerPlatforms() {
  const container = document.getElementById('schedulerPlatforms');
  if (!container) return;
  
  container.innerHTML = '';

  Object.values(PLATFORMS).forEach(platform => {
    const status = state.platforms[platform.id];
    if (!status.isAuthenticated) return;

    const label = document.createElement('label');
    label.innerHTML = `
      <input type="checkbox" value="${platform.id}" class="scheduler-platform-checkbox">
      <img src="${platform.icon}" style="width: 16px; height: 16px;">
      ${platform.name}
    `;
    container.appendChild(label);
  });
}

// 加载定时任务列表
async function loadScheduledTasks() {
  const container = document.getElementById('schedulerList');
  if (!container) return;
  
  try {
    const response = await chrome.runtime.sendMessage({ action: 'getScheduledTasks' });
    const tasks = response.success ? response.tasks : [];
    
    container.innerHTML = '';
    
    if (tasks.length === 0) {
      container.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 40px;">暂无定时任务</div>';
      return;
    }
    
    tasks.forEach(task => {
      const item = document.createElement('div');
      item.className = 'scheduler-item';
      
      const platformNames = task.platforms.map(pid => PLATFORMS[pid]?.name || pid).join(', ');
      const timeStr = `${String(task.schedule.hour).padStart(2, '0')}:${String(task.schedule.minute).padStart(2, '0')}`;
      
      item.innerHTML = `
        <div class="info">
          <div class="name">${task.name}</div>
          <div class="meta">⏰ ${timeStr} ${task.isRecurring ? '每天' : '仅一次'} | 🚀 ${platformNames}</div>
        </div>
        <div class="actions">
          <button class="btn btn-secondary btn-small" onclick="toggleTaskStatus('${task.id}')">
            ${task.status === 'active' ? '⏸️ 暂停' : '▶️ 恢复'}
          </button>
          <button class="btn btn-secondary btn-small" onclick="deleteTask('${task.id}')">🗑️ 删除</button>
        </div>
      `;
      container.appendChild(item);
    });
  } catch (error) {
    console.error('加载定时任务失败:', error);
    container.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 40px;">加载失败</div>';
  }
}

// 创建定时任务
async function createScheduledTaskFromUI() {
  const name = document.getElementById('schedulerTaskName')?.value?.trim();
  const time = document.getElementById('schedulerTime')?.value;
  const isRecurring = document.getElementById('schedulerRecurring')?.value === 'true';
  const draftOnly = document.getElementById('schedulerDraftOnly')?.checked || false;
  
  if (!name) {
    showMessage('请输入任务名称', 'error');
    return;
  }
  
  // 获取选中的平台
  const platforms = [];
  document.querySelectorAll('.scheduler-platform-checkbox:checked').forEach(cb => {
    platforms.push(cb.value);
  });
  
  if (platforms.length === 0) {
    showMessage('请至少选择一个平台', 'error');
    return;
  }
  
  const [hour, minute] = time.split(':').map(Number);
  
  const taskData = {
    name,
    platforms,
    schedule: { hour, minute },
    isRecurring,
    draftOnly,
    contentSource: 'manual',
    article: {
      title: document.getElementById('articleTitle')?.value || '',
      content: document.getElementById('articleContent')?.value || ''
    }
  };
  
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'createScheduledTask',
      taskData
    });
    
    if (response.success) {
      showMessage('✅ 定时任务创建成功', 'success');
      document.getElementById('schedulerForm').classList.add('hidden');
      loadScheduledTasks();
    } else {
      showMessage('❌ 创建失败: ' + response.error, 'error');
    }
  } catch (error) {
    showMessage('❌ 创建失败: ' + error.message, 'error');
  }
}

// 切换任务状态
async function toggleTaskStatus(taskId) {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'toggleTaskStatus',
      taskId
    });
    
    if (response.success) {
      loadScheduledTasks();
      showMessage('✅ 任务状态已更新', 'success');
    }
  } catch (error) {
    showMessage('❌ 操作失败: ' + error.message, 'error');
  }
}

// 删除任务
async function deleteTask(taskId) {
  if (!confirm('确定要删除这个定时任务吗？')) return;
  
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'deleteScheduledTask',
      taskId
    });
    
    if (response.success) {
      loadScheduledTasks();
      showMessage('✅ 任务已删除', 'success');
    }
  } catch (error) {
    showMessage('❌ 删除失败: ' + error.message, 'error');
  }
}

// 加载最近文章到下拉框
async function loadRecentArticlesForSelect() {
  const select = document.getElementById('schedulerArticle');
  select.innerHTML = '<option value="">使用当前文章</option>';

  try {
    const response = await chrome.runtime.sendMessage({ action: 'getRecentArticles' });
    if (response.success && response.articles.length > 0) {
      response.articles.forEach((article, index) => {
        const option = document.createElement('option');
        option.value = index;
        option.textContent = article.title;
        select.appendChild(option);
      });
    }
  } catch (error) {
    console.error('加载最近文章失败:', error);
  }
}

// 当前选中的内容源
let currentContentSource = 'manual';
let currentAIGeneratedArticle = null;

// 从UI创建定时任务
async function createScheduledTaskFromUI() {
  const name = document.getElementById('schedulerTaskName').value.trim();
  const time = document.getElementById('schedulerTime').value;
  const isRecurring = document.getElementById('schedulerRecurring').checked;
  const draftOnly = document.getElementById('schedulerDraftOnly').checked;

  // 获取选中的平台
  const platforms = [];
  document.querySelectorAll('.scheduler-platform-checkbox:checked').forEach(cb => {
    platforms.push(cb.value);
  });

  if (!name) {
    showMessage('请输入任务名称', 'error');
    return;
  }

  if (platforms.length === 0) {
    showMessage('请至少选择一个平台', 'error');
    return;
  }

  // 根据内容源获取文章
  let taskData = {
    name,
    platforms,
    schedule: { hour: parseInt(time.split(':')[0]), minute: parseInt(time.split(':')[1]) },
    isRecurring,
    draftOnly,
    contentSource: currentContentSource
  };

  switch (currentContentSource) {
    case 'manual':
      // 使用当前文章
      const title = document.getElementById('articleTitle').value.trim();
      const content = document.getElementById('articleContent').value.trim();
      const author = document.getElementById('articleAuthor').value.trim();
      const source = document.getElementById('articleSource').value.trim();
      if (!title || !content) {
        showMessage('当前文章标题或内容为空', 'error');
        return;
      }
      taskData.article = {
        title,
        content,
        author,
        source,
        coverImage: state.article.coverImage
      };

      // 保存到最近文章
      await chrome.runtime.sendMessage({
        action: 'saveRecentArticle',
        article: { title, content, author, source, coverImage: state.article.coverImage }
      });
      break;

    case 'recent':
      // 使用最近文章
      const articleIndex = document.getElementById('schedulerArticle').value;
      if (articleIndex !== '') {
        const response = await chrome.runtime.sendMessage({ action: 'getRecentArticles' });
        if (response.success && response.articles[articleIndex]) {
          taskData.article = response.articles[articleIndex];
        } else {
          showMessage('获取文章失败', 'error');
          return;
        }
      }
      break;

    case 'ai':
      // AI生成配置
      const topic = document.getElementById('aiTopic').value.trim();
      const template = document.getElementById('aiTemplate').value;
      const customPrompt = document.getElementById('aiCustomPrompt').value.trim();

      if (!topic) {
        showMessage('请输入文章主题', 'error');
        return;
      }

      taskData.aiConfig = {
        topic,
        template,
        customPrompt: template === 'custom' ? customPrompt : null
      };
      break;
  }

  try {
    const response = await chrome.runtime.sendMessage({
      action: 'createScheduledTask',
      taskData
    });

    if (response.success) {
      showMessage('定时任务创建成功！', 'success');
      document.getElementById('schedulerForm').classList.add('hidden');
      resetSchedulerForm();
      loadScheduledTasks();
    } else {
      showMessage('创建失败: ' + response.error, 'error');
    }
  } catch (error) {
    showMessage('创建失败: ' + error.message, 'error');
  }
}

// 重置表单
function resetSchedulerForm() {
  document.getElementById('schedulerTaskName').value = '';
  document.getElementById('schedulerTime').value = '8:00';
  document.getElementById('schedulerArticle').value = '';
  document.getElementById('schedulerRecurring').checked = true;
  document.getElementById('schedulerDraftOnly').checked = false;
  document.querySelectorAll('.scheduler-platform-checkbox').forEach(cb => {
    cb.checked = false;
  });
}

// 加载定时任务列表
async function loadScheduledTasks() {
  try {
    const response = await chrome.runtime.sendMessage({ action: 'getScheduledTasks' });
    const container = document.getElementById('schedulerList');

    if (!response.success || response.tasks.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 40px; color: #999;">
          <div style="font-size: 48px; margin-bottom: 12px;">⏰</div>
          <div>暂无定时任务</div>
          <div style="font-size: 12px; margin-top: 8px;">点击上方按钮创建你的第一个定时任务</div>
        </div>
      `;
      return;
    }

    container.innerHTML = '';
    response.tasks.forEach(task => {
      const item = document.createElement('div');
      item.className = `scheduler-item ${task.status}`;

      const timeStr = `${task.schedule.hour}:${task.schedule.minute.toString().padStart(2, '0')}`;
      const platformNames = task.platforms.map(pid => PLATFORMS[pid]?.name || pid).join(', ');
      const nextRunStr = task.nextRunAt ? new Date(task.nextRunAt).toLocaleString('zh-CN') : '-';

      const recurringText = task.isRecurring ? '(重复)' : '(一次性)';
      const statusAction = task.status === 'active' ? '暂停' : '恢复';
      const statusIcon = task.status === 'active' ? '⏸️' : '▶️';
      
      item.innerHTML = `
        <div class="info">
          <div class="name">${task.name}</div>
          <div class="meta">
            ⏰ ${timeStr} ${recurringText} | 
            📤 ${platformNames} |
            下次: ${nextRunStr}
          </div>
        </div>
        <span class="status ${task.status}">${getStatusText(task.status)}</span>
        <div class="actions">
          <button class="btn-icon" onclick="toggleTaskStatus('${task.id}')" title="${statusAction}">
            ${statusIcon}
          </button>
          <button class="btn-icon" onclick="deleteTask('${task.id}')" title="删除">🗑️</button>
        </div>
      `;
      container.appendChild(item);
    });
  } catch (error) {
    console.error('加载定时任务失败:', error);
  }
}

// 获取状态文本
function getStatusText(status) {
  const texts = {
    active: '运行中',
    paused: '已暂停',
    completed: '已完成'
  };
  return texts[status] || status;
}

// 切换任务状态
async function toggleTaskStatus(taskId) {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'toggleTaskStatus',
      taskId
    });

    if (response.success) {
      showMessage(response.task.status === 'active' ? '任务已恢复' : '任务已暂停', 'success');
      loadScheduledTasks();
    } else {
      showMessage('操作失败: ' + response.error, 'error');
    }
  } catch (error) {
    showMessage('操作失败: ' + error.message, 'error');
  }
}

// 删除任务
async function deleteTask(taskId) {
  if (!confirm('确定要删除这个定时任务吗？')) return;

  try {
    const response = await chrome.runtime.sendMessage({
      action: 'deleteScheduledTask',
      taskId
    });

    if (response.success) {
      showMessage('任务已删除', 'success');
      loadScheduledTasks();
    } else {
      showMessage('删除失败: ' + response.error, 'error');
    }
  } catch (error) {
    showMessage('删除失败: ' + error.message, 'error');
  }
}

// 加载最近文章列表
async function loadRecentArticles() {
  try {
    const response = await chrome.runtime.sendMessage({ action: 'getRecentArticles' });
    const container = document.getElementById('recentList');

    if (!response.success || response.articles.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 40px; color: #999;">
          <div style="font-size: 48px; margin-bottom: 12px;">📚</div>
          <div>暂无最近文章</div>
          <div style="font-size: 12px; margin-top: 8px;">同步文章后会自动保存到这里</div>
        </div>
      `;
      return;
    }

    container.innerHTML = '';
    const articles = response.articles.slice(0, 5);
    
    articles.forEach((article, index) => {
      const item = document.createElement('div');
      item.className = 'recent-item';

      const timeStr = article.savedAt ? new Date(article.savedAt).toLocaleString('zh-CN') : '-';

      item.innerHTML = `
        <div class="info">
          <div class="title">${article.title}</div>
          <div class="time">${timeStr}</div>
        </div>
        <div class="actions">
          <button class="btn btn-secondary btn-icon btn-edit" title="加载到编辑器">
            ✏️
          </button>
          <button class="btn btn-secondary btn-icon btn-view" title="预览文章">
            👁️
          </button>
        </div>
      `;

      // 点击整个文章项加载到编辑器
      item.onclick = (e) => {
        // 如果点击的是按钮，不触发加载
        if (e.target.closest('.btn')) return;
        loadArticleToEditor(article);
      };

      // 编辑按钮 - 加载到编辑器
      item.querySelector('.btn-edit').onclick = (e) => {
        e.stopPropagation();
        loadArticleToEditor(article);
      };

      // 查看按钮 - 预览文章
      item.querySelector('.btn-view').onclick = (e) => {
        e.stopPropagation();
        previewArticle(article);
      };

      container.appendChild(item);
    });
  } catch (error) {
    console.error('加载最近文章失败:', error);
  }
}

// 加载文章到编辑器
function loadArticleToEditor(article) {
  const titleEl = document.getElementById('articleTitle');
  const contentEl = document.getElementById('articleContent');

  if (titleEl) titleEl.value = article.title || '';
  if (contentEl) contentEl.value = article.content || '';

  // 加载封面图
  if (article.coverImage) {
    state.article.coverImage = article.coverImage;
    updateCoverDisplay();
  }

  // 更新状态
  state.article = {
    title: article.title || '',
    content: article.content || '',
    author: article.author || '',
    source: article.source || '',
    coverImage: article.coverImage || null
  };

  updateSyncButton();

  // 切换到同步标签页
  switchTab('sync');

  showMessage('文章已加载到编辑器', 'success');
}

// 页面加载时初始化定时任务列表
loadScheduledTasks();

// 绑定事件
function bindEvents() {
  // 标签页切换
  document.querySelectorAll('.tab').forEach(tab => {
    tab.onclick = () => switchTab(tab.dataset.tab);
  });

  // 登录弹窗
  const closeAuthModalBtn = document.getElementById('closeAuthModal');
  if (closeAuthModalBtn) closeAuthModalBtn.onclick = closeAuthModal;
  
  const btnCancelAuth = document.getElementById('btnCancelAuth');
  if (btnCancelAuth) btnCancelAuth.onclick = closeAuthModal;
  
  const btnConfirmAuth = document.getElementById('btnConfirmAuth');
  if (btnConfirmAuth) btnConfirmAuth.onclick = confirmAuth;
  
  const btnAutoGetCookie = document.getElementById('btnAutoGetCookie');
  if (btnAutoGetCookie) btnAutoGetCookie.onclick = autoGetCookie;

  // 刷新平台登录状态按钮（按住Ctrl键点击可强制刷新，跳过缓存）
  const btnRefresh = document.getElementById('refreshPlatforms');
  if (btnRefresh) {
    btnRefresh.onclick = (e) => autoDetectAllPlatforms(true, e.ctrlKey || e.metaKey);
  }

  // 文章编辑
  const btnExtract = document.getElementById('btnExtract');
  if (btnExtract) btnExtract.onclick = extractArticle;
  
  // 从URL提取按钮
  const btnExtractFromUrl = document.getElementById('btnExtractFromUrl');
  if (btnExtractFromUrl) {
    btnExtractFromUrl.onclick = () => {
      const urlInputGroup = document.getElementById('urlInputGroup');
      if (urlInputGroup) {
        urlInputGroup.style.display = 'block';
        document.getElementById('articleUrl')?.focus();
      }
    };
  }
  
  // URL提取按钮
  const btnGoExtract = document.getElementById('btnGoExtract');
  if (btnGoExtract) {
    btnGoExtract.onclick = () => {
      const url = document.getElementById('articleUrl')?.value;
      extractArticleFromUrl(url);
    };
  }
  
  // URL输入框回车键支持
  const articleUrl = document.getElementById('articleUrl');
  if (articleUrl) {
    articleUrl.onkeypress = (e) => {
      if (e.key === 'Enter') {
        extractArticleFromUrl(articleUrl.value);
      }
    };
  }
  
  const btnClear = document.getElementById('btnClear');
  if (btnClear) btnClear.onclick = clearArticle;
  
  const btnAIGenerate = document.getElementById('btnAIGenerate');
  if (btnAIGenerate) btnAIGenerate.onclick = showAIGenerateModal;

  // 编辑器模式切换
  const tabEdit = document.getElementById('tabEdit');
  const tabPreview = document.getElementById('tabPreview');
  if (tabEdit) {
    tabEdit.onclick = () => switchEditorMode('edit');
  }
  if (tabPreview) {
    tabPreview.onclick = () => switchEditorMode('preview');
  }

  // 预览按钮
  const btnPreview = document.getElementById('btnPreview');
  if (btnPreview) {
    btnPreview.onclick = openPreviewPage;
  }

  const articleTitle = document.getElementById('articleTitle');
  if (articleTitle) articleTitle.oninput = updateSyncButton;
  
  const articleContent = document.getElementById('articleContent');
  if (articleContent) {
    articleContent.addEventListener('input', () => {
      state.article.content = articleContent.value;
      updateSyncButton();
      // 实时更新预览
      if (state.editorMode === 'preview') {
        updatePreview();
      }
    });
  }
  
  // 平台选择
  const btnSelectAll = document.getElementById('btnSelectAll');
  if (btnSelectAll) {
    btnSelectAll.onclick = () => {
      Object.keys(PLATFORMS).forEach(id => {
        if (state.platforms[id].isAuthenticated) {
          state.selectedPlatforms.add(id);
        }
      });
      renderPlatformGrid();
      updateSyncButton();
    };
  }
  
  const btnSelectNone = document.getElementById('btnSelectNone');
  if (btnSelectNone) {
    btnSelectNone.onclick = () => {
      state.selectedPlatforms.clear();
      renderPlatformGrid();
      updateSyncButton();
    };
  }
  
  // 同步
  const btnSync = document.getElementById('btnSync');
  if (btnSync) btnSync.onclick = startSync;

  // 保存草稿
  const btnSaveDraft = document.getElementById('btnSaveDraft');
  if (btnSaveDraft) btnSaveDraft.onclick = startSaveDraft;

  // ============ 定时任务事件绑定 ============
  const btnShowSchedulerForm = document.getElementById('btnShowSchedulerForm');
  if (btnShowSchedulerForm) {
    btnShowSchedulerForm.onclick = () => {
      document.getElementById('schedulerForm').classList.remove('hidden');
      renderSchedulerPlatforms();
    };
  }
  
  const btnCancelScheduler = document.getElementById('btnCancelScheduler');
  if (btnCancelScheduler) {
    btnCancelScheduler.onclick = () => {
      document.getElementById('schedulerForm').classList.add('hidden');
    };
  }
  
  const btnCreateScheduler = document.getElementById('btnCreateScheduler');
  if (btnCreateScheduler) {
    btnCreateScheduler.onclick = createScheduledTaskFromUI;
  }

  // ============ AI配置事件绑定 ============
  const btnSaveAIConfig = document.getElementById('btnSaveAIConfig');
  if (btnSaveAIConfig) {
    btnSaveAIConfig.onclick = saveAIConfig;
  }

  const btnTestAI = document.getElementById('btnTestAI');
  if (btnTestAI) {
    btnTestAI.onclick = testAIConnection;
  }

  const btnSaveTemplate = document.getElementById('btnSaveTemplate');
  if (btnSaveTemplate) {
    btnSaveTemplate.onclick = saveTemplate;
  }

  // AI模板选择
  const aiTemplate = document.getElementById('aiTemplate');
  if (aiTemplate) {
    aiTemplate.onchange = loadTemplateContent;
  }

  // ============ 通知配置事件绑定 ============
  const btnSaveNotificationConfig = document.getElementById('btnSaveNotificationConfig');
  if (btnSaveNotificationConfig) {
    btnSaveNotificationConfig.onclick = saveNotificationConfig;
  }

  const btnTestNotification = document.getElementById('btnTestNotification');
  if (btnTestNotification) {
    btnTestNotification.onclick = testNotification;
  }

  // 邮件发送方式切换
  const qqEmailMethod = document.getElementById('qqEmailMethod');
  if (qqEmailMethod) {
    qqEmailMethod.onchange = function() {
      updateEmailMethodUI(this.value);
    };
  }
}

// 切换标签页
function switchTab(tabName) {
  // 更新标签样式
  document.querySelectorAll('.tab').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.tab === tabName);
  });
  
  // 切换内容显示
  document.querySelectorAll('.tab-content').forEach(content => {
    content.classList.toggle('active', content.id === `content-${tabName}`);
  });
  
  // 加载对应数据
  if (tabName === 'scheduler') {
    loadScheduledTasks();
  } else if (tabName === 'recent') {
    loadRecentArticles();
  } else if (tabName === 'ai') {
    loadAIConfig();
  } else if (tabName === 'notification') {
    loadNotificationConfig();
  }
}

// 显示AI生成弹窗（简化版）
function showAIGenerateModal() {
  showMessage('AI生成功能开发中...', 'info');
}

// ============ AI功能函数 ============

// 选择内容源
function selectContentSource(source) {
  currentContentSource = source;

  // 更新UI
  document.querySelectorAll('.content-source-option').forEach(option => {
    option.classList.toggle('selected', option.dataset.source === source);
  });

  // 显示/隐藏对应的配置区域
  const aiConfig = document.getElementById('aiGenerationConfig');
  const recentSelect = document.getElementById('recentArticleSelectGroup');

  if (aiConfig) {
    aiConfig.classList.toggle('hidden', source !== 'ai');
  }
  if (recentSelect) {
    recentSelect.classList.toggle('hidden', source !== 'recent');
  }
}

// 选择AI提供商
function selectAIProvider(provider) {
  document.querySelectorAll('.ai-provider-option').forEach(option => {
    option.classList.toggle('selected', option.dataset.provider === provider);
  });
}

// 测试AI生成
async function testAIGeneration() {
  const topic = document.getElementById('aiTopic').value.trim();
  const template = document.getElementById('aiTemplate').value;
  const customPrompt = document.getElementById('aiCustomPrompt').value.trim();

  if (!topic) {
    showMessage('请输入文章主题', 'error');
    return;
  }

  const btn = document.getElementById('btnTestAI');
  btn.disabled = true;
  btn.innerHTML = '<span>⏳</span><span>生成中...</span>';

  try {
    const response = await chrome.runtime.sendMessage({
      action: 'generateContentWithAI',
      topic,
      template,
      customPrompt: template === 'custom' ? customPrompt : null
    });

    if (response.success) {
      currentAIGeneratedArticle = response.result;
      showAIPreview(response.result);
      showMessage('AI生成成功！', 'success');
    } else {
      showMessage('生成失败: ' + response.error, 'error');
    }
  } catch (error) {
    showMessage('生成失败: ' + error.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<span>✨</span><span>测试生成</span>';
  }
}

// 显示AI生成预览
function showAIPreview(article) {
  document.getElementById('aiPreviewTitle').textContent = article.title;
  document.getElementById('aiPreviewContent').innerHTML = article.content.replace(/\n/g, '<br>');
  document.getElementById('aiPreviewModal').classList.remove('hidden');
}

// 关闭AI预览
function closeAIPreview() {
  document.getElementById('aiPreviewModal').classList.add('hidden');
}

// 使用AI生成的文章
function useAIGeneratedArticle() {
  if (currentAIGeneratedArticle) {
    document.getElementById('articleTitle').value = currentAIGeneratedArticle.title;
    document.getElementById('articleContent').value = currentAIGeneratedArticle.content;
    updateSyncButton();
    closeAIPreview();
    showMessage('文章已加载到编辑器', 'success');
  }
}

// 保存AI配置
async function saveAIConfig() {
  const provider = document.querySelector('.ai-provider-option.selected')?.dataset.provider || 'openai';
  const apiKey = document.getElementById('aiApiKey').value.trim();
  const apiUrl = document.getElementById('aiApiUrl').value.trim();
  const model = document.getElementById('aiModel').value.trim();
  const temperature = parseFloat(document.getElementById('aiTemperature').value);
  const maxTokens = parseInt(document.getElementById('aiMaxTokens').value);

  if (!apiKey) {
    showMessage('请输入API Key', 'error');
    return;
  }

  try {
    const response = await chrome.runtime.sendMessage({
      action: 'saveAIConfig',
      config: {
        provider,
        apiKey,
        apiUrl,
        model,
        temperature,
        maxTokens
      }
    });

    if (response.success) {
      showMessage('AI配置保存成功！', 'success');
    } else {
      showMessage('保存失败: ' + response.error, 'error');
    }
  } catch (error) {
    showMessage('保存失败: ' + error.message, 'error');
  }
}

// 加载模板内容
async function loadTemplateContent() {
  const templateKey = document.getElementById('templateSelect').value;

  try {
    const response = await chrome.runtime.sendMessage({
      action: 'getPromptTemplates'
    });

    if (response.success && response.templates[templateKey]) {
      document.getElementById('templateContent').value = response.templates[templateKey].prompt;
    }
  } catch (error) {
    console.error('加载模板失败:', error);
  }
}

// 保存模板
async function saveTemplate() {
  const templateKey = document.getElementById('templateSelect').value;
  const prompt = document.getElementById('templateContent').value.trim();

  if (!prompt) {
    showMessage('请输入模板内容', 'error');
    return;
  }

  try {
    const response = await chrome.runtime.sendMessage({
      action: 'savePromptTemplate',
      key: templateKey,
      template: {
        name: document.querySelector(`#templateSelect option[value="${templateKey}"]`)?.textContent || '自定义',
        prompt
      }
    });

    if (response.success) {
      showMessage('模板保存成功！', 'success');
    } else {
      showMessage('保存失败: ' + response.error, 'error');
    }
  } catch (error) {
    showMessage('保存失败: ' + error.message, 'error');
  }
}

// 初始化AI配置
async function initAIConfig() {
  console.log('AI配置初始化完成');
}

// 加载AI配置
async function loadAIConfig() {
  try {
    const response = await chrome.runtime.sendMessage({ action: 'getAIConfig' });
    if (response.success && response.config) {
      const config = response.config;
      const providerEl = document.getElementById('aiProvider');
      const apiKeyEl = document.getElementById('aiApiKey');
      const apiUrlEl = document.getElementById('aiApiUrl');
      const modelEl = document.getElementById('aiModel');
      const temperatureEl = document.getElementById('aiTemperature');
      const maxTokensEl = document.getElementById('aiMaxTokens');
      
      if (providerEl) providerEl.value = config.provider || 'openai';
      if (apiKeyEl) apiKeyEl.value = config.apiKey || '';
      if (apiUrlEl) apiUrlEl.value = config.apiUrl || '';
      if (modelEl) modelEl.value = config.model || '';
      if (temperatureEl) temperatureEl.value = config.temperature || 0.7;
      if (maxTokensEl) maxTokensEl.value = config.maxTokens || 2000;
    }
    
    // 加载模板内容
    await loadTemplateContent();
  } catch (error) {
    console.error('加载AI配置失败:', error);
  }
}

// 保存AI配置
async function saveAIConfig() {
  const provider = document.getElementById('aiProvider')?.value || 'openai';
  const apiKey = document.getElementById('aiApiKey')?.value || '';
  const apiUrl = document.getElementById('aiApiUrl')?.value || '';
  const model = document.getElementById('aiModel')?.value || '';
  const temperature = parseFloat(document.getElementById('aiTemperature')?.value || 0.7);
  const maxTokens = parseInt(document.getElementById('aiMaxTokens')?.value || 2000);

  const config = {
    provider,
    apiKey,
    apiUrl,
    model,
    temperature,
    maxTokens
  };

  try {
    await chrome.runtime.sendMessage({
      action: 'saveAIConfig',
      config
    });
    showMessage('✅ AI配置已保存', 'success');
  } catch (error) {
    showMessage('❌ 保存失败: ' + error.message, 'error');
  }
}

// 测试AI连接
async function testAIConnection() {
  const provider = document.getElementById('aiProvider')?.value || 'openai';
  const apiKey = document.getElementById('aiApiKey')?.value?.trim() || '';
  const apiUrl = document.getElementById('aiApiUrl')?.value?.trim() || '';
  const model = document.getElementById('aiModel')?.value?.trim() || '';

  if (!apiKey) {
    showMessage('❌ 请先输入API Key', 'error');
    return;
  }

  const btn = document.getElementById('btnTestAI');
  const originalText = btn.textContent;
  btn.disabled = true;
  btn.textContent = '⏳ 测试中...';

  try {
    const response = await chrome.runtime.sendMessage({
      action: 'testAIConnection',
      config: {
        provider,
        apiKey,
        apiUrl,
        model
      }
    });

    if (response.success) {
      showMessage('✅ AI连接测试成功！', 'success');
    } else {
      showMessage('❌ 连接失败: ' + (response.error || '未知错误'), 'error');
    }
  } catch (error) {
    showMessage('❌ 测试失败: ' + error.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = originalText;
  }
}

// 默认Prompt模板
const DEFAULT_TEMPLATES = {
  tech: {
    name: '技术文章',
    prompt: `请写一篇技术文章，主题：{{topic}}

要求：
1. 标题吸引人，包含核心关键词
2. 内容结构清晰，包含引言、正文、总结
3. 使用Markdown格式
4. 代码示例使用代码块
5. 字数在1500-3000字之间

请直接输出文章标题和内容，格式如下：
标题：[文章标题]

[文章内容]`
  },
  news: {
    name: '行业资讯',
    prompt: `请写一篇行业资讯文章，主题：{{topic}}

要求：
1. 标题简洁有力
2. 包含核心信息点
3. 客观陈述，适当分析
4. 使用Markdown格式
5. 字数在800-1500字之间

请直接输出文章标题和内容，格式如下：
标题：[文章标题]

[文章内容]`
  },
  tutorial: {
    name: '教程指南',
    prompt: `请写一篇教程文章，主题：{{topic}}

要求：
1. 步骤清晰，易于跟随
2. 包含必要的截图说明位置
3. 提供完整代码示例
4. 使用Markdown格式
5. 字数在2000-4000字之间

请直接输出文章标题和内容，格式如下：
标题：[文章标题]

[文章内容]`
  },
  custom: {
    name: '自定义',
    prompt: '{{topic}}'
  }
};

// 加载模板内容
async function loadTemplateContent() {
  const templateSelect = document.getElementById('aiTemplate');
  const promptContent = document.getElementById('aiPromptContent');
  
  if (!templateSelect || !promptContent) return;
  
  const templateKey = templateSelect.value;
  
  try {
    const response = await chrome.runtime.sendMessage({ action: 'getPromptTemplates' });
    const templates = response.success ? response.templates : DEFAULT_TEMPLATES;
    const template = templates[templateKey] || DEFAULT_TEMPLATES[templateKey];
    
    if (template) {
      promptContent.value = template.prompt;
    }
  } catch (error) {
    // 使用默认模板
    const template = DEFAULT_TEMPLATES[templateKey];
    if (template) {
      promptContent.value = template.prompt;
    }
  }
}

// 保存模板
async function saveTemplate() {
  const templateKey = document.getElementById('aiTemplate')?.value;
  const promptContent = document.getElementById('aiPromptContent')?.value;
  
  if (!templateKey || !promptContent) return;
  
  try {
    await chrome.runtime.sendMessage({
      action: 'savePromptTemplate',
      key: templateKey,
      template: {
        name: DEFAULT_TEMPLATES[templateKey]?.name || '自定义',
        prompt: promptContent
      }
    });
    showMessage('✅ 模板已保存', 'success');
  } catch (error) {
    showMessage('❌ 保存失败: ' + error.message, 'error');
  }
}

// ============ 通知配置功能 ============

// 保存通知配置
async function saveNotificationConfig() {
  const enabled = document.getElementById('notificationEnabled')?.checked || false;
  const qqEmailEnabled = document.getElementById('qqEmailEnabled')?.checked || false;
  const qqEmailMethod = document.getElementById('qqEmailMethod')?.value || 'formspree';
  const qqEmailFormspreeId = document.getElementById('qqEmailFormspreeId')?.value?.trim() || '';
  const qqEmailFormsubmitEmail = document.getElementById('qqEmailFormsubmitEmail')?.value?.trim() || '';
  const qqEmailApiEndpoint = document.getElementById('qqEmailApiEndpoint')?.value?.trim() || '';
  const qqSmtpServer = document.getElementById('qqSmtpServer')?.value?.trim() || 'smtp.qq.com';
  const qqSmtpPort = parseInt(document.getElementById('qqSmtpPort')?.value) || 587;
  const qqEmailUsername = document.getElementById('qqEmailUsername')?.value?.trim() || '';
  const qqEmailPassword = document.getElementById('qqEmailPassword')?.value?.trim() || '';
  const qqEmailTo = document.getElementById('qqEmailTo')?.value?.trim() || '';
  const wecomEnabled = document.getElementById('wecomEnabled')?.checked || false;
  const wecomWebhookUrl = document.getElementById('wecomWebhookUrl')?.value?.trim() || '';

  const config = {
    enabled,
    qqEmail: {
      enabled: qqEmailEnabled,
      method: qqEmailMethod,
      formspreeFormId: qqEmailFormspreeId,
      formsubmitEmail: qqEmailFormsubmitEmail,
      apiEndpoint: qqEmailApiEndpoint,
      smtpServer: qqSmtpServer,
      smtpPort: qqSmtpPort,
      username: qqEmailUsername,
      password: qqEmailPassword,
      toEmail: qqEmailTo
    },
    wecom: {
      enabled: wecomEnabled,
      webhookUrl: wecomWebhookUrl
    }
  };

  try {
    const response = await chrome.runtime.sendMessage({
      action: 'saveNotificationConfig',
      config
    });

    if (response.success) {
      showMessage('✅ 通知配置已保存', 'success');
    } else {
      showMessage('❌ 保存失败: ' + (response.error || '未知错误'), 'error');
    }
  } catch (error) {
    showMessage('❌ 保存失败: ' + error.message, 'error');
  }
}

// 加载通知配置
async function loadNotificationConfig() {
  try {
    const response = await chrome.runtime.sendMessage({ action: 'getNotificationConfig' });
    if (response.success && response.config) {
      const config = response.config;

      const notificationEnabled = document.getElementById('notificationEnabled');
      const qqEmailEnabled = document.getElementById('qqEmailEnabled');
      const qqEmailMethod = document.getElementById('qqEmailMethod');
      const qqEmailFormspreeId = document.getElementById('qqEmailFormspreeId');
      const qqEmailFormsubmitEmail = document.getElementById('qqEmailFormsubmitEmail');
      const qqEmailApiEndpoint = document.getElementById('qqEmailApiEndpoint');
      const qqSmtpServer = document.getElementById('qqSmtpServer');
      const qqSmtpPort = document.getElementById('qqSmtpPort');
      const qqEmailUsername = document.getElementById('qqEmailUsername');
      const qqEmailPassword = document.getElementById('qqEmailPassword');
      const qqEmailTo = document.getElementById('qqEmailTo');
      const wecomEnabled = document.getElementById('wecomEnabled');
      const wecomWebhookUrl = document.getElementById('wecomWebhookUrl');

      if (notificationEnabled) notificationEnabled.checked = config.enabled || false;
      if (qqEmailEnabled) qqEmailEnabled.checked = config.qqEmail?.enabled || false;
      if (qqEmailMethod) qqEmailMethod.value = config.qqEmail?.method || 'formspree';
      if (qqEmailFormspreeId) qqEmailFormspreeId.value = config.qqEmail?.formspreeFormId || '';
      if (qqEmailFormsubmitEmail) qqEmailFormsubmitEmail.value = config.qqEmail?.formsubmitEmail || '';
      if (qqEmailApiEndpoint) qqEmailApiEndpoint.value = config.qqEmail?.apiEndpoint || '';
      if (qqSmtpServer) qqSmtpServer.value = config.qqEmail?.smtpServer || 'smtp.qq.com';
      if (qqSmtpPort) qqSmtpPort.value = config.qqEmail?.smtpPort || 587;
      if (qqEmailUsername) qqEmailUsername.value = config.qqEmail?.username || '';
      if (qqEmailPassword) qqEmailPassword.value = config.qqEmail?.password || '';
      if (qqEmailTo) qqEmailTo.value = config.qqEmail?.toEmail || '';
      if (wecomEnabled) wecomEnabled.checked = config.wecom?.enabled || false;
      if (wecomWebhookUrl) wecomWebhookUrl.value = config.wecom?.webhookUrl || '';

      // 更新UI显示对应的发送方式配置
      updateEmailMethodUI(config.qqEmail?.method || 'formspree');
    }
  } catch (error) {
    console.error('加载通知配置失败:', error);
  }
}

// 更新邮件发送方式UI
function updateEmailMethodUI(method) {
  const formspreeConfig = document.getElementById('formspreeConfig');
  const formsubmitConfig = document.getElementById('formsubmitConfig');
  const qqmailConfig = document.getElementById('qqmailConfig');
  const customApiConfig = document.getElementById('customApiConfig');

  if (formspreeConfig) formspreeConfig.style.display = method === 'formspree' ? 'block' : 'none';
  if (formsubmitConfig) formsubmitConfig.style.display = method === 'formsubmit' ? 'block' : 'none';
  if (qqmailConfig) qqmailConfig.style.display = method === 'qqmail' ? 'block' : 'none';
  if (customApiConfig) customApiConfig.style.display = method === 'customapi' ? 'block' : 'none';
}

// 测试通知
async function testNotification() {
  const enabled = document.getElementById('notificationEnabled')?.checked || false;
  const qqEmailEnabled = document.getElementById('qqEmailEnabled')?.checked || false;
  const wecomEnabled = document.getElementById('wecomEnabled')?.checked || false;

  if (!enabled) {
    showMessage('❌ 请先启用通知总开关', 'error');
    return;
  }

  if (!qqEmailEnabled && !wecomEnabled) {
    showMessage('❌ 请至少启用一种通知方式', 'error');
    return;
  }

  showMessage('🧪 正在发送测试通知...', 'info');

  try {
    const response = await chrome.runtime.sendMessage({
      action: 'testNotification',
      config: {
        enabled,
        qqEmail: {
          enabled: qqEmailEnabled,
          method: document.getElementById('qqEmailMethod')?.value || 'formspree',
          formspreeFormId: document.getElementById('qqEmailFormspreeId')?.value?.trim() || '',
          formsubmitEmail: document.getElementById('qqEmailFormsubmitEmail')?.value?.trim() || '',
          apiEndpoint: document.getElementById('qqEmailApiEndpoint')?.value?.trim() || '',
          smtpServer: document.getElementById('qqSmtpServer')?.value?.trim() || 'smtp.qq.com',
          smtpPort: parseInt(document.getElementById('qqSmtpPort')?.value) || 587,
          username: document.getElementById('qqEmailUsername')?.value?.trim() || '',
          password: document.getElementById('qqEmailPassword')?.value?.trim() || '',
          toEmail: document.getElementById('qqEmailTo')?.value?.trim() || ''
        },
        wecom: {
          enabled: wecomEnabled,
          webhookUrl: document.getElementById('wecomWebhookUrl')?.value?.trim() || ''
        }
      }
    });

    if (response.success) {
      const msg = response.message ? `✅ ${response.message}` : '✅ 测试通知发送成功';
      showMessage(msg, 'success');
    } else {
      showMessage('❌ 测试失败: ' + (response.error || '未知错误'), 'error');
    }
  } catch (error) {
    showMessage('❌ 测试失败: ' + error.message, 'error');
  }
}
