// Background Script - 存储管理模块
// 负责所有与 Chrome Storage 相关的操作

const BackgroundStorage = {
  // 获取AI配置
  async getAIConfig() {
    const result = await chrome.storage.local.get(CONFIG.STORAGE_KEYS.AI_CONFIG);
    return { ...CONFIG.DEFAULT_AI_CONFIG, ...result[CONFIG.STORAGE_KEYS.AI_CONFIG] };
  },

  // 保存AI配置
  async saveAIConfig(config) {
    await chrome.storage.local.set({ [CONFIG.STORAGE_KEYS.AI_CONFIG]: config });
  },

  // 获取Prompt模板
  async getPromptTemplates() {
    const result = await chrome.storage.local.get(CONFIG.STORAGE_KEYS.PROMPT_TEMPLATES);
    return { ...CONFIG.DEFAULT_PROMPT_TEMPLATES, ...result[CONFIG.STORAGE_KEYS.PROMPT_TEMPLATES] };
  },

  // 保存Prompt模板
  async savePromptTemplate(key, template) {
    const templates = await this.getPromptTemplates();
    templates[key] = template;
    await chrome.storage.local.set({ [CONFIG.STORAGE_KEYS.PROMPT_TEMPLATES]: templates });
  },

  // 获取通知配置
  async getNotificationConfig() {
    const result = await chrome.storage.local.get(CONFIG.STORAGE_KEYS.NOTIFICATION_CONFIG);
    return { ...CONFIG.DEFAULT_NOTIFICATION_CONFIG, ...result[CONFIG.STORAGE_KEYS.NOTIFICATION_CONFIG] };
  },

  // 保存通知配置
  async saveNotificationConfig(config) {
    await chrome.storage.local.set({ [CONFIG.STORAGE_KEYS.NOTIFICATION_CONFIG]: config });
  },

  // 获取平台状态
  async getPlatformStates() {
    const result = await chrome.storage.local.get(CONFIG.STORAGE_KEYS.PLATFORM_STATES);
    return result[CONFIG.STORAGE_KEYS.PLATFORM_STATES] || {};
  },

  // 保存平台状态
  async savePlatformStates(states) {
    await chrome.storage.local.set({ [CONFIG.STORAGE_KEYS.PLATFORM_STATES]: states });
  },

  // 获取定时任务
  async getScheduledTasks() {
    const result = await chrome.storage.local.get(CONFIG.STORAGE_KEYS.SCHEDULED_TASKS);
    return result[CONFIG.STORAGE_KEYS.SCHEDULED_TASKS] || [];
  },

  // 保存定时任务
  async saveScheduledTasks(tasks) {
    await chrome.storage.local.set({ [CONFIG.STORAGE_KEYS.SCHEDULED_TASKS]: tasks });
  },

  // 获取最近文章
  async getRecentArticles() {
    const result = await chrome.storage.local.get(CONFIG.STORAGE_KEYS.RECENT_ARTICLES);
    return result[CONFIG.STORAGE_KEYS.RECENT_ARTICLES] || [];
  },

  // 保存最近文章
  async saveRecentArticle(article) {
    const articles = await this.getRecentArticles();
    const newArticle = {
      ...article,
      savedAt: Date.now()
    };
    // 去重并限制数量
    const filtered = articles.filter(a => a.title !== article.title);
    filtered.unshift(newArticle);
    if (filtered.length > 10) filtered.pop();
    await chrome.storage.local.set({ [CONFIG.STORAGE_KEYS.RECENT_ARTICLES]: filtered });
  }
};

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
  module.exports = BackgroundStorage;
}
