// 弹出窗口脚本

document.addEventListener('DOMContentLoaded', async () => {
  const platformNameEl = document.getElementById('platformName');
  const platformUrlEl = document.getElementById('platformUrl');
  const platformStatusEl = document.getElementById('platformStatus');
  const btnGetCookie = document.getElementById('btnGetCookie');
  const btnSync = document.getElementById('btnSync');
  const messageEl = document.getElementById('message');
  const cookiePreviewEl = document.getElementById('cookiePreview');
  const cookieTextEl = document.getElementById('cookieText');

  let currentPlatform = null;
  let currentPlatformName = null;
  let currentCookies = null;

  // 显示消息
  function showMessage(text, type = 'info') {
    messageEl.textContent = text;
    messageEl.className = `message ${type} show`;
    setTimeout(() => {
      messageEl.classList.remove('show');
    }, 5000);
  }

  // 复制到剪贴板
  async function copyToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (err) {
      console.error('复制失败:', err);
      return false;
    }
  }

  // 检测当前平台
  async function detectPlatform() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      if (!tab) {
        platformNameEl.textContent = '未检测到页面';
        platformUrlEl.textContent = '请在浏览器中打开一个页面';
        platformStatusEl.textContent = '不可用';
        platformStatusEl.className = 'status unsupported';
        return;
      }

      platformUrlEl.textContent = tab.url.length > 40 ? tab.url.substring(0, 40) + '...' : tab.url;

      // 向background script发送消息检测平台
      const response = await chrome.runtime.sendMessage({
        action: 'getCurrentPlatform',
        url: tab.url
      });

      if (response.success) {
        currentPlatform = response.platform;
        currentPlatformName = response.platformName;
        platformNameEl.textContent = response.platformName;
        platformStatusEl.textContent = '支持自动获取';
        platformStatusEl.className = 'status supported';
        btnGetCookie.disabled = false;
        btnSync.disabled = false;
      } else {
        platformNameEl.textContent = '不支持的平台';
        platformStatusEl.textContent = '不支持';
        platformStatusEl.className = 'status unsupported';
        btnGetCookie.disabled = true;
        btnSync.disabled = true;
        showMessage('当前页面不在支持的平台列表中', 'error');
      }
    } catch (error) {
      console.error('检测平台失败:', error);
      platformNameEl.textContent = '检测失败';
      platformStatusEl.textContent = '错误';
      platformStatusEl.className = 'status unsupported';
      showMessage('检测平台失败: ' + error.message, 'error');
    }
  }

  // 获取Cookie
  async function getCookies() {
    try {
      btnGetCookie.disabled = true;
      btnGetCookie.textContent = '获取中...';

      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const response = await chrome.runtime.sendMessage({
        action: 'getCookies',
        url: tab.url
      });

      if (response.success) {
        // 更新当前平台信息
        currentPlatform = response.platform;
        currentPlatformName = response.platformName;
        currentCookies = response.cookies;

        cookieTextEl.value = response.cookies;
        cookiePreviewEl.classList.add('show');

        // 自动复制到剪贴板
        const copied = await copyToClipboard(response.cookies);
        if (copied) {
          showMessage(`✅ 成功获取 ${response.platformName} 的 Cookie，已复制到剪贴板！`, 'success');
        } else {
          showMessage(`✅ 成功获取 ${response.platformName} 的 Cookie！`, 'success');
        }
      } else {
        showMessage('❌ ' + response.error, 'error');
      }
    } catch (error) {
      console.error('获取Cookie失败:', error);
      showMessage('❌ 获取Cookie失败: ' + error.message, 'error');
    } finally {
      btnGetCookie.disabled = false;
      btnGetCookie.textContent = '获取 Cookie';
    }
  }

  // 一键同步
  async function syncToServer() {
    try {
      if (!currentCookies) {
        showMessage('请先获取 Cookie', 'info');
        return;
      }

      if (!currentPlatform) {
        showMessage('平台信息缺失，请重新获取 Cookie', 'error');
        return;
      }

      btnSync.disabled = true;
      btnSync.textContent = '同步中...';

      console.log('同步到服务器:', {
        platform: currentPlatform,
        cookies: currentCookies
      });

      const response = await chrome.runtime.sendMessage({
        action: 'sendToServer',
        platform: currentPlatform,
        cookies: currentCookies
      });

      if (response.success) {
        showMessage('✅ Cookie 已成功同步到文章同步工具！', 'success');
      } else {
        showMessage('❌ 同步失败: ' + response.error, 'error');
      }
    } catch (error) {
      console.error('同步失败:', error);
      showMessage('❌ 同步失败: ' + error.message, 'error');
    } finally {
      btnSync.disabled = false;
      btnSync.textContent = '一键同步';
    }
  }

  // 绑定事件
  btnGetCookie.addEventListener('click', getCookies);
  btnSync.addEventListener('click', syncToServer);

  // 初始化
  await detectPlatform();
});
