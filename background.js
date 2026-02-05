// Background Script - 主入口
// 负责消息路由和模块协调

// 引入微信公众号草稿保存模块
let weixinDraftSaver = null;

// 初始化
chrome.runtime.onStartup.addListener(() => {
  console.log('[Background] 扩展已启动');
  SchedulerService.init();
});

chrome.runtime.onInstalled.addListener(() => {
  console.log('[Background] 扩展已安装/更新');
  SchedulerService.init();
});

// 消息路由
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  const handleAsync = async () => {
    try {
      switch (request.action) {
        // ============ 平台认证相关 ============
        case 'getCurrentPlatform':
          return await handleGetCurrentPlatform(request.url);

        case 'getCookies':
          return await handleGetCookies(request.url);

        case 'checkAllPlatformsAuth':
          return await handleCheckAllPlatformsAuth(request.forceRefresh);

        case 'checkPlatformAuth':
          return await handleCheckPlatformAuth(request.platformId);

        // ============ 文章发布相关 ============
        case 'publishArticle':
          return await handlePublishArticle(request);

        case 'saveDraft':
          return await handleSaveDraft(request);

        // ============ 文章提取相关 ============
        case 'extractCurrentArticle':
          return await handleExtractCurrentArticle(sender.tab?.id);

        case 'extractArticleFromUrl':
          return await handleExtractArticleFromUrl(request.url);

        // ============ 定时任务相关 ============
        case 'createScheduledTask':
          return await SchedulerService.createTask(request.taskData);

        case 'getScheduledTasks':
          return { success: true, tasks: await SchedulerService.getAllTasks() };

        case 'toggleTaskStatus':
          return await SchedulerService.toggleTaskStatus(request.taskId);

        case 'deleteScheduledTask':
          return await SchedulerService.deleteTask(request.taskId);

        // ============ AI 相关 ============
        case 'generateContentWithAI':
          return await AIService.generateContent(
            request.topic,
            request.template,
            request.customPrompt
          );

        case 'getAIConfig':
          return { success: true, config: await BackgroundStorage.getAIConfig() };

        case 'saveAIConfig':
          await BackgroundStorage.saveAIConfig(request.config);
          return { success: true };

        case 'getPromptTemplates':
          return { success: true, templates: await BackgroundStorage.getPromptTemplates() };

        case 'savePromptTemplate':
          await BackgroundStorage.savePromptTemplate(request.key, request.template);
          return { success: true };

        case 'testAIConnection':
          return await AIService.testConnection(request.config);

        // ============ 通知相关 ============
        case 'getNotificationConfig':
          return { success: true, config: await BackgroundStorage.getNotificationConfig() };

        case 'saveNotificationConfig':
          await BackgroundStorage.saveNotificationConfig(request.config);
          return { success: true };

        case 'testNotification':
          return await handleTestNotification(request.config);

        case 'sendSyncNotification':
          return await NotificationService.sendSyncNotification(
            request.articleTitle,
            request.results
          );

        // ============ 存储相关 ============
        case 'getRecentArticles':
          return { success: true, articles: await BackgroundStorage.getRecentArticles() };

        case 'saveRecentArticle':
          await BackgroundStorage.saveRecentArticle(request.article);
          return { success: true };

        case 'getPlatformStates':
          return { success: true, states: await BackgroundStorage.getPlatformStates() };

        case 'savePlatformStates':
          await BackgroundStorage.savePlatformStates(request.states);
          return { success: true };

        default:
          return { success: false, error: '未知操作: ' + request.action };
      }
    } catch (error) {
      console.error('[Background] 处理消息失败:', error);
      return { success: false, error: error.message };
    }
  };

  handleAsync().then(sendResponse);
  return true; // 保持消息通道开放
});

// ============ 处理器函数 ============

// 获取当前平台
async function handleGetCurrentPlatform(url) {
  const platformId = Utils.detectPlatform(url);
  if (!platformId) {
    return { success: false, error: '不支持的平台' };
  }

  const platform = CONFIG.PLATFORMS[platformId];
  return {
    success: true,
    platform: platformId,
    platformName: platform.name
  };
}

