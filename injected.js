// 注入到页面的脚本 - 提供全局API供网页调用

(function() {
  'use strict';
  
  // 生成唯一请求ID
  function generateRequestId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }
  
  // 发送请求到扩展
  function sendToExtension(payload) {
    return new Promise((resolve, reject) => {
      const requestId = generateRequestId();
      
      // 监听响应
      const handler = (event) => {
        if (event.source !== window) return;
        if (event.data.type === 'ARTICLE_SYNC_RESPONSE' && event.data.requestId === requestId) {
          window.removeEventListener('message', handler);
          if (event.data.payload.success) {
            resolve(event.data.payload);
          } else {
            reject(new Error(event.data.payload.error));
          }
        }
      };
      
      window.addEventListener('message', handler);
      
      // 发送请求
      window.postMessage({
        type: 'ARTICLE_SYNC_REQUEST',
        requestId: requestId,
        payload: payload
      }, '*');
      
      // 超时处理
      setTimeout(() => {
        window.removeEventListener('message', handler);
        reject(new Error('请求超时'));
      }, 10000);
    });
  }
  
  // 创建全局API
  window.ArticleSyncExtension = {
    // 获取当前平台的Cookie
    getCookies: async function() {
      return await sendToExtension({ action: 'getCookies' });
    },
    
    // 发送Cookie到服务器
    sendToServer: async function(platform, cookies) {
      return await sendToExtension({ 
        action: 'sendToServer',
        platform: platform,
        cookies: cookies
      });
    },
    
    // 验证Cookie
    validateCookie: async function(platform, cookies) {
      return await sendToExtension({ 
        action: 'validateCookie',
        platform: platform,
        cookies: cookies
      });
    },
    
    // 获取当前平台信息
    getCurrentPlatform: async function() {
      return await sendToExtension({ action: 'getCurrentPlatform' });
    },
    
    // 一键同步（获取Cookie并发送到服务器）
    sync: async function() {
      const cookieInfo = await this.getCookies();
      if (!cookieInfo.success) {
        throw new Error(cookieInfo.error);
      }
      
      const result = await this.sendToServer(cookieInfo.platform, cookieInfo.cookies);
      return {
        platform: cookieInfo.platform,
        platformName: cookieInfo.platformName,
        ...result
      };
    }
  };
  
  // 触发自定义事件通知页面脚本已加载
  window.dispatchEvent(new CustomEvent('ArticleSyncExtensionReady'));
  
  console.log('文章同步助手页面API已加载');
})();
