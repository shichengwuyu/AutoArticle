// 文章同步助手 - 统一配置文件
// 集中管理所有配置，避免重复定义

const CONFIG = {
  // 平台配置
  PLATFORMS: {
    zhihu: {
      id: 'zhihu',
      name: '知乎',
      domains: ['zhihu.com', 'zhuanlan.zhihu.com'],
      apiBase: 'https://zhuanlan.zhihu.com/api',
      authType: 'cookie',
      icon: 'https://static.zhihu.com/static/favicon.ico'
    },
    juejin: {
      id: 'juejin',
      name: '掘金',
      domains: ['juejin.cn'],
      apiBase: 'https://api.juejin.cn',
      authType: 'cookie',
      icon: 'https://lf3-cdn-tos.bytescm.com/obj/static/xitu_juejin_web//static/favicons/favicon-32x32.png',
      capabilities: ['draft', 'markdown', 'categories', 'tags'],
      imageUpload: 'imagex',
      homepage: 'https://juejin.cn'
    },
    csdn: {
      id: 'csdn',
      name: 'CSDN',
      domains: ['csdn.net'],
      apiBase: 'https://blog-console-api.csdn.net',
      authType: 'cookie',
      icon: 'https://g.csdnimg.cn/static/logo/favicon32.ico'
    },
    wechat: {
      id: 'wechat',
      name: '微信公众号',
      domains: ['mp.weixin.qq.com'],
      apiBase: 'https://mp.weixin.qq.com',
      authType: 'cookie',
      icon: 'https://res.wx.qq.com/a/wx_fed/assets/res/NTI4MWU5.ico'
    },
    bilibili: {
      id: 'bilibili',
      name: 'B站专栏',
      domains: ['bilibili.com', 'member.bilibili.com'],
      apiBase: 'https://member.bilibili.com',
      authType: 'cookie',
      icon: 'https://www.bilibili.com/favicon.ico'
    },
    xiaohongshu: {
      id: 'xiaohongshu',
      name: '小红书',
      domains: ['xiaohongshu.com', 'creator.xiaohongshu.com'],
      apiBase: 'https://creator.xiaohongshu.com',
      authType: 'cookie',
      icon: 'icons/xiaohongshu.svg'
    },
    yuque: {
      id: 'yuque',
      name: '语雀',
      domains: ['yuque.com'],
      apiBase: 'https://www.yuque.com',
      authType: 'cookie',
      icon: 'https://www.yuque.com/favicon.ico'
    },
    linuxdo: {
      id: 'linuxdo',
      name: 'Linux.do',
      domains: ['linux.do'],
      apiBase: 'https://linux.do',
      authType: 'cookie',
      icon: 'icons/linuxdo.svg'
    }
  },

  // 存储键名
  STORAGE_KEYS: {
    SCHEDULED_TASKS: 'scheduledTasks',
    TASK_LOGS: 'taskLogs',
    RECENT_ARTICLES: 'recentArticles',
    AI_CONFIG: 'aiConfig',
    PROMPT_TEMPLATES: 'promptTemplates',
    NOTIFICATION_CONFIG: 'notificationConfig',
    PLATFORM_STATES: 'platformStates'
  },

  // 默认AI配置
  DEFAULT_AI_CONFIG: {
    provider: 'openai',
    apiKey: '',
    apiUrl: '',
    model: '',
    temperature: 0.7,
    maxTokens: 2000
  },

  // 默认Prompt模板
  DEFAULT_PROMPT_TEMPLATES: {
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
  },

  // 默认通知配置
  DEFAULT_NOTIFICATION_CONFIG: {
    enabled: false,
    qqEmail: {
      enabled: false,
      method: 'formsubmit',
      formspreeFormId: '',
      formsubmitEmail: '',
      apiEndpoint: '',
      smtpServer: 'smtp.qq.com',
      smtpPort: 587,
      username: '',
      password: '',
      toEmail: ''
    },
    wecom: {
      enabled: false,
      webhookUrl: ''
    }
  },

  // 图片处理配置
  IMAGE_CONFIG: {
    maxConcurrency: 3,
    timeout: 10000,
    quality: 0.92,
    maxSize: 5 * 1024 * 1024 // 5MB
  },

  // 懒加载图片属性列表
  LAZY_IMAGE_ATTRIBUTES: [
    'data-src', 'data-original', 'data-actualsrc', '_src',
    'data-srcset', 'lazy-src', 'data-url', 'data-lazy-src',
    'data-ks-lazyload', 'data-original-src', 'data-hd-src',
    'data-bg-src', 'data-cover', 'data-thumbnail', 'data-img',
    'data-image', 'data-async-src', 'data-inline-src', 'data-cdn-src'
  ],

  // 文章提取配置
  EXTRACTION_CONFIG: {
    titleSelectors: [
      'h1',
      'article h1',
      '.article-title',
      '.post-title',
      '[itemprop="headline"]'
    ],
    contentSelectors: [
      'article',
      '.article-content',
      '.post-content',
      '.entry-content',
      '[itemprop="articleBody"]',
      'main'
    ]
  }
};

// 导出配置
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CONFIG;
}