// 获取 Cookie
async function handleGetCookies(url) {
  try {
    const platformId = Utils.detectPlatform(url);
    if (!platformId) {
      return { success: false, error: '不支持的平台' };
    }

    const platform = CONFIG.PLATFORMS[platformId];
    const allCookies = [];

    for (const domain of platform.domains) {
      const cookies = await chrome.cookies.getAll({ url: `https://${domain}` });
      allCookies.push(...cookies);
    }

    if (allCookies.length === 0) {
      return { success: false, error: '未找到 Cookie，请确保已登录' };
    }

    const cookieStr = Utils.formatCookies(allCookies);

    return {
      success: true,
      platform: platformId,
      platformName: platform.name,
      cookies: cookieStr,
      cookieCount: allCookies.length
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// 检查所有平台登录状态
async function handleCheckAllPlatformsAuth(forceRefresh = false) {
  try {
    const platformIds = Object.keys(CONFIG.PLATFORMS);
    const promises = platformIds.map(id => handleCheckPlatformAuth(id));
    const results = await Promise.all(promises);

    // 保存到存储
    const states = {};
    results.forEach(result => {
      if (result.platformId) {
        states[result.platformId] = {
          isAuthenticated: result.isAuthenticated,
          cookies: result.cookies,
          username: result.username
        };
      }
    });
    await BackgroundStorage.savePlatformStates(states);

    return { success: true, results };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// 检查单个平台登录状态
async function handleCheckPlatformAuth(platformId) {
  const platform = CONFIG.PLATFORMS[platformId];
  if (!platform) {
    return { platformId, isAuthenticated: false, error: '平台不存在' };
  }

  try {
    const allCookies = [];
    for (const domain of platform.domains) {
      const cookies = await chrome.cookies.getAll({ url: `https://${domain}` });
      allCookies.push(...cookies);
    }

    if (allCookies.length === 0) {
      return { platformId, isAuthenticated: false, error: '未找到 cookie' };
    }

    const cookieStr = Utils.formatCookies(allCookies);

    // 调用平台特定的验证函数
    const authResult = await PlatformAuth.checkPlatformAuth(platformId, cookieStr);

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

// 发布文章
async function handlePublishArticle(request) {
  const { platform, article, cookies } = request;

  if (!platform || !article || !cookies) {
    return { success: false, error: '缺少必要参数' };
  }

  return await PlatformPublisher.publishToPlatform(platform, article, cookies, false);
}

// 保存草稿
async function handleSaveDraft(request) {
  const { platform, article, cookies } = request;

  if (!platform || !article || !cookies) {
    return { success: false, error: '缺少必要参数' };
  }

  return await PlatformPublisher.publishToPlatform(platform, article, cookies, true);
}

// 提取当前页面文章
async function handleExtractCurrentArticle(tabId) {
  if (!tabId) {
    return { success: false, error: '无法获取当前页面' };
  }

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        // 向 content script 发送提取请求
        return new Promise((resolve) => {
          chrome.runtime.sendMessage(
            { action: 'extractArticle' },
            (response) => resolve(response)
          );
        });
      }
    });

    if (results && results[0] && results[0].result) {
      return results[0].result;
    }

    return { success: false, error: '提取失败' };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// 从 URL 提取文章
async function handleExtractArticleFromUrl(url) {
  try {
    // 创建新标签页
    const tab = await chrome.tabs.create({ url, active: false });

    // 等待页面加载
    await new Promise(resolve => setTimeout(resolve, 5000));

    // 提取文章
    const result = await handleExtractCurrentArticle(tab.id);

    // 关闭标签页
    await chrome.tabs.remove(tab.id);

    return result;
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// 测试通知
async function handleTestNotification(config) {
  const results = [];

  if (config.qqEmail?.enabled) {
    results.push(await NotificationService.sendQQEmailNotification(
      config,
      '文章同步助手 - 测试通知',
      '这是一条测试通知，如果您的收到此邮件，说明通知配置正确！'
    ));
  }

  if (config.wecom?.enabled) {
    results.push(await NotificationService.sendWecomNotification(
      config,
      '文章同步助手 - 测试通知\n这是一条测试通知，如果您收到此消息，说明企业微信配置正确！'
    ));
  }

  const successCount = results.filter(r => r.success).length;
  return {
    success: successCount > 0,
    message: `${successCount}/${results.length} 个通知渠道测试成功`,
    results
  };
}

console.log('[Background] 后台脚本已加载');
