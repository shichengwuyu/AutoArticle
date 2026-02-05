// 后台脚本 - 处理所有平台操作和定时任务

// 平台配置
const PLATFORMS = {
  zhihu: {
    name: '知乎',
    domains: ['zhihu.com', 'zhuanlan.zhihu.com'],
    apiBase: 'https://zhuanlan.zhihu.com/api'
  },
  juejin: {
    name: '掘金',
    domains: ['juejin.cn'],
    apiBase: 'https://api.juejin.cn',
    capabilities: ['draft', 'markdown', 'categories', 'tags'],
    imageUpload: 'imagex',
    homepage: 'https://juejin.cn'
  },
  csdn: {
    name: 'CSDN',
    domains: ['csdn.net'],
    apiBase: 'https://blog-console-api.csdn.net'
  },
  wechat: {
    name: '微信公众号',
    domains: ['mp.weixin.qq.com'],
    apiBase: 'https://mp.weixin.qq.com'
  },
  bilibili: {
    name: 'B站专栏',
    domains: ['bilibili.com', 'member.bilibili.com'],
    apiBase: 'https://member.bilibili.com'
  },
  xiaohongshu: {
    name: '小红书',
    domains: ['xiaohongshu.com', 'creator.xiaohongshu.com'],
    apiBase: 'https://creator.xiaohongshu.com'
  },
  yuque: {
    name: '语雀',
    domains: ['yuque.com'],
    apiBase: 'https://www.yuque.com'
  },
  linuxdo: {
    name: 'Linux.do',
    domains: ['linux.do'],
    apiBase: 'https://linux.do'
  }
};

// ============ 定时任务管理 ============

// 存储键名
const STORAGE_KEYS = {
  SCHEDULED_TASKS: 'scheduledTasks',
  TASK_LOGS: 'taskLogs',
  RECENT_ARTICLES: 'recentArticles',
  AI_CONFIG: 'aiConfig',
  PROMPT_TEMPLATES: 'promptTemplates',
  NOTIFICATION_CONFIG: 'notificationConfig'
};

// ============ AI内容生成模块 ============

// 默认AI配置
const DEFAULT_AI_CONFIG = {
  provider: 'openai', // openai, azure, claude, custom
  apiKey: '',
  apiUrl: '',
  model: '',
  temperature: 0.7,
  maxTokens: 2000
};

// 默认Prompt模板
const DEFAULT_PROMPT_TEMPLATES = {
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

// 获取AI配置
async function getAIConfig() {
  const result = await chrome.storage.local.get(STORAGE_KEYS.AI_CONFIG);
  return { ...DEFAULT_AI_CONFIG, ...result[STORAGE_KEYS.AI_CONFIG] };
}

// 保存AI配置
async function saveAIConfig(config) {
  await chrome.storage.local.set({ [STORAGE_KEYS.AI_CONFIG]: config });
}

// 获取Prompt模板
async function getPromptTemplates() {
  const result = await chrome.storage.local.get(STORAGE_KEYS.PROMPT_TEMPLATES);
  return { ...DEFAULT_PROMPT_TEMPLATES, ...result[STORAGE_KEYS.PROMPT_TEMPLATES] };
}

// 保存Prompt模板
async function savePromptTemplate(key, template) {
  const templates = await getPromptTemplates();
  templates[key] = template;
  await chrome.storage.local.set({ [STORAGE_KEYS.PROMPT_TEMPLATES]: templates });
}

// ============ 通知配置模块 ============

// 默认通知配置
const DEFAULT_NOTIFICATION_CONFIG = {
  enabled: false,
  qqEmail: {
    enabled: false,
    method: 'formsubmit', // formspree, formsubmit, qqmail, customapi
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
};

// 获取通知配置
async function getNotificationConfig() {
  const result = await chrome.storage.local.get(STORAGE_KEYS.NOTIFICATION_CONFIG);
  return { ...DEFAULT_NOTIFICATION_CONFIG, ...result[STORAGE_KEYS.NOTIFICATION_CONFIG] };
}

// 保存通知配置
async function saveNotificationConfig(config) {
  await chrome.storage.local.set({ [STORAGE_KEYS.NOTIFICATION_CONFIG]: config });
}

// 发送QQ邮件通知
async function sendQQEmailNotification(config, subject, content) {
  if (!config.qqEmail.enabled) {
    console.log('QQ邮箱通知未启用');
    return { success: false, error: 'QQ邮箱未启用' };
  }

  const method = config.qqEmail.method || 'formspree';

  try {
    const emailData = {
      from: config.qqEmail.username,
      to: config.qqEmail.toEmail || config.qqEmail.username,
      subject: subject,
      text: content,
      html: content.replace(/\n/g, '<br>')
    };

    console.log('发送QQ邮件通知:', { method, ...emailData });

    // 根据配置的方法选择发送方式
    switch (method) {
      case 'formspree':
        if (!config.qqEmail.formspreeFormId) {
          return { success: false, error: '请配置 Formspree Form ID' };
        }
        return await sendViaFormspree(config.qqEmail.formspreeFormId, emailData);

      case 'formsubmit':
        const submitEmail = config.qqEmail.formsubmitEmail || config.qqEmail.toEmail || config.qqEmail.username;
        if (!submitEmail) {
          return { success: false, error: '请配置接收邮箱地址' };
        }
        return await sendViaFormSubmit(submitEmail, emailData);

      case 'customapi':
        if (!config.qqEmail.apiEndpoint) {
          return { success: false, error: '请配置自定义API地址' };
        }
        if (!config.qqEmail.username || !config.qqEmail.password) {
          return { success: false, error: '请配置QQ邮箱账号和授权码' };
        }
        return await sendViaCustomAPI(config.qqEmail.apiEndpoint, config.qqEmail, emailData);

      case 'qqmail':
        if (!config.qqEmail.username) {
          return { success: false, error: '请配置QQ邮箱账号' };
        }
        return await sendViaQQMailWeb(config.qqEmail, emailData);

      default:
        return { success: false, error: '未知的发送方式' };
    }

  } catch (error) {
    console.error('发送QQ邮件通知失败:', error);
    return { success: false, error: error.message };
  }
}

// 通过 Formspree 发送邮件 (免费方案，推荐)
async function sendViaFormspree(formId, emailData) {
  try {
    console.log('正在使用 Formspree 发送邮件, Form ID:', formId);

    // Formspree 需要使用表单格式提交
    const formData = new URLSearchParams();
    formData.append('_replyto', emailData.from || 'noreply@example.com');
    formData.append('subject', emailData.subject);
    formData.append('message', emailData.text);

    const url = `https://formspree.io/f/${formId}`;
    console.log('Formspree URL:', url);
    console.log('Form data:', formData.toString());

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json'
      },
      body: formData.toString()
    });

    console.log('Formspree 响应状态:', response.status);

    if (response.ok) {
      const result = await response.json();
      console.log('Formspree 邮件发送成功:', result);
      return { success: true };
    } else {
      const errorText = await response.text();
      console.error('Formspree 错误:', response.status, errorText);

      // 如果是 403 错误，可能是需要验证
      if (response.status === 403) {
        return {
          success: false,
          error: 'Formspree 需要验证。请访问 formspree.io 验证你的表单，或在表单设置中添加允许的域名。'
        };
      }

      return { success: false, error: `Formspree 错误 (${response.status}): ${errorText}` };
    }
  } catch (error) {
    console.error('Formspree 发送失败:', error);
    return { success: false, error: `Formspree: ${error.message}` };
  }
}

// 通过 FormSubmit 发送邮件 (最简单的方案，无需注册)
async function sendViaFormSubmit(email, emailData) {
  try {
    console.log('正在使用 FormSubmit 发送邮件到:', email);

    const formData = new URLSearchParams();
    formData.append('_replyto', emailData.from || 'noreply@articlesync.com');
    formData.append('_subject', emailData.subject);
    formData.append('message', emailData.text);

    const url = `https://formsubmit.co/${email}`;
    console.log('FormSubmit URL:', url);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json'
      },
      body: formData.toString()
    });

    console.log('FormSubmit 响应状态:', response.status);

    // FormSubmit 返回 302 重定向表示成功
    if (response.ok || response.status === 302) {
      console.log('FormSubmit 邮件发送成功');
      return {
        success: true,
        message: '邮件已发送，如果是第一次使用，请检查邮箱并点击验证链接'
      };
    } else {
      const errorText = await response.text();
      console.error('FormSubmit 错误:', response.status, errorText);
      return { success: false, error: `FormSubmit 错误 (${response.status}): ${errorText}` };
    }
  } catch (error) {
    console.error('FormSubmit 发送失败:', error);
    return { success: false, error: `FormSubmit: ${error.message}` };
  }
}

// 通过自定义 API 发送邮件
async function sendViaCustomAPI(apiEndpoint, config, emailData) {
  try {
    const response = await fetch(apiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        smtpServer: config.smtpServer,
        smtpPort: config.smtpPort,
        username: config.username,
        password: config.password,
        from: emailData.from,
        to: emailData.to,
        subject: emailData.subject,
        text: emailData.text,
        html: emailData.html
      })
    });

    const result = await response.json();
    if (result.success) {
      console.log('自定义API邮件发送成功');
      return { success: true };
    } else {
      return { success: false, error: result.error };
    }
  } catch (error) {
    return { success: false, error: `API: ${error.message}` };
  }
}

// 通过 QQ 邮箱网页版发送 (打开写信页面)
async function sendViaQQMailWeb(config, emailData) {
  try {
    // 构建 QQ 邮箱写信页面的 URL，自动填充收件人和主题
    const params = new URLSearchParams({
      to: emailData.to,
      subject: emailData.subject,
      body: emailData.text
    });

    const url = `https://mail.qq.com/cgi-bin/readtemplate?sid=&t=compose&${params.toString()}`;

    // 在新标签页打开 QQ 邮箱
    await chrome.tabs.create({
      url: url,
      active: false // 在后台打开
    });

    console.log('已打开 QQ 邮箱写信页面');
    return {
      success: true,
      message: '已打开QQ邮箱写信页面，请手动发送邮件'
    };
  } catch (error) {
    return { success: false, error: `打开QQ邮箱失败: ${error.message}` };
  }
}

// 发送企业微信机器人通知
async function sendWecomNotification(config, content) {
  if (!config.wecom.enabled || !config.wecom.webhookUrl) {
    console.log('企业微信机器人通知未配置或未启用');
    return { success: false, error: '企业微信机器人未配置' };
  }

  try {
    const message = {
      msgtype: 'text',
      text: {
        content: content
      }
    };

    const response = await fetch(config.wecom.webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8'
      },
      body: JSON.stringify(message)
    });

    const result = await response.json();

    if (result.errcode === 0) {
      console.log('企业微信通知发送成功');
      return { success: true };
    } else {
      console.error('企业微信通知发送失败:', result);
      return { success: false, error: result.errmsg };
    }
  } catch (error) {
    console.error('发送企业微信通知失败:', error);
    return { success: false, error: error.message };
  }
}

// 发送同步完成通知
async function sendSyncNotification(articleTitle, results) {
  const config = await getNotificationConfig();

  if (!config.enabled) {
    return;
  }

  const successCount = results.filter(r => r.success).length;
  const failCount = results.length - successCount;
  const timestamp = new Date().toLocaleString('zh-CN');

  const subject = `文章同步完成 - ${articleTitle}`;
  const content = `文章同步通知

文章标题：${articleTitle}
同步时间：${timestamp}
同步结果：${successCount}个成功, ${failCount}个失败

详细结果：
${results.map(r => {
  const platformName = PLATFORMS[r.platform]?.name || r.platform;
  return `- ${platformName}: ${r.success ? '✅ 成功' : '❌ 失败'}` + (r.error ? ` (${r.error})` : '');
}).join('\n')}

---
来自文章同步助手`;

  const notifications = [];

  if (config.qqEmail.enabled) {
    notifications.push(sendQQEmailNotification(config, subject, content));
  }

  if (config.wecom.enabled) {
    notifications.push(sendWecomNotification(config, content));
  }

  if (notifications.length > 0) {
    const results = await Promise.allSettled(notifications);
    console.log('通知发送结果:', results);
  }

  // 无论邮件是否成功，都显示浏览器原生通知
  showBrowserNotification(articleTitle, successCount, failCount);
}

// 显示浏览器原生通知
function showBrowserNotification(articleTitle, successCount, failCount) {
  try {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: '文章同步完成',
      message: `${articleTitle}\n成功: ${successCount}个, 失败: ${failCount}个`,
      priority: 1
    });
  } catch (error) {
    console.error('显示浏览器通知失败:', error);
  }
}

// 生成AI内容
async function generateContentWithAI(topic, templateKey = 'tech', customPrompt = null) {
  const config = await getAIConfig();
  const templates = await getPromptTemplates();
  
  if (!config.apiKey) {
    throw new Error('AI API Key 未配置');
  }
  
  const template = templates[templateKey] || templates.tech;
  const prompt = customPrompt || template.prompt.replace(/\{\{topic\}\}/g, topic);
  
  try {
    let response;
    
    switch (config.provider) {
      case 'openai':
        response = await callOpenAI(config, prompt);
        break;
      case 'azure':
        response = await callAzureOpenAI(config, prompt);
        break;
      case 'claude':
        response = await callClaude(config, prompt);
        break;
      case 'qianfan':
        response = await callQianfan(config, prompt);
        break;
      case 'custom':
        response = await callCustomAPI(config, prompt);
        break;
      default:
        throw new Error('不支持的AI提供商: ' + config.provider);
    }
    
    // 解析返回的内容

    const parsed = parseAIResponse(response);
    return parsed;
  } catch (error) {
    console.error('AI生成失败:', error);
    throw error;
  }
}

// 调用OpenAI API
async function callOpenAI(config, prompt) {
  const response = await fetch(config.apiUrl || 'https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.apiKey}`
    },
    body: JSON.stringify({
      model: config.model || 'gpt-3.5-turbo',
      messages: [
        { role: 'system', content: '你是一个专业的技术文章写手。' },
        { role: 'user', content: prompt }
      ],
      temperature: config.temperature || 0.7,
      max_tokens: config.maxTokens || 2000
    })
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error?.message || 'OpenAI API调用失败');
  }
  
  const data = await response.json();
  return data.choices[0].message.content;
}

// 调用Azure OpenAI API
async function callAzureOpenAI(config, prompt) {
  const response = await fetch(config.apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-key': config.apiKey
    },
    body: JSON.stringify({
      messages: [
        { role: 'system', content: '你是一个专业的技术文章写手。' },
        { role: 'user', content: prompt }
      ],
      temperature: config.temperature || 0.7,
      max_tokens: config.maxTokens || 2000
    })
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error?.message || 'Azure OpenAI API调用失败');
  }
  
  const data = await response.json();
  return data.choices[0].message.content;
}

// 调用Claude API
async function callClaude(config, prompt) {
  const response = await fetch(config.apiUrl || 'https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': config.apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: config.model || 'claude-3-sonnet-20240229',
      max_tokens: config.maxTokens || 2000,
      messages: [
        { role: 'user', content: prompt }
      ]
    })
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error?.message || 'Claude API调用失败');
  }
  
  const data = await response.json();
  return data.content[0].text;
}

// 调用百度千帆 API
async function callQianfan(config, prompt) {
  const response = await fetch(config.apiUrl || 'https://qianfan.baidubce.com/v2/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.apiKey}`
    },
    body: JSON.stringify({
      model: config.model || 'ernie-3.5-8k',
      messages: [
        { role: 'system', content: '你是一个专业的技术文章写手。' },
        { role: 'user', content: prompt }
      ]
    })
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error?.message || `百度千帆 API调用失败: ${response.status}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content;
}

// 调用自定义API
async function callCustomAPI(config, prompt) {
  const response = await fetch(config.apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.apiKey}`
    },
    body: JSON.stringify({
      prompt: prompt,
      model: config.model,
      temperature: config.temperature || 0.7,
      max_tokens: config.maxTokens || 2000
    })
  });

  if (!response.ok) {
    throw new Error('自定义API调用失败');
  }

  const data = await response.json();
  // 假设自定义API返回格式与OpenAI兼容
  return data.choices?.[0]?.message?.content || data.text || data.response;
}

// 测试AI连接
async function testAIConnection(config) {
  try {
    // 使用简单的测试消息
    const testPrompt = 'Hello, this is a connection test. Please respond with "OK" only.';

    let response;

    switch (config.provider) {
      case 'openai':
        response = await fetch(config.apiUrl || 'https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${config.apiKey}`
          },
          body: JSON.stringify({
            model: config.model || 'gpt-3.5-turbo',
            messages: [
              { role: 'user', content: testPrompt }
            ],
            max_tokens: 10
          })
        });
        break;

      case 'azure':
        if (!config.apiUrl) {
          return { success: false, error: 'Azure OpenAI需要配置API URL' };
        }
        response = await fetch(config.apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'api-key': config.apiKey
          },
          body: JSON.stringify({
            messages: [
              { role: 'user', content: testPrompt }
            ],
            max_tokens: 10
          })
        });
        break;

      case 'claude':
        response = await fetch(config.apiUrl || 'https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': config.apiKey,
            'anthropic-version': '2023-06-01'
          },
          body: JSON.stringify({
            model: config.model || 'claude-3-sonnet-20240229',
            max_tokens: 10,
            messages: [
              { role: 'user', content: testPrompt }
            ]
          })
        });
        break;

      case 'qianfan':
        response = await fetch(config.apiUrl || 'https://qianfan.baidubce.com/v2/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${config.apiKey}`
          },
          body: JSON.stringify({
            model: config.model || 'ernie-3.5-8k',
            messages: [
              { role: 'user', content: testPrompt }
            ]
          })
        });
        break;

      case 'custom':
        if (!config.apiUrl) {
          return { success: false, error: '自定义API需要配置API URL' };
        }
        response = await fetch(config.apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${config.apiKey}`
          },
          body: JSON.stringify({
            prompt: testPrompt,
            model: config.model,
            max_tokens: 10
          })
        });
        break;

      default:
        return { success: false, error: '不支持的AI提供商: ' + config.provider };
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMessage = errorData.error?.message || errorData.message || `HTTP ${response.status}: ${response.statusText}`;
      return { success: false, error: errorMessage };
    }

    const data = await response.json();

    // 验证返回数据格式
    let content;
    if (config.provider === 'claude') {
      content = data.content?.[0]?.text;
    } else {
      content = data.choices?.[0]?.message?.content || data.choices?.[0]?.text || data.text || data.response;
    }

    if (content) {
      return { success: true, message: '连接成功' };
    } else {
      return { success: false, error: 'API返回数据格式异常' };
    }

  } catch (error) {
    console.error('AI连接测试失败:', error);
    return { success: false, error: error.message || '连接失败' };
  }
}

// 解析AI返回的内容
function parseAIResponse(content) {
  // 尝试提取标题
  let title = '';
  let articleContent = content;
  
  // 匹配 "标题：" 或 "标题:" 或 "# " 开头的标题
  const titleMatch = content.match(/(?:标题[:：]\s*|^#\s*)(.+?)(?:\n|$)/m);
  if (titleMatch) {
    title = titleMatch[1].trim();
    // 移除标题行，保留正文
    articleContent = content.replace(titleMatch[0], '').trim();
  } else {
    // 如果没有明确标记，使用第一行作为标题
    const lines = content.split('\n').filter(line => line.trim());
    if (lines.length > 0) {
      title = lines[0].replace(/^#+\s*/, '').trim();
      articleContent = lines.slice(1).join('\n').trim();
    }
  }
  
  return {
    title: title || 'AI生成文章',
    content: articleContent || content
  };
}

// 生成唯一ID
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// 生成 UUID（用于知乎 traceId）
function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

// 获取定时任务列表
async function getScheduledTasks() {
  const result = await chrome.storage.local.get(STORAGE_KEYS.SCHEDULED_TASKS);
  return result[STORAGE_KEYS.SCHEDULED_TASKS] || [];
}

// 保存定时任务列表
async function saveScheduledTasks(tasks) {
  await chrome.storage.local.set({ [STORAGE_KEYS.SCHEDULED_TASKS]: tasks });
}

// 创建定时任务
async function createScheduledTask(taskData) {
  const tasks = await getScheduledTasks();
  
  const newTask = {
    id: generateId(),
    name: taskData.name,
    // 内容来源：manual(手动输入), recent(最近文章), ai(AI生成)
    contentSource: taskData.contentSource || 'manual',
    // 手动输入的文章内容
    article: taskData.article || null,
    // AI生成配置
    aiConfig: taskData.aiConfig || null,
    platforms: taskData.platforms,
    schedule: taskData.schedule, // { hour, minute, daysOfWeek }
    isRecurring: taskData.isRecurring !== false,
    draftOnly: taskData.draftOnly || false,
    status: 'active',
    createdAt: Date.now(),
    lastRunAt: null,
    runCount: 0,
    nextRunAt: calculateNextRun(taskData.schedule)
  };
  
  tasks.push(newTask);
  await saveScheduledTasks(tasks);
  
  // 创建 alarm
  await scheduleAlarm(newTask);
  
  return newTask;
}

// 更新定时任务
async function updateScheduledTask(taskId, updates) {
  const tasks = await getScheduledTasks();
  const index = tasks.findIndex(t => t.id === taskId);
  
  if (index === -1) return null;
  
  tasks[index] = { ...tasks[index], ...updates, updatedAt: Date.now() };
  
  // 如果更新了时间，重新计算下次执行时间
  if (updates.schedule) {
    tasks[index].nextRunAt = calculateNextRun(updates.schedule);
  }
  
  await saveScheduledTasks(tasks);
  
  // 更新 alarm
  await scheduleAlarm(tasks[index]);
  
  return tasks[index];
}

// 删除定时任务
async function deleteScheduledTask(taskId) {
  const tasks = await getScheduledTasks();
  const filtered = tasks.filter(t => t.id !== taskId);
  await saveScheduledTasks(filtered);
  
  // 清除 alarm
  await chrome.alarms.clear(`task_${taskId}`);
  
  return true;
}

// 暂停/恢复定时任务
async function toggleTaskStatus(taskId) {
  const tasks = await getScheduledTasks();
  const task = tasks.find(t => t.id === taskId);
  
  if (!task) return null;
  
  task.status = task.status === 'active' ? 'paused' : 'active';
  await saveScheduledTasks(tasks);
  
  if (task.status === 'active') {
    await scheduleAlarm(task);
  } else {
    await chrome.alarms.clear(`task_${taskId}`);
  }
  
  return task;
}

// 计算下次执行时间
function calculateNextRun(schedule) {
  const now = new Date();
  const next = new Date();
  next.setHours(schedule.hour, schedule.minute, 0, 0);
  
  // 如果今天的时间已过，设置为明天
  if (next <= now) {
    next.setDate(next.getDate() + 1);
  }
  
  // 如果指定了星期几，找到下一个匹配的日期
  if (schedule.daysOfWeek && schedule.daysOfWeek.length > 0) {
    while (!schedule.daysOfWeek.includes(next.getDay())) {
      next.setDate(next.getDate() + 1);
    }
  }
  
  return next.getTime();
}

// 创建 alarm
async function scheduleAlarm(task) {
  if (task.status !== 'active') return;
  
  const alarmName = `task_${task.id}`;
  
  // 清除现有 alarm
  await chrome.alarms.clear(alarmName);
  
  const nextRun = task.nextRunAt || calculateNextRun(task.schedule);
  const delayInMinutes = Math.max(1, Math.ceil((nextRun - Date.now()) / 60000));
  
  if (task.isRecurring) {
    // 重复任务：每天或每周
    const periodInMinutes = task.schedule.daysOfWeek ? 10080 : 1440; // 每周或每天
    await chrome.alarms.create(alarmName, {
      delayInMinutes,
      periodInMinutes
    });
  } else {
    // 一次性任务
    await chrome.alarms.create(alarmName, {
      delayInMinutes
    });
  }
}

// 执行定时任务
async function executeScheduledTask(taskId) {
  const tasks = await getScheduledTasks();
  const task = tasks.find(t => t.id === taskId);

  if (!task || task.status !== 'active') return;

  console.log('执行定时任务:', task.name);

  // 更新执行信息
  task.lastRunAt = Date.now();
  task.runCount++;

  // 如果不是重复任务，标记为已完成
  if (!task.isRecurring) {
    task.status = 'completed';
  } else {
    // 计算下次执行时间
    task.nextRunAt = calculateNextRun(task.schedule);
  }

  await saveScheduledTasks(tasks);

  // 获取文章内容
  let article;
  try {
    article = await getTaskArticle(task);
  } catch (error) {
    console.error('获取文章内容失败:', error);
    await addTaskLog(taskId, [{ platform: 'system', success: false, error: '获取文章内容失败: ' + error.message }]);
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'assets/icon128.png',
      title: '定时任务执行失败',
      message: `${task.name}: ${error.message}`
    });
    return;
  }

  // 执行发布（并发）
  const publishPromises = task.platforms.map(async (platformId) => {
    const result = await executePublish(platformId, article, task.draftOnly);
    return { platform: platformId, ...result };
  });
  const results = await Promise.all(publishPromises);

  // 记录日志
  await addTaskLog(taskId, results);

  // 保存生成的文章到最近文章
  if (article && article.title) {
    await saveRecentArticle(article);
  }

  // 发送浏览器通知
  const successCount = results.filter(r => r.success).length;
  const failCount = results.length - successCount;

  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'assets/icon128.png',
    title: '定时任务执行完成',
    message: `${task.name}: ${successCount}个成功, ${failCount}个失败`
  });

  // 发送邮件/企业微信通知
  if (article && article.title) {
    await sendSyncNotification(article.title, results);
  }

  // 如果不是重复任务，清除 alarm
  if (!task.isRecurring) {
    await chrome.alarms.clear(`task_${taskId}`);
  }
}

// 获取任务的文章内容
async function getTaskArticle(task) {
  switch (task.contentSource) {
    case 'manual':
      // 手动输入的文章
      if (!task.article || !task.article.title || !task.article.content) {
        throw new Error('文章内容为空');
      }
      return task.article;

    case 'recent':
      // 从最近文章获取
      const recentArticles = await getRecentArticles();
      if (!recentArticles || recentArticles.length === 0) {
        throw new Error('没有可用的最近文章');
      }
      // 使用最近的一篇
      return recentArticles[0];

    case 'ai':
      // AI生成内容
      if (!task.aiConfig) {
        throw new Error('AI配置为空');
      }
      const aiResult = await generateContentWithAI(
        task.aiConfig.topic,
        task.aiConfig.template,
        task.aiConfig.customPrompt
      );
      return {
        title: aiResult.title,
        content: aiResult.content
      };

    default:
      throw new Error('未知的内容来源: ' + task.contentSource);
  }
}

// 执行发布
async function executePublish(platformId, article, draftOnly = false) {
  try {
    // 获取平台状态
    const storageResult = await chrome.storage.local.get('platformStates');
    const platformStates = storageResult.platformStates || {};
    const platformState = platformStates[platformId];
    
    if (!platformState || !platformState.isAuthenticated) {
      return { success: false, error: '平台未登录' };
    }
    
    // 调用发布函数
    let publishResult;
    switch (platformId) {
      case 'zhihu':
        publishResult = await publishToZhihu(article, platformState.cookies, draftOnly);
        break;
      case 'juejin':
        publishResult = await publishToJuejin(article, platformState.cookies, draftOnly);
        break;
      case 'csdn':
        publishResult = await publishToCsdn(article, platformState.cookies, draftOnly);
        break;
      case 'wechat':
        publishResult = await publishToWeixin(article, platformState.cookies, draftOnly);
        break;
      case 'bilibili':
        publishResult = await publishToBilibili(article, platformState.cookies, draftOnly);
        break;
      case 'xiaohongshu':
        publishResult = await publishToXiaohongshu(article, platformState.cookies, draftOnly);
        break;
      case 'yuque':
        publishResult = await publishToYuque(article, platformState.cookies, draftOnly);
        break;
      case 'linuxdo':
        publishResult = await publishToLinuxdo(article, platformState.cookies, draftOnly);
        break;
      default:
        publishResult = { success: false, error: '不支持的平台' };
    }
    
    return publishResult;
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// 添加任务日志
async function addTaskLog(taskId, results) {
  const result = await chrome.storage.local.get(STORAGE_KEYS.TASK_LOGS);
  const logs = result[STORAGE_KEYS.TASK_LOGS] || {};
  
  if (!logs[taskId]) {
    logs[taskId] = [];
  }
  
  logs[taskId].unshift({
    id: generateId(),
    taskId,
    executedAt: Date.now(),
    results
  });
  
  // 只保留最近50条日志
  if (logs[taskId].length > 50) {
    logs[taskId] = logs[taskId].slice(0, 50);
  }
  
  await chrome.storage.local.set({ [STORAGE_KEYS.TASK_LOGS]: logs });
}

// 获取任务日志
async function getTaskLogs(taskId) {
  const result = await chrome.storage.local.get(STORAGE_KEYS.TASK_LOGS);
  const logs = result[STORAGE_KEYS.TASK_LOGS] || {};
  return logs[taskId] || [];
}

// 保存最近文章
async function saveRecentArticle(article) {
  const result = await chrome.storage.local.get(STORAGE_KEYS.RECENT_ARTICLES);
  let articles = result[STORAGE_KEYS.RECENT_ARTICLES] || [];
  
  // 检查是否已存在
  const existingIndex = articles.findIndex(a => a.title === article.title);
  if (existingIndex !== -1) {
    articles.splice(existingIndex, 1);
  }
  
  // 添加新文章到开头
  articles.unshift({
    ...article,
    savedAt: Date.now()
  });
  
  // 只保留最近5篇
  if (articles.length > 5) {
    articles = articles.slice(0, 5);
  }
  
  await chrome.storage.local.set({ [STORAGE_KEYS.RECENT_ARTICLES]: articles });
  return articles;
}

// 获取最近文章
async function getRecentArticles() {
  const result = await chrome.storage.local.get(STORAGE_KEYS.RECENT_ARTICLES);
  return result[STORAGE_KEYS.RECENT_ARTICLES] || [];
}

// 监听 alarm
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name.startsWith('task_')) {
    const taskId = alarm.name.replace('task_', '');
    executeScheduledTask(taskId);
  }
});

// 初始化：重新调度所有活跃任务
async function initScheduledTasks() {
  const tasks = await getScheduledTasks();
  for (const task of tasks) {
    if (task.status === 'active') {
      await scheduleAlarm(task);
    }
  }
  console.log('定时任务初始化完成，共', tasks.length, '个任务');
}

// 启动时初始化
initScheduledTasks();

// 获取指定域名的所有 Cookie
async function getCookies(domain) {
  try {
    const url = new URL(domain);
    const cookies = await chrome.cookies.getAll({ domain: url.hostname });
    return cookies;
  } catch (error) {
    console.error('获取 Cookie 失败:', error);
    return [];
  }
}

// 格式化 Cookie 为字符串
function formatCookies(cookies) {
  return cookies.map(c => `${c.name}=${c.value}`).join('; ');
}

// 获取当前平台 ID
function getPlatformId(url) {
  for (const [id, config] of Object.entries(PLATFORMS)) {
    for (const domain of config.domains) {
      if (url.includes(domain)) {
        return id;
      }
    }
  }
  return null;
}

// ============ 自动检测所有平台登录状态 ============

// 缓存配置
const AUTH_CACHE_KEY = 'authCheckCache';
const AUTH_CACHE_TTL = 5 * 60 * 1000; // 5分钟缓存

// 获取缓存的登录状态
async function getCachedAuthStatus() {
  try {
    const result = await chrome.storage.local.get(AUTH_CACHE_KEY);
    const cache = result[AUTH_CACHE_KEY];
    if (cache && Date.now() - cache.timestamp < AUTH_CACHE_TTL) {
      console.log('使用缓存的登录状态');
      return cache.results;
    }
  } catch (error) {
    console.log('读取缓存失败:', error);
  }
  return null;
}

// 保存登录状态到缓存
async function saveAuthCache(results) {
  try {
    await chrome.storage.local.set({
      [AUTH_CACHE_KEY]: {
        timestamp: Date.now(),
        results: results
      }
    });
  } catch (error) {
    console.log('保存缓存失败:', error);
  }
}

// 带超时的 fetch
async function fetchWithTimeout(url, options = {}, timeoutMs = 5000) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      throw new Error('请求超时');
    }
    throw error;
  }
}

// 检查单个平台的登录状态（带超时）
async function checkPlatformAuth(platformId, timeoutMs = 5000) {
  const platform = PLATFORMS[platformId];
  if (!platform) {
    return { platformId, isAuthenticated: false, error: '平台不存在' };
  }

  try {
    // 获取该平台的所有域名下的 cookie
    const allCookies = [];
    for (const domain of platform.domains) {
      const cookies = await getCookies(`https://${domain}`);
      allCookies.push(...cookies);
    }

    if (allCookies.length === 0) {
      return { platformId, isAuthenticated: false, error: '未找到 cookie' };
    }

    const cookieStr = formatCookies(allCookies);

    // 根据平台调用不同的验证 API（都使用超时版本）
    let authResult;
    const checkStartTime = Date.now();

    switch (platformId) {
      case 'zhihu':
        authResult = await checkZhihuAuthWithTimeout(cookieStr, timeoutMs);
        break;
      case 'juejin':
        authResult = await checkJuejinAuthWithTimeout(cookieStr, timeoutMs);
        break;
      case 'csdn':
        authResult = await checkCsdnAuthWithTimeout(cookieStr, timeoutMs);
        break;
      case 'wechat':
        authResult = await checkWeixinAuthWithTimeout(cookieStr, timeoutMs);
        break;
      case 'bilibili':
        authResult = await checkBilibiliAuthWithTimeout(cookieStr, timeoutMs);
        break;
      case 'xiaohongshu':
        authResult = await checkXiaohongshuAuthWithTimeout(cookieStr, timeoutMs);
        break;
      case 'yuque':
        authResult = await checkYuqueAuthWithTimeout(cookieStr, timeoutMs);
        break;
      case 'linuxdo':
        authResult = await checkLinuxdoAuthWithTimeout(cookieStr, timeoutMs);
        break;
      default:
        // 对于其他平台，只要有 cookie 就认为可能已登录
        authResult = { isAuthenticated: true, username: null };
    }

    console.log(`检测 ${platformId} 完成，耗时 ${Date.now() - checkStartTime}ms`);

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

// 带超时的各平台验证函数
async function checkZhihuAuthWithTimeout(cookies, timeoutMs) {
  if (!cookies || !cookies.includes('z_c0')) {
    return { isAuthenticated: false, error: '缺少必要的登录凭证' };
  }
  try {
    const response = await fetchWithTimeout('https://www.zhihu.com/api/v4/me', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'zh-CN,zh;q=0.9'
      }
    }, timeoutMs);
    if (!response.ok) return { isAuthenticated: false, error: `HTTP ${response.status}` };
    const data = await response.json();
    if (data.id) {
      return { isAuthenticated: true, username: data.name || data.id, userId: data.id };
    }
    return { isAuthenticated: false, error: '未获取到用户信息' };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

async function checkJuejinAuthWithTimeout(cookies, timeoutMs) {
  try {
    const response = await fetchWithTimeout('https://api.juejin.cn/user_api/v1/user/get', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json, text/plain, */*'
      }
    }, timeoutMs);
    if (!response.ok) return { isAuthenticated: false };
    const data = await response.json();
    if (data.data && data.data.user_id) {
      return { isAuthenticated: true, username: data.data.user_name };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

async function checkCsdnAuthWithTimeout(cookies, timeoutMs) {
  try {
    const response = await fetchWithTimeout('https://g-api.csdn.net/community/toolbar-api/v1/get-user-info', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json, text/plain, */*'
      }
    }, timeoutMs);
    if (!response.ok) return { isAuthenticated: false };
    const data = await response.json();
    if (data.code !== 40001 && data.data) {
      return { isAuthenticated: true, username: data.data.nickName };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

async function checkWeixinAuthWithTimeout(cookies, timeoutMs) {
  try {
    const response = await fetchWithTimeout('https://mp.weixin.qq.com/', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
      }
    }, timeoutMs);
    const html = await response.text();
    const tokenMatch = html.match(/data:\s*\{[\s\S]*?t:\s*["']([^"']+)["']/);
    if (tokenMatch) {
      let username = null;
      const nickNameMatch = html.match(/nick_name:\s*["']([^"']+)["']/);
      if (nickNameMatch) {
        username = nickNameMatch[1];
      } else {
        const aliasMatch = html.match(/alias:\s*["']([^"']+)["']/);
        if (aliasMatch) username = aliasMatch[1];
      }
      return { isAuthenticated: true, username: username };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

async function checkBilibiliAuthWithTimeout(cookies, timeoutMs) {
  try {
    const response = await fetchWithTimeout('https://api.bilibili.com/x/web-interface/nav?build=0&mobi_app=web', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    }, timeoutMs);
    if (!response.ok) return { isAuthenticated: false };
    const data = await response.json();
    if (data.code === 0 && data.data?.isLogin) {
      return { isAuthenticated: true, username: data.data.uname };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

async function checkXiaohongshuAuthWithTimeout(cookies, timeoutMs) {
  try {
    const response = await fetchWithTimeout('https://creator.xiaohongshu.com/api/user/me', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Referer': 'https://creator.xiaohongshu.com/'
      }
    }, timeoutMs);
    const data = await response.json();
    if (data.success && data.data?.userId) {
      return { isAuthenticated: true, username: data.data.nickname };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

async function checkYuqueAuthWithTimeout(cookies, timeoutMs) {
  try {
    let csrfToken = '';
    const cookiePairs = cookies.split(';');
    for (const pair of cookiePairs) {
      const [name, value] = pair.trim().split('=');
      if (name === 'yuque_ctoken') {
        csrfToken = value;
        break;
      }
    }
    const response = await fetchWithTimeout('https://www.yuque.com/api/mine/common_used', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json, text/plain, */*',
        'x-csrf-token': csrfToken,
        'Referer': 'https://www.yuque.com/dashboard'
      }
    }, timeoutMs);
    const data = await response.json();
    if (data.status !== 401 && data.data?.books && data.data.books.length > 0) {
      return { isAuthenticated: true, username: data.data.books[0].user?.name };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

async function checkLinuxdoAuthWithTimeout(cookies, timeoutMs) {
  try {
    const response = await fetchWithTimeout('https://linux.do/latest', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Referer': 'https://linux.do/'
      }
    }, timeoutMs);
    if (!response.ok) return { isAuthenticated: false, error: '请求失败' };
    const html = await response.text();
    const preloadedMatch = html.match(/<div class="hidden" id="data-preloaded" data-preloaded="([^"]*)"/);
    if (!preloadedMatch) return { isAuthenticated: false, error: '未登录' };
    const preloadedData = preloadedMatch[1]
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');
    const userPathMatch = preloadedData.match(/linux\.do\/(\d+)\/\{size\}/);
    const username = userPathMatch ? userPathMatch[1] : null;
    return { isAuthenticated: true, username: username };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查知乎登录状态
async function checkZhihuAuth(cookies) {
  try {
    // 检查是否有必要的 cookie
    if (!cookies || !cookies.includes('z_c0')) {
      return { isAuthenticated: false, error: '缺少必要的登录凭证' };
    }

    const response = await fetch('https://www.zhihu.com/api/v4/me', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'zh-CN,zh;q=0.9'
      }
    });

    if (!response.ok) {
      console.log('知乎登录检查失败:', response.status);
      return { isAuthenticated: false, error: `HTTP ${response.status}` };
    }

    const data = await response.json();
    if (data.id) {
      return { 
        isAuthenticated: true, 
        username: data.name || data.id,
        userId: data.id
      };
    }
    return { isAuthenticated: false, error: '未获取到用户信息' };
  } catch (error) {
    console.error('检查知乎登录状态失败:', error);
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查掘金登录状态
async function checkJuejinAuth(cookies) {
  try {
    const response = await fetch('https://api.juejin.cn/user_api/v1/user/get', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });

    if (!response.ok) {
      return { isAuthenticated: false };
    }

    const data = await response.json();
    if (data.data && data.data.user_id) {
      return { isAuthenticated: true, username: data.data.user_name };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查 CSDN 登录状态
async function checkCsdnAuth(cookies) {
  try {
    const response = await fetch('https://g-api.csdn.net/community/toolbar-api/v1/get-user-info', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });

    if (!response.ok) {
      return { isAuthenticated: false };
    }

    const data = await response.json();
    if (data.code !== 40001 && data.data) {
      return { isAuthenticated: true, username: data.data.nickName };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查简书登录状态
async function checkJianshuAuth(cookies) {
  return { isAuthenticated: false };
}

// 检查头条号登录状态
async function checkToutiaoAuth(cookies) {
  try {
    const response = await fetch('https://mp.toutiao.com/mp/agw/media/get_media_info', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });

    if (!response.ok) {
      return { isAuthenticated: false };
    }

    const data = await response.json();
    if (data.data?.user?.id) {
      return { 
        isAuthenticated: true, 
        username: data.data.user.screen_name 
      };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查微信公众号登录状态
async function checkWeixinAuth(cookies) {
  try {
    const response = await fetch('https://mp.weixin.qq.com/', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });

    const html = await response.text();
    
    const tokenMatch = html.match(/data:\s*\{[\s\S]*?t:\s*["']([^"']+)["']/);
    if (tokenMatch) {
      let username = null;
      
      const nickNameMatch = html.match(/nick_name:\s*["']([^"']+)["']/);
      if (nickNameMatch) {
        username = nickNameMatch[1];
      } else {
        const aliasMatch = html.match(/alias:\s*["']([^"']+)["']/);
        if (aliasMatch) {
          username = aliasMatch[1];
        } else {
          const nameMatch = html.match(/name:\s*["']([^"']+)["']/);
          if (nameMatch) {
            username = nameMatch[1];
          }
        }
      }
      
      return { 
        isAuthenticated: true, 
        username: username 
      };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查微博登录状态
async function checkWeiboAuth(cookies) {
  try {
    const response = await fetch('https://card.weibo.com/article/v5/editor', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });

    const html = await response.text();
    
    const configMatch = html.match(/config:\s*JSON\.parse\('(.+?)'\)/);
    if (configMatch) {
      try {
        const configJson = configMatch[1].replace(/\\'/g, "'").replace(/\\\\/g, '\\');
        const config = JSON.parse(configJson);
        if (config.uid) {
          return { 
            isAuthenticated: true, 
            username: config.nick || config.screen_name || config.user?.nick || config.user?.screen_name || null 
          };
        }
      } catch (e) {
        console.error('解析微博配置失败:', e);
      }
    }
    
    const userInfoMatch = html.match(/nick["']?\s*:\s*["']([^"']+)["']/);
    if (userInfoMatch) {
      return { isAuthenticated: true, username: userInfoMatch[1] };
    }
    
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查B站登录状态
async function checkBilibiliAuth(cookies) {
  try {
    const response = await fetch('https://api.bilibili.com/x/web-interface/nav?build=0&mobi_app=web', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });

    if (!response.ok) {
      return { isAuthenticated: false };
    }

    const data = await response.json();
    if (data.code === 0 && data.data?.isLogin) {
      return {
        isAuthenticated: true,
        username: data.data.uname
      };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查百度百家号登录状态
async function checkBaijiahaoAuth(cookies) {
  try {
    const response = await fetch(`https://baijiahao.baidu.com/builder/app/appinfo?_=${Date.now()}`, {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Referer': 'https://baijiahao.baidu.com/'
      }
    });

    const data = await response.json();
    if (data.errmsg === 'success' && data.data?.user?.userid) {
      return {
        isAuthenticated: true,
        username: data.data.user.name
      };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查51CTO登录状态
async function checkCto51Auth(cookies) {
  try {
    const response = await fetch('https://blog.51cto.com/blogger/publish', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': 'https://blog.51cto.com/'
      }
    });

    const html = await response.text();
    if (html.includes('class="more user"')) {
      const usernameMatch = html.match(/class="more user"[^>]*>\s*<span[^>]*>([^<]+)</);
      if (usernameMatch) {
        return { isAuthenticated: true, username: usernameMatch[1].trim() };
      }
      
      const nameMatch = html.match(/data-name=["']([^"']+)["']/);
      if (nameMatch) {
        return { isAuthenticated: true, username: nameMatch[1] };
      }
      
      return { isAuthenticated: true };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查豆瓣登录状态
async function checkDoubanAuth(cookies) {
  return { isAuthenticated: false };
}

// 检查慕课网登录状态
async function checkImoocAuth(cookies) {
  try {
    const response = await fetch('https://www.imooc.com/u/card', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json, text/javascript, */*; q=0.01',
        'X-Requested-With': 'XMLHttpRequest'
      }
    });

    const text = await response.text();
    const jsonp = text.replace('jsonpcallback(', '').replace(')', '');
    const data = JSON.parse(jsonp);
    if (data.result === 0 && data.data?.uid) {
      return {
        isAuthenticated: true,
        username: data.data.nickname
      };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查开源中国登录状态
async function checkOschinaAuth(cookies) {
  try {
    const response = await fetch('https://www.oschina.net/blog', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': 'https://www.oschina.net/'
      }
    });

    const html = await response.text();
    if (html.includes('current-user-avatar')) {
      const usernameMatch = html.match(/current-user-avatar[^>]*alt=["']([^"']+)["']/);
      if (usernameMatch) {
        return { isAuthenticated: true, username: usernameMatch[1] };
      }
      
      const nameMatch = html.match(/data-name=["']([^"']+)["']/);
      if (nameMatch) {
        return { isAuthenticated: true, username: nameMatch[1] };
      }
      
      return { isAuthenticated: true };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查思否登录状态
async function checkSegmentfaultAuth(cookies) {
  try {
    const response = await fetch('https://segmentfault.com/user/settings', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': 'https://segmentfault.com/'
      }
    });

    const html = await response.text();
    if (html.includes('href="/u/')) {
      const usernameMatch = html.match(/href="\/u\/([^"]+)"/);
      if (usernameMatch) {
        return { isAuthenticated: true, username: usernameMatch[1] };
      }
      
      const nameMatch = html.match(/data-name=["']([^"']+)["']/);
      if (nameMatch) {
        return { isAuthenticated: true, username: nameMatch[1] };
      }
      
      return { isAuthenticated: true };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查搜狐号登录状态
async function checkSohuAuth(cookies) {
  try {
    const response = await fetch(`https://mp.sohu.com/mpbp/bp/account/register-info?_=${Date.now()}`, {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Referer': 'https://mp.sohu.com/'
      }
    });

    const data = await response.json();
    if (data.code === 2000000 && data.data?.account?.id) {
      return {
        isAuthenticated: true,
        username: data.data.account.nickName
      };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查搜狐焦点登录状态
async function checkSohufocusAuth(cookies) {
  try {
    const response = await fetch('https://sz.focus.cn/', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://sz.focus.cn/'
      }
    });

    const html = await response.text();
    if (html.includes('user-info') || html.includes('user-center') || html.includes('登录后')) {
      return { isAuthenticated: true };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查人人都是产品经理登录状态
async function checkWoshipmAuth(cookies) {
  return { isAuthenticated: false };
}

// 检查X登录状态
async function checkXAuth(cookies) {
  try {
    const response = await fetch('https://www.x.com', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Referer': 'https://www.x.com/'
      }
    });

    const html = await response.text();
    
    if (html.includes('data-testid="SideNav_AccountSwitcher_Button"') || html.includes('data-testid="user-actions"')) {
      const usernameMatch = html.match(/data-testid="UserName"[^>]*>([^<]+)</);
      if (usernameMatch) {
        return {
          isAuthenticated: true,
          username: usernameMatch[1].trim()
        };
      }
      
      const screenNameMatch = html.match(/screenName":"([^"]+)"/);
      if (screenNameMatch) {
        return {
          isAuthenticated: true,
          username: screenNameMatch[1]
        };
      }
      
      return { isAuthenticated: true };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查小红书登录状态
async function checkXiaohongshuAuth(cookies) {
  try {
    const response = await fetch('https://creator.xiaohongshu.com/api/user/me', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Referer': 'https://creator.xiaohongshu.com/'
      }
    });

    const data = await response.json();
    if (data.success && data.data?.userId) {
      return {
        isAuthenticated: true,
        username: data.data.nickname
      };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查雪球登录状态
async function checkXueqiuAuth(cookies) {
  try {
    const response = await fetch('https://mp.xueqiu.com/writeV2', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': 'https://mp.xueqiu.com/'
      }
    });

    const html = await response.text();
    if (html.includes('window.UOM_CURRENTUSER')) {
      return { isAuthenticated: true };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查一点号登录状态
async function checkYidianAuth(cookies) {
  try {
    const response = await fetch('https://mp.yidianzixun.com', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': 'https://mp.yidianzixun.com/'
      }
    });

    const html = await response.text();
    if (html.includes('window.mpuser')) {
      return { isAuthenticated: true };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查语雀登录状态
async function checkYuqueAuth(cookies) {
  try {
    let csrfToken = '';
    const cookiePairs = cookies.split(';');
    for (const pair of cookiePairs) {
      const [name, value] = pair.trim().split('=');
      if (name === 'yuque_ctoken') {
        csrfToken = value;
        break;
      }
    }

    const response = await fetch('https://www.yuque.com/api/mine/common_used', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json, text/plain, */*',
        'x-csrf-token': csrfToken,
        'Referer': 'https://www.yuque.com/dashboard'
      }
    });

    const data = await response.json();
    if (data.status !== 401 && data.data?.books && data.data.books.length > 0) {
      return {
        isAuthenticated: true,
        username: data.data.books[0].user?.name
      };
    }
    return { isAuthenticated: false };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 检查 Linux.do 登录状态
async function checkLinuxdoAuth(cookies) {
  try {
    const response = await fetch('https://linux.do/latest', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Referer': 'https://linux.do/'
      }
    });

    if (!response.ok) {
      return { isAuthenticated: false, error: '请求失败' };
    }

    const html = await response.text();

    // 获取 class="hidden" 的 data-preloaded 元素
    // 只要能匹配到，就说明已登录
    const preloadedMatch = html.match(/<div class="hidden" id="data-preloaded" data-preloaded="([^"]*)"/);

    if (!preloadedMatch) {
      return { isAuthenticated: false, error: '未登录' };
    }

    // 解码 HTML entities
    const preloadedData = preloadedMatch[1]
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');

    // 从 linux.do/945/{size} 格式中提取用户名
    // 匹配 {size} 前面的数字，如 linux.do/945/{size} 中的 945
    const userPathMatch = preloadedData.match(/linux\.do\/(\d+)\/\{size\}/);
    const username = userPathMatch ? userPathMatch[1] : null;

    return {
      isAuthenticated: true,
      username: username
    };
  } catch (error) {
    return { isAuthenticated: false, error: error.message };
  }
}

// 批量检测所有平台的登录状态（带缓存和超时控制）
async function checkAllPlatformsAuth(useCache = true) {
  const platformIds = Object.keys(PLATFORMS);

  console.log('开始自动检测所有平台登录状态...');
  const startTime = Date.now();

  // 1. 尝试使用缓存
  if (useCache) {
    const cachedResults = await getCachedAuthStatus();
    if (cachedResults) {
      console.log(`使用缓存，跳过检测，耗时 ${Date.now() - startTime}ms`);
      return cachedResults;
    }
  }

  // 2. 并发检测所有平台，每个平台有独立的超时控制
  const promises = platformIds.map(async (platformId) => {
    try {
      // 每个平台检测最多5秒
      const result = await Promise.race([
        checkPlatformAuth(platformId, 5000),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('检测超时')), 6000)
        )
      ]);
      console.log(`检测 ${platformId}:`, result.isAuthenticated ? '已登录' : '未登录');
      return result;
    } catch (error) {
      console.error(`检测 ${platformId} 失败:`, error.message);
      return { platformId, isAuthenticated: false, error: error.message };
    }
  });

  const results = await Promise.all(promises);
  const totalTime = Date.now() - startTime;
  console.log(`所有平台检测完成，总耗时 ${totalTime}ms`);

  // 3. 保存到缓存
  await saveAuthCache(results);

  return results;
}

// 清除登录状态缓存
async function clearAuthCache() {
  try {
    await chrome.storage.local.remove(AUTH_CACHE_KEY);
    console.log('登录状态缓存已清除');
  } catch (error) {
    console.log('清除缓存失败:', error);
  }
}

// 发布文章到知乎
async function publishToZhihu(article, cookies, draftOnly = false) {
  console.log('========== 开始' + (draftOnly ? '保存草稿到' : '发布到') + '知乎 ==========');
  console.log('文章标题:', article.title);
  console.log('文章内容长度:', article.content?.length);
  console.log('Cookie长度:', cookies?.length);
  console.log('仅保存草稿:', draftOnly);

  try {
    // 从 cookie 中提取必要的 token
    const cookiesArray = cookies.split('; ');
    let xsrfToken = '';
    let zc0 = '';

    for (const cookie of cookiesArray) {
      if (cookie.startsWith('XSRF-TOKEN=')) {
        xsrfToken = decodeURIComponent(cookie.split('=')[1]);
      }
      if (cookie.startsWith('z_c0=')) {
        zc0 = cookie.split('=')[1];
      }
    }

    console.log('XSRF-TOKEN:', xsrfToken ? '已获取' : '未找到');
    console.log('z_c0:', zc0 ? '已获取' : '未找到');

    // 构建请求头
    const headers = {
      'Content-Type': 'application/json',
      'Cookie': cookies,
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'application/json, text/plain, */*',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'Origin': 'https://zhuanlan.zhihu.com',
      'Referer': 'https://zhuanlan.zhihu.com/write',
      'X-Requested-With': 'fetch'
    };

    if (xsrfToken) {
      headers['X-XSRF-TOKEN'] = xsrfToken;
    }

    console.log('请求头:', headers);

    // 1. 首先获取用户信息确认登录状态
    console.log('步骤1: 验证登录状态...');
    const meResponse = await fetch('https://www.zhihu.com/api/v4/me', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': headers['User-Agent'],
        'Accept': 'application/json, text/plain, */*'
      }
    });

    console.log('登录验证响应状态:', meResponse.status);

    if (!meResponse.ok) {
      throw new Error('登录状态验证失败，请重新登录知乎');
    }

    const meData = await meResponse.json();
    console.log('用户信息:', meData);

    if (!meData.id) {
      throw new Error('未登录知乎，请先登录');
    }

    // 2. 创建草稿 - 使用新的 API
    console.log('步骤2: 创建草稿...');
    const draftResponse = await fetch('https://zhuanlan.zhihu.com/api/articles/drafts', {
      method: 'POST',
      headers: headers,
      body: JSON.stringify({
        title: article.title,
        content: '',
        delta_time: 0,
        can_reward: false
      })
    });

    console.log('创建草稿响应状态:', draftResponse.status);

    let draft;
    const draftText = await draftResponse.text();

    try {
      draft = JSON.parse(draftText);
    } catch (e) {
      console.error('知乎创建草稿响应:', draftText);
      throw new Error(`创建草稿失败: 服务器返回非JSON数据`);
    }

    console.log('草稿响应数据:', draft);

    if (!draftResponse.ok) {
      throw new Error(`创建草稿失败: ${draft.error?.message || draftResponse.status}`);
    }

    if (!draft.id) {
      throw new Error('创建草稿失败: 未获取到草稿ID');
    }

    console.log('草稿ID:', draft.id);

    // 3. 处理图片上传
    console.log('步骤3: 处理图片上传...');
    let contentWithZhihuImages = article.content;
    try {
      contentWithZhihuImages = await processZhihuImages(article.content, headers);
      console.log('图片处理完成');
    } catch (imgError) {
      console.error('图片处理失败:', imgError.message);
      // 图片处理失败继续使用原内容
    }

    // 4. 处理内容格式 - 将 Markdown 转换为知乎支持的 HTML
    console.log('步骤4: 处理内容格式...');
    const processedContent = processZhihuContent(contentWithZhihuImages);
    console.log('处理后的内容长度:', processedContent?.length);

    // 4. 更新草稿内容
    console.log('步骤4: 更新草稿内容...');
    const updateResponse = await fetch(`https://zhuanlan.zhihu.com/api/articles/${draft.id}/draft`, {
      method: 'PATCH',
      headers: headers,
      body: JSON.stringify({
        title: article.title,
        content: processedContent
      })
    });

    console.log('更新草稿响应状态:', updateResponse.status);

    const updateText = await updateResponse.text();
    console.log('更新草稿原始响应:', updateText.substring(0, 500));

    // 先检查 HTTP 状态码
    if (!updateResponse.ok) {
      throw new Error(`更新草稿失败: HTTP ${updateResponse.status} - ${updateText.substring(0, 200)}`);
    }

    // PATCH 接口可能返回空响应（204 No Content），这是正常的
    let updateData = {};
    if (updateText && updateText.trim()) {
      try {
        updateData = JSON.parse(updateText);
      } catch (e) {
        console.error('知乎更新草稿响应解析失败:', updateText);
        throw new Error(`更新草稿失败: 服务器返回非JSON数据 - ${updateText.substring(0, 200)}`);
      }
    } else {
      console.log('更新草稿返回空响应，这是正常的（204 No Content）');
    }

    console.log('更新草稿响应数据:', updateData);

    // 如果仅保存草稿，则跳过发布步骤
    if (draftOnly) {
      console.log('========== 知乎草稿保存成功 ==========');
      return {
        success: true,
        url: `https://zhuanlan.zhihu.com/p/${draft.id}/edit`,
        message: '知乎草稿保存成功',
        postId: draft.id,
        draftOnly: true
      };
    }

    // 5. 发布文章 - 使用知乎内容发布 API
    console.log('步骤5: 发布文章...');
    
    // 生成 traceId
    const traceId = `${Date.now()},${generateUUID()}`;
    
    const publishBody = {
      action: 'article',
      data: {
        publish: {
          traceId: traceId
        },
        appreciate: {
          can_reward: false,
          tagline: ''
        },
        commentsPermission: {
          comment_permission: 'anyone'
        },
        commercialReportInfo: {
          isReport: 0
        },
        contentsTables: {
          table_of_contents_enabled: false
        },
        creationStatement: {
          disclaimer_type: 'none',
          disclaimer_status: 'close'
        },
        draft: {
          disabled: 1,
          id: draft.id,
          isPublished: false
        },
        extra_info: {
          publisher: 'pc',
          pc_business_params: JSON.stringify({
            commentPermission: 'anyone',
            disclaimer_type: 'none',
            disclaimer_status: 'close',
            table_of_contents_enabled: false
          })
        },
        hybrid: {},
        html: processedContent,
        hybridInfo: {},
        title: {
          title: article.title
        }
      }
    };
    
    console.log('发布请求体:', JSON.stringify(publishBody, null, 2));
    
    const publishResponse = await fetch('https://www.zhihu.com/api/v4/content/publish', {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
        'Referer': 'https://zhuanlan.zhihu.com/write'
      },
      body: JSON.stringify(publishBody)
    });

    console.log('发布文章响应状态:', publishResponse.status);

    const publishText = await publishResponse.text();
    console.log('发布文章原始响应:', publishText.substring(0, 500));

    // 先检查 HTTP 状态码
    if (!publishResponse.ok) {
      throw new Error(`发布文章失败: HTTP ${publishResponse.status} - ${publishText.substring(0, 200)}`);
    }

    let publishData;
    try {
      publishData = JSON.parse(publishText);
    } catch (e) {
      console.error('知乎发布文章响应解析失败:', publishText);
      throw new Error(`发布文章失败: 服务器返回非JSON数据 - ${publishText.substring(0, 200)}`);
    }

    console.log('发布文章响应数据:', publishData);

    console.log('========== 知乎发布成功 ==========');

    return {
      success: true,
      url: `https://zhuanlan.zhihu.com/p/${draft.id}`,
      message: '知乎文章发布成功',
      postId: draft.id,
      draftOnly: false
    };
  } catch (error) {
    console.error('========== 知乎发布失败 ==========');
    console.error('错误信息:', error.message);
    console.error('错误堆栈:', error.stack);
    return { success: false, error: error.message };
  }
}

// 处理知乎内容格式
function processZhihuContent(content) {
  if (!content) return '';
  
  // 将 Markdown 格式的代码块转换为知乎格式
  let html = content
    // 代码块
    .replace(/```(\w+)?\n([\s\S]*?)```/g, '<pre><code class="language-$1">$2</code></pre>')
    // 行内代码
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    // 粗体
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    // 斜体
    .replace(/\*([^*]+)\*/g, '<i>$1</i>')
    // 标题
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    // 无序列表
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    // 有序列表
    .replace(/^\d+\. (.+)$/gm, '<li>$1</li>')
    // 链接
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
    // 段落
    .split('\n\n')
    .map(p => {
      p = p.trim();
      if (!p) return '';
      // 如果已经是HTML标签，不再包裹
      if (p.startsWith('<') && p.endsWith('>')) {
        return p;
      }
      return `<p>${p}</p>`;
    })
    .join('');
  
  return html;
}

// 处理知乎图片上传
async function processZhihuImages(content, headers) {
  if (!content) return content;
  
  // 匹配 Markdown 图片语法: ![alt](url)
  const imageRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
  const images = [];
  let match;
  
  while ((match = imageRegex.exec(content)) !== null) {
    const [fullMatch, alt, url] = match;
    // 只处理外部 URL（不是知乎自己的图片）
    if (url && !url.includes('zhimg.com') && !url.startsWith('data:')) {
      images.push({ fullMatch, alt, url });
    }
  }
  
  if (images.length === 0) {
    console.log('没有需要上传的图片');
    return content;
  }
  
  console.log(`发现 ${images.length} 张需要上传的图片`);
  
  let processedContent = content;
  
  for (const img of images) {
    try {
      console.log(`正在上传图片: ${img.url}`);
      const zhihuUrl = await uploadImageToZhihu(img.url, headers);
      if (zhihuUrl) {
        // 替换为知乎图片链接
        processedContent = processedContent.replace(img.fullMatch, `![${img.alt}](${zhihuUrl})`);
        console.log(`图片上传成功: ${zhihuUrl}`);
      }
    } catch (error) {
      console.error(`图片上传失败 ${img.url}:`, error.message);
      // 继续处理下一张图片
    }
  }
  
  return processedContent;
}

// 上传单张图片到知乎
async function uploadImageToZhihu(imageUrl, headers) {
  // 1. 首先下载图片
  let imageBlob;
  let imageName = 'image.jpg';
  
  if (imageUrl.startsWith('http')) {
    // 外部 URL，需要下载
    const response = await fetch(imageUrl);
    if (!response.ok) {
      throw new Error(`下载图片失败: ${response.status}`);
    }
    imageBlob = await response.blob();
    // 从 URL 提取文件名
    const urlParts = imageUrl.split('/');
    imageName = urlParts[urlParts.length - 1] || 'image.jpg';
    // 确保有扩展名
    if (!imageName.includes('.')) {
      imageName += '.jpg';
    }
  } else {
    // base64 或其他格式
    const response = await fetch(imageUrl);
    imageBlob = await response.blob();
  }
  
  // 2. 获取知乎图片上传 token
  const getTokenResponse = await fetch('https://api.zhihu.com/images', {
    method: 'POST',
    headers: {
      ...headers,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      image_hash: generateUUID().replace(/-/g, ''),
      source: 'article'
    })
  });
  
  if (!getTokenResponse.ok) {
    throw new Error(`获取上传 token 失败: ${getTokenResponse.status}`);
  }
  
  const tokenData = await getTokenResponse.json();
  console.log('获取上传 token 成功:', tokenData.upload_file?.image_id);
  
  // 3. 上传到阿里云 OSS
  const uploadToken = tokenData.upload_token;
  const objectKey = tokenData.upload_file.object_key;
  
  // 构建阿里云 OSS 上传表单
  const formData = new FormData();
  formData.append('key', objectKey);
  formData.append('policy', uploadToken.access_token);
  formData.append('OSSAccessKeyId', uploadToken.access_key);
  formData.append('success_action_status', '200');
  formData.append('x-oss-security-token', uploadToken.access_token);
  formData.append('file', imageBlob, imageName);
  
  const uploadResponse = await fetch('https://zhihu-pics-upload.zhimg.com/', {
    method: 'POST',
    body: formData
  });
  
  if (!uploadResponse.ok) {
    throw new Error(`上传图片到 OSS 失败: ${uploadResponse.status}`);
  }
  
  // 4. 返回知乎图片 URL
  const zhihuImageUrl = `https://pic1.zhimg.com/${objectKey}.jpg`;
  console.log('图片上传成功:', zhihuImageUrl);
  
  return zhihuImageUrl;
}

// 简单的 HTML 转 Markdown 函数
function htmlToMarkdown(html) {
  if (!html) return '';
  
  let markdown = html;
  
  // 处理标题
  markdown = markdown.replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n\n');
  markdown = markdown.replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n\n');
  markdown = markdown.replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n\n');
  markdown = markdown.replace(/<h4[^>]*>(.*?)<\/h4>/gi, '#### $1\n\n');
  markdown = markdown.replace(/<h5[^>]*>(.*?)<\/h5>/gi, '##### $1\n\n');
  markdown = markdown.replace(/<h6[^>]*>(.*?)<\/h6>/gi, '###### $1\n\n');
  
  // 处理粗体
  markdown = markdown.replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**');
  markdown = markdown.replace(/<b[^>]*>(.*?)<\/b>/gi, '**$1**');
  
  // 处理斜体
  markdown = markdown.replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*');
  markdown = markdown.replace(/<i[^>]*>(.*?)<\/i>/gi, '*$1*');
  
  // 处理删除线
  markdown = markdown.replace(/<del[^>]*>(.*?)<\/del>/gi, '~~$1~~');
  markdown = markdown.replace(/<s[^>]*>(.*?)<\/s>/gi, '~~$1~~');
  
  // 处理链接
  markdown = markdown.replace(/<a[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gi, '[$2]($1)');
  
  // 处理图片
  markdown = markdown.replace(/<img[^>]*src="([^"]*)"[^>]*alt="([^"]*)"[^>]*\/?>/gi, '![$2]($1)');
  markdown = markdown.replace(/<img[^>]*alt="([^"]*)"[^>]*src="([^"]*)"[^>]*\/?>/gi, '![$1]($2)');
  markdown = markdown.replace(/<img[^>]*src="([^"]*)"[^>]*\/?>/gi, '![]($1)');
  
  // 处理代码块
  markdown = markdown.replace(/<pre[^>]*><code[^>]*>(.*?)<\/code><\/pre>/gis, '```\n$1\n```\n');
  markdown = markdown.replace(/<code[^>]*>(.*?)<\/code>/gi, '`$1`');
  
  // 处理段落
  markdown = markdown.replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n\n');
  
  // 处理换行
  markdown = markdown.replace(/<br\s*\/?>/gi, '\n');
  
  // 处理列表
  markdown = markdown.replace(/<ul[^>]*>(.*?)<\/ul>/gis, '$1\n');
  markdown = markdown.replace(/<ol[^>]*>(.*?)<\/ol>/gis, '$1\n');
  markdown = markdown.replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n');
  
  // 处理引用
  markdown = markdown.replace(/<blockquote[^>]*>(.*?)<\/blockquote>/gis, '\n> $1\n\n');
  
  // 处理水平线
  markdown = markdown.replace(/<hr\s*\/?>/gi, '\n---\n\n');
  
  // 移除所有其他 HTML 标签
  markdown = markdown.replace(/<[^>]+>/g, '');
  
  // 解码 HTML 实体
  markdown = markdown.replace(/&nbsp;/g, ' ');
  markdown = markdown.replace(/&amp;/g, '&');
  markdown = markdown.replace(/&lt;/g, '<');
  markdown = markdown.replace(/&gt;/g, '>');
  markdown = markdown.replace(/&quot;/g, '"');
  markdown = markdown.replace(/&#39;/g, "'");
  
  // 清理多余的空行
  markdown = markdown.replace(/\n{3,}/g, '\n\n');
  markdown = markdown.trim();
  
  return markdown;
}

// ============ 掘金相关常量 ============
const JUEJIN_IMAGEX_AID = '2608';
const JUEJIN_IMAGEX_SERVICE_ID = '73owjymdk6';

// 生成 UUID (用于 ImageX API)
function generateJuejinUUID() {
  return 'xxxxxxxxxxxxxxxx'.replace(/x/g, () => 
    Math.floor(Math.random() * 16).toString(16)
  ) + Date.now().toString();
}

// 获取掘金 CSRF Token
async function getJuejinCsrfToken(cookies) {
  const response = await fetch('https://api.juejin.cn/user_api/v1/sys/token', {
    method: 'HEAD',
    headers: {
      'Cookie': cookies,
      'x-secsdk-csrf-request': '1',
      'x-secsdk-csrf-version': '1.2.10',
    }
  });
  
  const wareToken = response.headers.get('x-ware-csrf-token');
  if (!wareToken) {
    throw new Error('无法获取 CSRF Token');
  }
  
  const parts = wareToken.split(',');
  if (parts.length < 2) {
    throw new Error('CSRF Token 格式无效');
  }
  
  return parts[1];
}

// 获取掘金推荐标签
async function getJuejinTags(keyword, cookies, csrfToken) {
  console.log('获取掘金标签, 关键词:', keyword);
  
  try {
    const response = await fetch('https://api.juejin.cn/tag_api/v1/query_tag_list', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookies,
        'x-secsdk-csrf-token': csrfToken,
        'Referer': 'https://juejin.cn/editor',
        'Origin': 'https://juejin.cn',
      },
      body: JSON.stringify({
        cursor: '0',
        key_word: keyword || '',
        limit: 10,
        sort_type: 1
      })
    });
    
    const data = await response.json();
    console.log('掘金标签响应:', data);
    
    if (data.err_no !== 0) {
      console.warn('获取标签失败:', data.err_msg);
      return [];
    }
    
    return data.data || [];
  } catch (error) {
    console.error('获取掘金标签失败:', error);
    return [];
  }
}

// 发布文章到掘金 - 完整版
async function publishToJuejin(article, cookies, draftOnly = false) {
  console.log('========== 开始' + (draftOnly ? '保存草稿到' : '发布到') + '掘金 ==========');
  console.log('文章标题:', article.title);
  console.log('文章内容长度:', article.content?.length);
  console.log('仅保存草稿:', draftOnly);
  
  let csrfToken = null;
  
  try {
    // 1. 获取 CSRF Token
    console.log('步骤1: 获取 CSRF Token...');
    csrfToken = await getJuejinCsrfToken(cookies);
    console.log('CSRF Token 获取成功');
    
    // 2. 获取用户信息
    console.log('步骤2: 获取用户信息...');
    const userResponse = await fetch('https://api.juejin.cn/user_api/v1/user/get', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'x-secsdk-csrf-token': csrfToken,
        'Referer': 'https://juejin.cn/',
      }
    });
    
    const userData = await userResponse.json();
    console.log('用户信息响应:', userData);
    
    if (userData.err_no !== 0 || !userData.data?.user_id) {
      throw new Error('未登录掘金，请先登录');
    }
    
    const userId = userData.data.user_id;
    console.log('用户ID:', userId);
    
    // 3. 清理内容
    console.log('步骤3: 清理内容...');
    let content = article.content || '';
    
    // 如果是 HTML，转换为 Markdown
    if (content.includes('<') && content.includes('>')) {
      console.log('检测到 HTML 内容，尝试转换为 Markdown...');
      content = htmlToMarkdown(content);
      console.log('转换后的 Markdown 长度:', content.length);
    }
    
    // 4. 获取推荐标签
    console.log('步骤4: 获取推荐标签...');
    let tagIds = [];
    try {
      const tags = await getJuejinTags(article.title, cookies, csrfToken);
      if (tags && tags.length > 0) {
        // 取前3个标签
        tagIds = tags.slice(0, 3).map(tag => tag.tag_id);
        console.log('获取到的标签IDs:', tagIds);
      }
    } catch (tagError) {
      console.warn('获取标签失败，使用空标签:', tagError.message);
    }
    
    // 5. 创建草稿
    console.log('步骤5: 创建草稿...');
    const draftResponse = await fetch('https://api.juejin.cn/content_api/v1/article_draft/create', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookies,
        'x-secsdk-csrf-token': csrfToken,
        'Referer': 'https://juejin.cn/editor',
        'Origin': 'https://juejin.cn',
      },
      body: JSON.stringify({
        brief_content: content.substring(0, 100),
        category_id: '6809637769959178254',  // 后端分类
        cover_image: article.coverImage || '',
        edit_type: 10,
        html_content: 'deprecated',
        link_url: '',
        mark_content: content,
        tag_ids: tagIds,
        title: article.title,
      })
    });
    
    const draftData = await draftResponse.json();
    console.log('创建草稿响应:', draftData);
    
    if (draftData.err_no !== 0 || !draftData.data?.id) {
      throw new Error(draftData.err_msg || '创建草稿失败');
    }
    
    const draftId = draftData.data.id;
    console.log('草稿ID:', draftId);
    
    // 6. 更新草稿（确保内容完整）
    console.log('步骤6: 更新草稿...');
    const updateResponse = await fetch('https://api.juejin.cn/content_api/v1/article_draft/update', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookies,
        'x-secsdk-csrf-token': csrfToken,
        'Referer': 'https://juejin.cn/editor',
        'Origin': 'https://juejin.cn',
      },
      body: JSON.stringify({
        id: draftId,
        category_id: '6809637769959178254',
        tag_ids: tagIds,
        link_url: '',
        cover_image: article.coverImage || '',
        title: article.title,
        brief_content: content.substring(0, 100),
        edit_type: 10,
        html_content: 'deprecated',
        mark_content: content,
      })
    });
    
    const updateData = await updateResponse.json();
    console.log('更新草稿响应:', updateData);
    
    if (updateData.err_no !== 0) {
      console.warn('更新草稿失败:', updateData.err_msg);
      // 继续尝试发布，不中断流程
    }

    // 如果仅保存草稿，则跳过发布步骤
    if (draftOnly) {
      console.log('========== 掘金草稿保存成功 ==========');
      return {
        success: true,
        url: `https://juejin.cn/editor/drafts/${draftId}`,
        postId: draftId,
        message: '掘金草稿保存成功',
        draftOnly: true
      };
    }

    // 7. 发布文章
    console.log('步骤7: 发布文章...');
    const publishResponse = await fetch('https://api.juejin.cn/content_api/v1/article/publish', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookies,
        'x-secsdk-csrf-token': csrfToken,
        'Referer': 'https://juejin.cn/editor',
        'Origin': 'https://juejin.cn',
      },
      body: JSON.stringify({
        draft_id: draftId,
        sync_to_org: false,
        column_ids: [],
        theme_ids: []
      })
    });

    const publishData = await publishResponse.json();
    console.log('发布响应:', publishData);

    if (publishData.err_no !== 0) {
      throw new Error(publishData.err_msg || '发布失败');
    }

    const articleId = publishData.data?.article_id;
    console.log('文章ID:', articleId);
    console.log('========== 掘金发布成功 ==========');

    return {
      success: true,
      url: articleId ? `https://juejin.cn/post/${articleId}` : `https://juejin.cn/editor/drafts/${draftId}`,
      postId: articleId || draftId,
      message: '掘金文章发布成功',
      draftOnly: false
    };
  } catch (error) {
    console.error('========== 掘金发布失败 ==========');
    console.error('错误信息:', error.message);
    return { success: false, error: error.message };
  }
}

// 发布文章到 CSDN
async function publishToCsdn(article, cookies, draftOnly = false) {
  console.log('========== 开始' + (draftOnly ? '保存草稿到' : '发布到') + 'CSDN ==========');
  console.log('文章标题:', article.title);
  console.log('文章内容长度:', article.content?.length);
  console.log('Cookie长度:', cookies?.length);
  console.log('仅保存草稿:', draftOnly);

  try {
    // 1. 获取用户信息（使用带签名的 API）
    console.log('步骤1: 获取用户信息...');
    const userInfoPath = '/blog-console-api/v3/editor/getBaseInfo';
    const userSign = await generateCSDNSignature(userInfoPath, 'GET');
    
    const userResponse = await fetch(`https://bizapi.csdn.net${userInfoPath}`, {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': '*/*',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://editor.csdn.net/',
        'x-ca-key': CSDN_API_KEY,
        'x-ca-nonce': userSign.nonce,
        'x-ca-signature': userSign.signature,
        'x-ca-signature-headers': 'x-ca-key,x-ca-nonce'
      }
    });

    console.log('用户信息响应状态:', userResponse.status);

    const userData = await userResponse.json();
    console.log('用户信息:', userData);

    if (userData.code !== 200 || !userData.data?.name) {
      throw new Error('未登录CSDN，请先登录');
    }

    // 2. 处理内容格式和标签
    console.log('步骤2: 处理内容格式...');
    let content = article.content || '';
    // 将 Markdown 转换为 HTML 富文本格式
    const htmlContent = markdownToHtml(content);
    console.log('处理后的内容长度:', htmlContent.length);
    
    // 3. 获取 CSDN 推荐标签
    console.log('步骤3: 获取推荐标签...');
    let tagsStr = 'golang'; // 默认标签
    try {
      tagsStr = await getCSDNRecommendTags(article.title, article.content, cookies);
      console.log('获取到的推荐标签:', tagsStr);
    } catch (tagError) {
      console.warn('获取推荐标签失败，使用默认标签:', tagError.message);
      // 如果文章有标签，使用文章的标签
      if (article.tags) {
        if (Array.isArray(article.tags)) {
          tagsStr = article.tags.join(',');
        } else if (typeof article.tags === 'string') {
          tagsStr = article.tags;
        }
      }
    }

    // 4. 使用 CSDN 新版 API 发布文章
    console.log('步骤3: 发布文章...');
    
    // 构建请求体（根据成功的抓包数据）
    const requestBody = {
      id: '',  // 空字符串表示新建文章
      title: article.title,
      description: '',
      authorized_status: false,
      categories: '',
      content: htmlContent,
      cover_images: [],
      cover_type: 1,
      creator_activity_id: '',
      is_new: 1,
      level: '0',
      markdowncontent: article.content,
      not_auto_saved: '1',
      original_link: '',
      pubStatus: draftOnly ? 'draft' : 'publish',  // 草稿或发布
      readType: 'public',
      resource_id: '',
      resource_url: '',
      source: 'pc_mdeditor',
      status: draftOnly ? 2 : 0,  // 2=草稿, 0=发布
      sync_git_code: 0,
      tags: article.tags || 'golang',
      title_id: article.title,
      type: 'original',
      vote_id: 0
    };
    
    console.log('发布请求体:', JSON.stringify(requestBody, null, 2));

    // 生成签名
    const apiPath = '/blog-console-api/v3/mdeditor/saveArticle';
    const { nonce, signature } = await generateCSDNSignature(apiPath, 'POST');
    
    // 构建完整请求头
    const requestHeaders = {
      'Content-Type': 'application/json',
      'Cookie': cookies,
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': '*/*',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'Referer': 'https://editor.csdn.net/',
      'Origin': 'https://editor.csdn.net',
      'x-ca-key': CSDN_API_KEY,
      'x-ca-nonce': nonce,
      'x-ca-signature': signature,
      'x-ca-signature-headers': 'x-ca-key,x-ca-nonce'
    };
    
    console.log('请求头:', requestHeaders);

    const publishResponse = await fetch('https://bizapi.csdn.net/blog-console-api/v3/mdeditor/saveArticle', {
      method: 'POST',
      headers: requestHeaders,
      body: JSON.stringify(requestBody)
    });

    console.log('发布文章响应状态:', publishResponse.status);

    const responseText = await publishResponse.text();
    console.log('发布文章原始响应:', responseText.substring(0, 500));

    let publishData;
    try {
      publishData = JSON.parse(responseText);
    } catch (e) {
      console.error('解析响应失败:', responseText);
      throw new Error(`发布文章失败: 服务器返回非JSON数据`);
    }

    console.log('发布响应数据:', publishData);

    if (publishData.code !== 200) {
      throw new Error(publishData.message || '发布文章失败');
    }

    const articleId = publishData.data?.id || publishData.data?.article_id;
    console.log('文章ID:', articleId);
    
    // 4. 保存历史版本
    if (articleId) {
      console.log('步骤4: 保存历史版本...');
      try {
        const historyPath = '/blog/phoenix/console/v1/history-version/save';
        const historySign = await generateCSDNSignature(historyPath, 'POST');
        
        const historyBody = {
          articleId: articleId,
          title: article.title,
          content: article.content,
          type: 3  // 历史版本类型
        };
        
        const historyResponse = await fetch('https://bizapi.csdn.net' + historyPath, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Cookie': cookies,
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': '*/*',
            'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
            'Referer': 'https://editor.csdn.net/',
            'Origin': 'https://editor.csdn.net',
            'x-ca-key': CSDN_API_KEY,
            'x-ca-nonce': historySign.nonce,
            'x-ca-signature': historySign.signature,
            'x-ca-signature-headers': 'x-ca-key,x-ca-nonce'
          },
          body: JSON.stringify(historyBody)
        });
        
        console.log('保存历史版本响应状态:', historyResponse.status);
        
        if (historyResponse.ok) {
          console.log('历史版本保存成功');
        } else {
          console.warn('历史版本保存失败，但不影响文章发布');
        }
      } catch (historyError) {
        console.warn('保存历史版本出错:', historyError.message);
        // 历史版本保存失败不影响主流程
      }
    }
    
    console.log('========== CSDN' + (draftOnly ? '草稿保存' : '发布') + '成功 ==========');

    return {
      success: true,
      url: articleId ? `https://blog.csdn.net/article/details/${articleId}` : 'https://mp.csdn.net/mp_blog/manage/article',
      postId: articleId,
      message: draftOnly ? 'CSDN草稿保存成功' : 'CSDN文章发布成功',
      draftOnly: draftOnly
    };
  } catch (error) {
    console.error('========== CSDN发布失败 ==========');
    console.error('错误信息:', error.message);
    console.error('错误堆栈:', error.stack);
    return { success: false, error: error.message };
  }
}

// CSDN API 配置
const CSDN_API_KEY = '203803574';
const CSDN_API_SECRET = '9znpamsyl2c7cdrr9sas0le9vbc3r6ba';

// 生成 CSDN API 签名（阿里云 API 网关签名）
async function generateCSDNSignature(apiPath, method = 'POST') {
  const nonce = generateUUID();
  
  // 签名格式: METHOD\nAccept\nContent-MD5\nContent-Type\n\nHeaders\nPath
  const signStr = method === 'GET'
    ? `GET\n*/*\n\n\n\nx-ca-key:${CSDN_API_KEY}\nx-ca-nonce:${nonce}\n${apiPath}`
    : `POST\n*/*\n\napplication/json\n\nx-ca-key:${CSDN_API_KEY}\nx-ca-nonce:${nonce}\n${apiPath}`;
  
  console.log('签名字符串:', JSON.stringify(signStr));
  
  const signature = await hmacSha256Base64(signStr, CSDN_API_SECRET);
  
  return {
    nonce,
    signature
  };
}

// HMAC-SHA256 签名并返回 Base64
async function hmacSha256Base64(message, secret) {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(secret);
  const messageData = encoder.encode(message);
  
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  
  const signature = await crypto.subtle.sign('HMAC', cryptoKey, messageData);
  
  // 转换为 Base64
  const bytes = new Uint8Array(signature);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// 获取 CSDN 推荐标签
async function getCSDNRecommendTags(title, content, cookies) {
  const apiPath = '/blog/phoenix/console/v1/tag/get-recommend-tags';
  const { nonce, signature } = await generateCSDNSignature(apiPath, 'POST');
  
  // 准备请求体
  const requestBody = {
    title: title,
    content: `tags: \n- ${title}\n`,
    type: 2
  };
  
  console.log('获取推荐标签请求体:', JSON.stringify(requestBody));
  
  const response = await fetch('https://bizapi.csdn.net' + apiPath, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': cookies,
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': '*/*',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'Referer': 'https://editor.csdn.net/',
      'Origin': 'https://editor.csdn.net',
      'x-ca-key': CSDN_API_KEY,
      'x-ca-nonce': nonce,
      'x-ca-signature': signature,
      'x-ca-signature-headers': 'x-ca-key,x-ca-nonce'
    },
    body: JSON.stringify(requestBody)
  });
  
  if (!response.ok) {
    throw new Error(`获取推荐标签失败: ${response.status}`);
  }
  
  const data = await response.json();
  console.log('推荐标签响应:', data);
  
  if (data.code !== 200 || !data.data?.list) {
    throw new Error('获取推荐标签失败');
  }

  // 从返回的标签列表中提取标签名
  const tags = data.data.list;
  if (tags.length === 0) {
    return 'golang';
  }
  
  // 取前5个标签
  const selectedTags = tags.slice(0, 5).map(tag => tag.name || tag);
  return selectedTags.join(',');
}

// Markdown 转 HTML（CSDN 富文本格式）
function markdownToHtml(markdown) {
  if (!markdown) return '';
  
  let html = markdown
    // 代码块
    .replace(/```(\w+)?\n([\s\S]*?)```/g, '<pre><code class="language-$1">$2</code></pre>')
    // 行内代码
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    // 标题
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    // 粗体
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    // 斜体
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    // 无序列表
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    // 有序列表
    .replace(/^\d+\. (.+)$/gm, '<li>$1</li>')
    // 链接
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
    // 图片
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" />')
    // 引用
    .replace(/^> (.+)$/gm, '<blockquote>$1</blockquote>')
    // 分割线
    .replace(/^---$/gm, '<hr>');
  
  // 将段落包裹在 <p> 标签中
  const paragraphs = html.split('\n\n');
  html = paragraphs.map(p => {
    p = p.trim();
    if (!p) return '';
    // 如果已经是HTML标签，不再包裹
    if (p.startsWith('<') && (p.endsWith('>') || p.endsWith('</p>') || p.endsWith('</h1>') || p.endsWith('</h2>') || p.endsWith('</h3>') || p.endsWith('</pre>') || p.endsWith('</blockquote>') || p.endsWith('</li>'))) {
      return p;
    }
    return `<p>${p}</p>`;
  }).join('');
  
  return html;
}

// 发布文章到简书
async function publishToJianshu(article, cookies, draftOnly = false) {
  console.log('========== 开始' + (draftOnly ? '保存草稿到' : '发布到') + '简书 ==========');
  console.log('文章标题:', article.title);
  console.log('文章内容长度:', article.content?.length);
  console.log('Cookie长度:', cookies?.length);
  console.log('仅保存草稿:', draftOnly);

  try {
    // 1. 获取用户信息
    console.log('步骤1: 获取用户信息...');
    const userResponse = await fetch('https://www.jianshu.com/settings/basic', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://www.jianshu.com/'
      }
    });

    console.log('用户信息响应状态:', userResponse.status);

    if (!userResponse.ok) {
      throw new Error('获取用户信息失败，请检查登录状态');
    }

    const userHtml = await userResponse.text();

    // 解析用户名
    const usernameMatch = userHtml.match(/<input[^>]*name="user\[nickname\]"[^>]*value="([^"]+)"/);
    if (!usernameMatch) {
      throw new Error('未登录简书，请先登录');
    }

    const username = usernameMatch[1];
    console.log('用户名:', username);

    // 2. 处理内容格式
    console.log('步骤2: 处理内容格式...');
    let content = article.content || '';
    // 将换行符转换为HTML段落
    content = content.split('\n').map(p => p.trim() ? `<p>${p}</p>` : '').join('');
    console.log('处理后的内容长度:', content.length);

    // 3. 创建草稿
    console.log('步骤3: 创建草稿...');
    const draftResponse = await fetch('https://www.jianshu.com/author/notes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://www.jianshu.com/writer#/',
        'Origin': 'https://www.jianshu.com'
      },
      body: JSON.stringify({
        title: article.title,
        content: content,
        at_bottom: false,
        autosave_control: 1
      })
    });

    console.log('创建草稿响应状态:', draftResponse.status);

    const draftData = await draftResponse.json();
    console.log('草稿响应数据:', draftData);

    if (!draftData.id) {
      throw new Error('创建草稿失败');
    }

    const draftId = draftData.id;
    console.log('草稿ID:', draftId);
    console.log('========== 简书发布成功 ==========');

    return {
      success: true,
      url: `https://www.jianshu.com/writer#/drafts/${draftId}/edit`,
      postId: draftId,
      message: '简书草稿创建成功'
    };
  } catch (error) {
    console.error('========== 简书发布失败 ==========');
    console.error('错误信息:', error.message);
    console.error('错误堆栈:', error.stack);
    return { success: false, error: error.message };
  }
}

// 发布文章到头条号
async function publishToToutiao(article, cookies, draftOnly = false) {
  console.log('========== 开始' + (draftOnly ? '保存草稿到' : '发布到') + '头条号 ==========');
  console.log('仅保存草稿:', draftOnly);
  try {
    // 1. 处理内容格式
    let content = article.content || '';
    // 将换行符转换为HTML段落
    content = content.split('\n').map(p => p.trim() ? `<p>${p}</p>` : '').join('');
    
    // 2. 构建请求参数
    const extra = JSON.stringify({
      content_source: 100000000402,
      content_word_cnt: content.length,
      is_multi_title: 0,
      sub_titles: [],
      gd_ext: {
        entrance: '',
        from_page: 'publisher_mp',
        enter_from: 'PC',
        device_platform: 'mp',
        is_message: 0,
      },
    });

    const titleId = `${Date.now()}_${Math.random().toString().slice(2, 18)}`;

    // 3. 构建表单数据
    const formData = new URLSearchParams();
    formData.append('pgc_id', '0');
    formData.append('source', '29');
    formData.append('extra', extra);
    formData.append('content', content);
    formData.append('title', article.title);
    formData.append('search_creation_info', JSON.stringify({ searchTopOne: 0, abstract: '', clue_id: '' }));
    formData.append('title_id', titleId);
    formData.append('mp_editor_stat', '{}');
    formData.append('is_refute_rumor', '0');
    formData.append('save', '0');
    formData.append('timer_status', '0');
    formData.append('timer_time', '');
    formData.append('educluecard', '');
    formData.append('draft_form_data', JSON.stringify({ coverType: 3 }));
    formData.append('pgc_feed_covers', '[]');
    formData.append('article_ad_type', '3');
    formData.append('is_fans_article', '0');
    formData.append('govern_forward', '0');
    formData.append('praise', '0');
    formData.append('disable_praise', '0');
    formData.append('tree_plan_article', '0');
    formData.append('activity_tag', '0');
    formData.append('trends_writing_tag', '0');
    formData.append('claim_exclusive', '0');

    // 4. 发送发布请求
    const response = await fetch('https://mp.toutiao.com/mp/agw/article/publish?source=mp&type=article&aid=1231', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': 'https://mp.toutiao.com/profile_v4/graphic/publish'
      },
      body: formData.toString()
    });

    const data = await response.json();

    if (data.err_no !== 0 || !data.data?.pgc_id) {
      throw new Error(data.message || '发布失败');
    }

    const draftId = data.data.pgc_id;
    const draftUrl = `https://mp.toutiao.com/profile_v4/graphic/publish?pgc_id=${draftId}`;

    return {
      success: true,
      url: draftUrl,
      postId: draftId,
      message: '头条号草稿创建成功'
    };
  } catch (error) {
    console.error('发布到头条号失败:', error);
    return { success: false, error: error.message };
  }
}

// 发布文章到微信公众号
async function publishToWeixin(article, cookies, draftOnly = false) {
  console.log('========== 开始' + (draftOnly ? '保存草稿到' : '发布到') + '微信公众号 ==========');
  console.log('仅保存草稿:', draftOnly);
  try {
    // 1. 获取必要的 token 和参数
    const initResponse = await fetch('https://mp.weixin.qq.com/', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });

    const html = await initResponse.text();
    
    // 提取 token
    const tokenMatch = html.match(/data:\s*\{[\s\S]*?t:\s*["']([^"']+)["']/);
    if (!tokenMatch) {
      throw new Error('无法获取微信 token，请检查登录状态');
    }
    const token = tokenMatch[1];

    // 提取其他必要参数
    const ticketMatch = html.match(/ticket:\s*["']([^"']+)["']/);
    const userNameMatch = html.match(/user_name:\s*["']([^"']+)["']/);
    const timeMatch = html.match(/time:\s*["'](\d+)["']/);
    
    const ticket = ticketMatch ? ticketMatch[1] : '';
    const userName = userNameMatch ? userNameMatch[1] : '';
    const svrTime = timeMatch ? timeMatch[1] : String(Math.floor(Date.now() / 1000));

    // 2. 处理内容
    let content = article.content || '';
    // 将换行符转换为HTML段落
    content = content.split('\n').map(p => p.trim() ? `<p>${p}</p>` : '').join('');

    // 3. 构建表单数据
    const formData = new URLSearchParams({
      token: token,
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

    // 4. 发送发布请求
    const response = await fetch(`https://mp.weixin.qq.com/cgi-bin/operate_appmsg?t=ajax-response&sub=create&type=77&token=${token}&lang=zh_CN`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': `https://mp.weixin.qq.com/cgi-bin/appmsg?t=media/appmsg_edit&action=edit&type=77&isMul=1&isNew=1&share=1&lang=zh_CN&token=${token}`
      },
      body: formData.toString()
    });

    const data = await response.json();

    if (!data.appMsgId) {
      const errMsg = data.base_resp?.err_msg || '发布失败';
      throw new Error(errMsg);
    }

    const draftUrl = `https://mp.weixin.qq.com/cgi-bin/appmsg?t=media/appmsg_edit&action=edit&type=77&appmsgid=${data.appMsgId}&token=${token}&lang=zh_CN`;

    console.log('========== 微信公众号草稿保存成功 ==========');

    return {
      success: true,
      url: draftUrl,
      postId: data.appMsgId,
      message: '微信公众号草稿保存成功',
      draftOnly: true
    };
  } catch (error) {
    console.error('发布到微信公众号失败:', error);
    return { success: false, error: error.message };
  }
}

// 发布文章到微博
async function publishToWeibo(article, cookies, draftOnly = false) {
  console.log('========== 开始' + (draftOnly ? '保存草稿到' : '发布到') + '微博 ==========');
  console.log('仅保存草稿:', draftOnly);
  try {
    // 1. 获取用户配置
    const configResponse = await fetch('https://card.weibo.com/article/v5/editor', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });

    const html = await configResponse.text();
    const configMatch = html.match(/config:\s*JSON\.parse\('(.+?)'\)/);
    
    if (!configMatch) {
      throw new Error('无法获取微博配置，请检查登录状态');
    }

    const configJson = configMatch[1].replace(/\\'/g, "'").replace(/\\\\/g, '\\');
    const config = JSON.parse(configJson);
    
    if (!config.uid) {
      throw new Error('未登录微博');
    }

    const uid = config.uid;

    // 2. 生成请求ID
    const generateReqId = () => {
      const input = `${uid}&${Date.now()}`;
      const base64 = btoa(input)
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
      let reqIdResult = base64;
      while (reqIdResult.length < 43) {
        reqIdResult += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      return reqIdResult.slice(0, 43);
    };

    // 3. 创建草稿
    const createReqId = generateReqId();
    const createResponse = await fetch(`https://card.weibo.com/article/v5/aj/editor/draft/create?uid=${uid}&_rid=${createReqId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': 'https://card.weibo.com/article/v5/editor',
        'SN-REQID': createReqId
      },
      body: new URLSearchParams({})
    });

    const createData = await createResponse.json();
    if (createData.code !== 100000 || !createData.data?.id) {
      throw new Error(createData.msg || '创建草稿失败');
    }

    const postId = createData.data.id;

    // 4. 处理内容
    let content = article.content || '';
    // 将换行符转换为HTML段落
    content = content.split('\n').map(p => p.trim() ? `<p>${p}</p>` : '').join('');

    // 5. 保存草稿
    const saveReqId = generateReqId();
    const saveResponse = await fetch(`https://card.weibo.com/article/v5/aj/editor/draft/save?uid=${uid}&id=${postId}&_rid=${saveReqId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': 'https://card.weibo.com/article/v5/editor',
        'SN-REQID': saveReqId
      },
      body: new URLSearchParams({
        id: postId,
        title: article.title,
        subtitle: '',
        type: '',
        status: '0',
        publish_at: '',
        error_msg: '',
        error_code: '0',
        collection: '[]',
        free_content: '',
        content: content,
        cover: '',
        summary: '',
        writer: '',
        extra: 'null',
        is_word: '0',
        article_recommend: '[]',
        follow_to_read: '1',
        isreward: '1',
        pay_setting: '{"ispay":0,"isvclub":0}',
        source: '0',
        action: '1',
        content_type: '0',
        save: '1',
      })
    });

    const saveData = await saveResponse.json();
    const saveCode = String(saveData.code);
    
    if (saveCode !== '100000') {
      throw new Error(saveData.msg || `保存失败 (错误码: ${saveCode})`);
    }

    const draftUrl = `https://card.weibo.com/article/v5/editor#/draft/${postId}`;

    return {
      success: true,
      url: draftUrl,
      postId: postId,
      message: '微博草稿创建成功'
    };
  } catch (error) {
    console.error('发布到微博失败:', error);
    return { success: false, error: error.message };
  }
}

// 发布文章到B站专栏
async function publishToBilibili(article, cookies, draftOnly = false) {
  console.log('========== 开始' + (draftOnly ? '保存草稿到' : '发布到') + 'B站专栏 ==========');
  console.log('仅保存草稿:', draftOnly);
  try {
    // 1. 获取CSRF token
    const cookiesArray = cookies.split('; ');
    let csrf = '';
    for (const cookie of cookiesArray) {
      if (cookie.startsWith('bili_jct=')) {
        csrf = cookie.split('=')[1];
        break;
      }
    }

    if (!csrf) {
      throw new Error('无法获取B站CSRF token，请检查登录状态');
    }

    // 2. 处理内容
    let content = article.content || '';
    // 将换行符转换为HTML段落
    content = content.split('\n').map(p => p.trim() ? `<p>${p}</p>` : '').join('');

    // 3. 构建表单数据
    const formData = new URLSearchParams({
      tid: '4',  // 专栏分类
      title: article.title,
      content: content,
      csrf: csrf,
      save: '0',
      pgc_id: '0',
    });

    // 4. 发送发布请求
    const response = await fetch('https://api.bilibili.com/x/article/creative/draft/addupdate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': 'https://member.bilibili.com/platform/upload/text'
      },
      body: formData.toString()
    });

    const data = await response.json();

    if (data.code !== 0 || !data.data?.aid) {
      throw new Error(data.message || '保存草稿失败');
    }

    const draftUrl = `https://member.bilibili.com/platform/upload/text/edit?aid=${data.data.aid}`;

    console.log('========== B站专栏草稿保存成功 ==========');

    return {
      success: true,
      url: draftUrl,
      postId: String(data.data.aid),
      message: 'B站专栏草稿保存成功',
      draftOnly: true
    };
  } catch (error) {
    console.error('发布到B站专栏失败:', error);
    return { success: false, error: error.message };
  }
}

// 发布文章到百度百家号
async function publishToBaijiahao(article, cookies, draftOnly = false) {
  console.log('========== 开始' + (draftOnly ? '保存草稿到' : '发布到') + '百度百家号 ==========');
  console.log('文章标题:', article.title);
  console.log('文章内容长度:', article.content?.length);
  console.log('Cookie长度:', cookies?.length);
  console.log('仅保存草稿:', draftOnly);

  try {
    // 1. 获取用户信息
    console.log('步骤1: 获取用户信息...');
    const userResponse = await fetch('https://baijiahao.baidu.com/builder/app/appinfo?_=' + Date.now(), {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://baijiahao.baidu.com/'
      }
    });

    console.log('用户信息响应状态:', userResponse.status);

    if (!userResponse.ok) {
      throw new Error('获取用户信息失败，请检查登录状态');
    }

    const userData = await userResponse.json();
    console.log('用户信息:', userData);

    if (userData.errmsg !== 'success' || !userData.data?.user) {
      throw new Error('未登录百度百家号，请先登录');
    }

    // 2. 获取 auth token
    console.log('步骤2: 获取 auth token...');
    const tokenResponse = await fetch('https://baijiahao.baidu.com/builder/rc/edit', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://baijiahao.baidu.com/'
      }
    });

    const tokenHtml = await tokenResponse.text();
    const tokenMatch = tokenHtml.match(/window\.__BJH__INIT__AUTH__\s*=\s*['"]([^'"]+)['"]/);
    
    if (!tokenMatch) {
      throw new Error('获取 auth token 失败');
    }

    const authToken = tokenMatch[1];
    console.log('Auth token 已获取');

    // 3. 处理内容格式
    console.log('步骤3: 处理内容格式...');
    let content = article.content || '';
    // 将换行符转换为HTML段落
    content = content.split('\n').map(p => p.trim() ? `<p>${p}</p>` : '').join('');
    console.log('处理后的内容长度:', content.length);

    // 4. 创建草稿
    console.log('步骤4: 创建草稿...');
    const draftResponse = await fetch('https://baijiahao.baidu.com/pcui/article/save?callback=bjhdraft', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': '*/*',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://baijiahao.baidu.com/builder/rc/edit',
        'Origin': 'https://baijiahao.baidu.com',
        'token': authToken
      },
      body: new URLSearchParams({
        title: article.title,
        content: content,
        feed_cat: '1',
        len: String(content.length),
        activity_list: JSON.stringify([{ id: 408, is_checked: 0 }]),
        source_reprinted_allow: '0',
        original_status: '0',
        original_handler_status: '1',
        isBeautify: 'false',
        subtitle: '',
        bjhtopic_id: '',
        bjhtopic_info: '',
        type: 'news'
      }).toString()
    });

    console.log('创建草稿响应状态:', draftResponse.status);

    const draftText = await draftResponse.text();
    const jsonStr = draftText.replace(/^bjhdraft\(/, '').replace(/\)$/, '');
    const draftData = JSON.parse(jsonStr);
    console.log('草稿响应数据:', draftData);

    if (draftData.errmsg !== 'success' || !draftData.ret?.article_id) {
      throw new Error(draftData.errmsg || '创建草稿失败');
    }

    const draftId = draftData.ret.article_id;
    console.log('草稿ID:', draftId);
    console.log('========== 百度百家号发布成功 ==========');

    return {
      success: true,
      url: `https://baijiahao.baidu.com/builder/rc/edit?type=news&article_id=${draftId}`,
      postId: draftId,
      message: '百度百家号草稿创建成功'
    };
  } catch (error) {
    console.error('========== 百度百家号发布失败 ==========');
    console.error('错误信息:', error.message);
    console.error('错误堆栈:', error.stack);
    return { success: false, error: error.message };
  }
}

// 发布文章到51CTO
async function publishToCto51(article, cookies, draftOnly = false) {
  console.log('========== 开始' + (draftOnly ? '保存草稿到' : '发布到') + '51CTO ==========');
  console.log('文章标题:', article.title);
  console.log('文章内容长度:', article.content?.length);
  console.log('仅保存草稿:', draftOnly);
  console.log('Cookie长度:', cookies?.length);

  try {
    // 1. 获取用户信息和 CSRF token
    console.log('步骤1: 获取用户信息...');
    const userResponse = await fetch('https://blog.51cto.com/blogger/publish', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://blog.51cto.com/'
      }
    });

    console.log('用户信息响应状态:', userResponse.status);

    if (!userResponse.ok) {
      throw new Error('获取用户信息失败，请检查登录状态');
    }

    const userHtml = await userResponse.text();

    // 解析 CSRF token
    const csrfMatch = userHtml.match(/<meta\s+name="csrf-token"\s+content="([^"]+)"/);
    if (!csrfMatch) {
      throw new Error('未登录51CTO，请先登录');
    }

    const csrf = csrfMatch[1];
    console.log('CSRF token 已获取');

    // 2. 处理内容格式
    console.log('步骤2: 处理内容格式...');
    let content = article.content || '';
    console.log('处理后的内容长度:', content.length);

    // 3. 创建草稿
    console.log('步骤3: 创建草稿...');
    const draftResponse = await fetch('https://blog.51cto.com/blogger/draft', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/javascript, */*; q=0.01',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://blog.51cto.com/blogger/publish',
        'Origin': 'https://blog.51cto.com',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: new URLSearchParams({
        title: article.title,
        content: content,
        pid: '',
        cate_id: '',
        custom_id: '0',
        tag: '',
        abstract: '',
        banner_type: '0',
        blog_type: '1',
        copy_code: '1',
        is_hide: '0',
        top_time: '0',
        is_comment: '0',
        is_old: '2',
        blog_id: '',
        did: '',
        work_id: '',
        class_id: '',
        subjectId: '',
        import_type: '-1',
        invite_code: '',
        raffle: '',
        orig: '',
        _csrf: csrf
      }).toString()
    });

    console.log('创建草稿响应状态:', draftResponse.status);

    const draftData = await draftResponse.json();
    console.log('草稿响应数据:', draftData);

    if (draftData.status !== 1 || !draftData.data) {
      throw new Error(draftData.msg || '创建草稿失败');
    }

    const draftId = draftData.data.did;
    console.log('草稿ID:', draftId);
    console.log('========== 51CTO发布成功 ==========');

    return {
      success: true,
      url: `https://blog.51cto.com/blogger/draft/${draftId}`,
      postId: draftId,
      message: '51CTO草稿创建成功'
    };
  } catch (error) {
    console.error('========== 51CTO发布失败 ==========');
    console.error('错误信息:', error.message);
    console.error('错误堆栈:', error.stack);
    return { success: false, error: error.message };
  }
}

// 发布文章到豆瓣
async function publishToDouban(article, cookies) {
  console.log('========== 开始发布到豆瓣 ==========');
  console.log('文章标题:', article.title);
  console.log('文章内容长度:', article.content?.length);
  console.log('Cookie长度:', cookies?.length);

  try {
    // 1. 获取用户信息和表单数据
    console.log('步骤1: 获取用户信息...');
    const userResponse = await fetch('https://www.douban.com/note/create', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://www.douban.com/'
      }
    });

    console.log('用户信息响应状态:', userResponse.status);

    if (!userResponse.ok) {
      throw new Error('获取用户信息失败，请检查登录状态');
    }

    const userHtml = await userResponse.text();

    // 解析用户名
    const userNameMatch = userHtml.match(/_USER_NAME\s*=\s*['"]([^'"]+)['"]/);
    if (!userNameMatch) {
      throw new Error('未登录豆瓣，请先登录');
    }

    const username = userNameMatch[1];
    console.log('用户名:', username);

    // 解析 note_id 和 ck
    const noteIdMatch = userHtml.match(/name="note_id"\s+value="(\d+)"/);
    const ckMatch = userHtml.match(/name="ck"\s+value="([^"]+)"/);
    
    if (!noteIdMatch || !ckMatch) {
      throw new Error('获取表单数据失败');
    }

    const noteId = noteIdMatch[1];
    const ck = ckMatch[1];
    console.log('Note ID:', noteId);

    // 2. 处理内容格式
    console.log('步骤2: 处理内容格式...');
    let content = article.content || '';
    // 将换行符转换为HTML段落
    content = content.split('\n').map(p => p.trim() ? `<p>${p}</p>` : '').join('');
    console.log('处理后的内容长度:', content.length);

    // 3. 创建草稿
    console.log('步骤3: 创建草稿...');
    const draftResponse = await fetch('https://www.douban.com/j/note/autosave', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/javascript, */*; q=0.01',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://www.douban.com/note/create',
        'Origin': 'https://www.douban.com',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: new URLSearchParams({
        is_rich: '1',
        note_id: noteId,
        note_title: article.title,
        note_text: content,
        introduction: '',
        note_privacy: 'P',
        cannot_reply: '',
        author_tags: '',
        accept_donation: '',
        donation_notice: '',
        is_original: '',
        ck: ck
      }).toString()
    });

    console.log('创建草稿响应状态:', draftResponse.status);

    const draftData = await draftResponse.json();
    console.log('草稿响应数据:', draftData);

    console.log('========== 豆瓣发布成功 ==========');

    return {
      success: true,
      url: 'https://www.douban.com/note/create',
      postId: noteId,
      message: '豆瓣草稿创建成功'
    };
  } catch (error) {
    console.error('========== 豆瓣发布失败 ==========');
    console.error('错误信息:', error.message);
    console.error('错误堆栈:', error.stack);
    return { success: false, error: error.message };
  }
}

// 发布文章到慕课网
async function publishToImooc(article, cookies) {
  console.log('========== 开始发布到慕课网 ==========');
  console.log('文章标题:', article.title);
  console.log('文章内容长度:', article.content?.length);
  console.log('Cookie长度:', cookies?.length);

  try {
    // 1. 获取用户信息
    console.log('步骤1: 获取用户信息...');
    const userResponse = await fetch('https://www.imooc.com/u/card', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': '*/*',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://www.imooc.com/'
      }
    });

    console.log('用户信息响应状态:', userResponse.status);

    if (!userResponse.ok) {
      throw new Error('获取用户信息失败，请检查登录状态');
    }

    let userText = await userResponse.text();
    userText = userText.replace('jsonpcallback(', '').replace('})', '}');
    const userData = JSON.parse(userText);
    console.log('用户信息:', userData);

    if (userData.result !== 0 || !userData.data?.uid) {
      throw new Error('未登录慕课网，请先登录');
    }

    // 2. 处理内容格式
    console.log('步骤2: 处理内容格式...');
    let content = article.content || '';
    console.log('处理后的内容长度:', content.length);

    // 3. 创建草稿
    console.log('步骤3: 创建草稿...');
    const draftResponse = await fetch('https://www.imooc.com/article/savedraft', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/javascript, */*; q=0.01',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://www.imooc.com/article',
        'Origin': 'https://www.imooc.com',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: new URLSearchParams({
        editor: '0',
        draft_id: '0',
        title: article.title,
        content: content
      }).toString()
    });

    console.log('创建草稿响应状态:', draftResponse.status);

    const draftData = await draftResponse.json();
    console.log('草稿响应数据:', draftData);

    if (!draftData.data) {
      throw new Error('创建草稿失败');
    }

    const draftId = draftData.data;
    console.log('草稿ID:', draftId);
    console.log('========== 慕课网发布成功 ==========');

    return {
      success: true,
      url: `https://www.imooc.com/article/draft/id/${draftId}`,
      postId: draftId,
      message: '慕课网草稿创建成功'
    };
  } catch (error) {
    console.error('========== 慕课网发布失败 ==========');
    console.error('错误信息:', error.message);
    console.error('错误堆栈:', error.stack);
    return { success: false, error: error.message };
  }
}

// 发布文章到开源中国
async function publishToOschina(article, cookies, draftOnly = false) {
  console.log('========== 开始' + (draftOnly ? '保存草稿到' : '发布到') + '开源中国 ==========');
  console.log('文章标题:', article.title);
  console.log('文章内容长度:', article.content?.length);
  console.log('仅保存草稿:', draftOnly);
  console.log('Cookie长度:', cookies?.length);

  try {
    // 1. 获取用户信息
    console.log('步骤1: 获取用户信息...');
    const userResponse = await fetch('https://www.oschina.net/blog', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://www.oschina.net/'
      }
    });

    console.log('用户信息响应状态:', userResponse.status);

    if (!userResponse.ok) {
      throw new Error('获取用户信息失败，请检查登录状态');
    }

    const userHtml = await userResponse.text();

    // 解析用户 ID
    const userIdMatch = userHtml.match(/current-user-avatar[^>]*data-user-id="(\d+)"/);
    if (!userIdMatch) {
      throw new Error('未登录开源中国，请先登录');
    }

    const userId = userIdMatch[1];
    console.log('用户ID:', userId);

    // 2. 获取 user token
    console.log('步骤2: 获取 user token...');
    const tokenResponse = await fetch(`https://my.oschina.net/u/${userId}/blog/write`, {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://www.oschina.net/'
      }
    });

    const tokenHtml = await tokenResponse.text();
    const tokenMatch = tokenHtml.match(/data-name="g_user_code"[^>]*data-value="([^"]+)"/);
    
    if (!tokenMatch) {
      throw new Error('获取 user token 失败');
    }

    const userToken = tokenMatch[1];
    console.log('User token 已获取');

    // 3. 处理内容格式
    console.log('步骤3: 处理内容格式...');
    let content = article.content || '';
    console.log('处理后的内容长度:', content.length);

    // 4. 创建草稿
    console.log('步骤4: 创建草稿...');
    const draftResponse = await fetch(`https://my.oschina.net/u/${userId}/blog/save_draft`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/javascript, */*; q=0.01',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': `https://my.oschina.net/u/${userId}/blog/write`,
        'Origin': 'https://my.oschina.net',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: new URLSearchParams({
        draft: '0',
        id: '',
        user_code: userToken,
        title: article.title,
        content: content,
        content_type: '3',
        catalog: '6680617',
        groups: '28',
        type: '1',
        origin_url: '',
        privacy: '0',
        deny_comment: '0',
        as_top: '0',
        downloadImg: '1',
        isRecommend: '0'
      }).toString()
    });

    console.log('创建草稿响应状态:', draftResponse.status);

    const draftData = await draftResponse.json();
    console.log('草稿响应数据:', draftData);

    if (draftData.code !== 1 || !draftData.result?.draft) {
      throw new Error(draftData.message || '创建草稿失败');
    }

    const draftId = draftData.result.draft;
    console.log('草稿ID:', draftId);
    console.log('========== 开源中国发布成功 ==========');

    return {
      success: true,
      url: `https://my.oschina.net/u/${userId}/blog/write/draft/${draftId}`,
      postId: draftId,
      message: '开源中国草稿创建成功'
    };
  } catch (error) {
    console.error('========== 开源中国发布失败 ==========');
    console.error('错误信息:', error.message);
    console.error('错误堆栈:', error.stack);
    return { success: false, error: error.message };
  }
}

// 发布文章到思否
async function publishToSegmentfault(article, cookies, draftOnly = false) {
  console.log('========== 开始' + (draftOnly ? '保存草稿到' : '发布到') + '思否 ==========');
  console.log('仅保存草稿:', draftOnly);
  console.log('文章标题:', article.title);
  console.log('文章内容长度:', article.content?.length);
  console.log('Cookie长度:', cookies?.length);

  try {
    // 1. 获取用户信息
    console.log('步骤1: 获取用户信息...');
    const userResponse = await fetch('https://segmentfault.com/user/settings', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://segmentfault.com/'
      }
    });

    console.log('用户信息响应状态:', userResponse.status);

    if (!userResponse.ok) {
      throw new Error('获取用户信息失败，请检查登录状态');
    }

    const userHtml = await userResponse.text();

    // 解析用户链接
    const userLinkMatch = userHtml.match(/href="\/u\/([^"]+)"/);
    if (!userLinkMatch) {
      throw new Error('未登录思否，请先登录');
    }

    const uid = userLinkMatch[1];
    console.log('用户ID:', uid);

    // 2. 获取 session token
    console.log('步骤2: 获取 session token...');
    const tokenResponse = await fetch('https://segmentfault.com/write', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://segmentfault.com/'
      }
    });

    const tokenHtml = await tokenResponse.text();

    // 新版 token 格式: serverData":{"Token":"xxx"
    const tokenMatch = tokenHtml.match(/serverData":\s*\{\s*"Token"\s*:\s*"([^"]+)"/);
    let sessionToken;
    if (tokenMatch) {
      sessionToken = tokenMatch[1];
    } else {
      // 兼容旧版格式
      const markStr = 'window.g_initialProps = ';
      const authIndex = tokenHtml.indexOf(markStr);
      if (authIndex === -1) {
        throw new Error('获取 session token 失败');
      }

      const endIndex = tokenHtml.indexOf(';\n\t</script>', authIndex);
      if (endIndex === -1) {
        throw new Error('解析 session token 失败');
      }

      const configStr = tokenHtml.substring(authIndex + markStr.length, endIndex);
      const config = JSON.parse(configStr);
      sessionToken = config?.global?.sessionInfo?.key;
      
      if (!sessionToken) {
        throw new Error('session token 为空');
      }
    }

    console.log('Session token 已获取');

    // 3. 处理内容格式
    console.log('步骤3: 处理内容格式...');
    let content = article.content || '';
    console.log('处理后的内容长度:', content.length);

    // 4. 创建草稿
    console.log('步骤4: 创建草稿...');
    const draftResponse = await fetch('https://segmentfault.com/gateway/draft', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://segmentfault.com/write',
        'Origin': 'https://segmentfault.com',
        'token': sessionToken
      },
      body: JSON.stringify({
        title: article.title,
        tags: [],
        text: content,
        object_id: '',
        type: 'article'
      })
    });

    console.log('创建草稿响应状态:', draftResponse.status);

    const draftText = await draftResponse.text();
    let draftData;

    try {
      draftData = JSON.parse(draftText);
    } catch (e) {
      throw new Error('创建草稿失败: ' + draftText);
    }

    console.log('草稿响应数据:', draftData);

    // 处理数组格式响应 [1, "error_message"]
    if (Array.isArray(draftData)) {
      if (draftData[0] === 1) {
        throw new Error(draftData[1] || '创建草稿失败');
      }
      // [0, data] 成功格式
      const data = draftData[1];
      if (data?.id) {
        console.log('草稿ID:', data.id);
        console.log('========== 思否发布成功 ==========');
        return {
          success: true,
          url: `https://segmentfault.com/write?draftId=${data.id}`,
          postId: data.id,
          message: '思否草稿创建成功'
        };
      }
    }

    if (!draftData.id) {
      const errorMsg = draftData.message || draftData.msg || draftData.error || draftData.errMsg || JSON.stringify(draftData);
      throw new Error(errorMsg);
    }

    console.log('草稿ID:', draftData.id);
    console.log('========== 思否发布成功 ==========');

    return {
      success: true,
      url: `https://segmentfault.com/write?draftId=${draftData.id}`,
      postId: draftData.id,
      message: '思否草稿创建成功'
    };
  } catch (error) {
    console.error('========== 思否发布失败 ==========');
    console.error('错误信息:', error.message);
    console.error('错误堆栈:', error.stack);
    return { success: false, error: error.message };
  }
}

// 发布文章到搜狐号
async function publishToSohu(article, cookies, draftOnly = false) {
  console.log('========== 开始' + (draftOnly ? '保存草稿到' : '发布到') + '搜狐号 ==========');
  console.log('仅保存草稿:', draftOnly);
  console.log('文章标题:', article.title);
  console.log('文章内容长度:', article.content?.length);
  console.log('Cookie长度:', cookies?.length);

  try {
    // 1. 获取用户信息
    console.log('步骤1: 获取用户信息...');
    const userResponse = await fetch('https://mp.sohu.com/mpbp/bp/account/register-info?_=' + Date.now(), {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://mp.sohu.com/'
      }
    });

    console.log('用户信息响应状态:', userResponse.status);

    if (!userResponse.ok) {
      throw new Error('获取用户信息失败，请检查登录状态');
    }

    const userData = await userResponse.json();
    console.log('用户信息:', userData);

    if (userData.code !== 2000000 || !userData.data?.account) {
      throw new Error('未登录搜狐号，请先登录');
    }

    const accountId = userData.data.account.id;

    // 2. 处理内容格式
    console.log('步骤2: 处理内容格式...');
    let content = article.content || '';
    // 将换行符转换为HTML段落
    content = content.split('\n').map(p => p.trim() ? `<p>${p}</p>` : '').join('');
    console.log('处理后的内容长度:', content.length);

    // 3. 创建草稿
    console.log('步骤3: 创建草稿...');
    const draftResponse = await fetch('https://mp.sohu.com/mpbp/bp/news/v4/news/draft/v2?accountId=' + accountId, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://mp.sohu.com/',
        'Origin': 'https://mp.sohu.com',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: JSON.stringify({
        title: article.title,
        brief: '',
        content: content,
        channelId: 24,
        categoryId: -1,
        id: 0,
        userColumnId: 0,
        columnNewsIds: [],
        businessCode: 0,
        declareOriginal: false,
        cover: '',
        topicIds: [],
        isAd: 0,
        userLabels: '[]',
        reprint: false,
        customTags: '',
        infoResource: 0,
        sourceUrl: '',
        visibleToLoginedUsers: 0,
        attrIds: [],
        auto: true,
        accountId: Number(accountId)
      })
    });

    console.log('创建草稿响应状态:', draftResponse.status);

    const draftData = await draftResponse.json();
    console.log('草稿响应数据:', draftData);

    if (!draftData.success || !draftData.data) {
      throw new Error(draftData.msg || '创建草稿失败');
    }

    const postId = draftData.data;
    console.log('草稿ID:', postId);
    console.log('========== 搜狐号发布成功 ==========');

    return {
      success: true,
      url: `https://mp.sohu.com/mpfe/v4/contentManagement/news/addarticle?spm=smmp.articlelist.0.0&contentStatus=2&id=${postId}`,
      postId: postId,
      message: '搜狐号草稿创建成功'
    };
  } catch (error) {
    console.error('========== 搜狐号发布失败 ==========');
    console.error('错误信息:', error.message);
    console.error('错误堆栈:', error.stack);
    return { success: false, error: error.message };
  }
}

// 发布文章到搜狐焦点
async function publishToSohufocus(article, cookies) {
  console.log('========== 开始发布到搜狐焦点 ==========');
  console.log('文章标题:', article.title);
  console.log('文章内容长度:', article.content?.length);
  console.log('Cookie长度:', cookies?.length);

  try {
    // 1. 获取用户信息
    console.log('步骤1: 获取用户信息...');
    const userResponse = await fetch('https://mp-fe-pc.focus.cn/user/status', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://mp.focus.cn/'
      }
    });

    console.log('用户信息响应状态:', userResponse.status);

    if (!userResponse.ok) {
      throw new Error('获取用户信息失败，请检查登录状态');
    }

    const userData = await userResponse.json();
    console.log('用户信息:', userData);

    if (!userData.data?.uid) {
      throw new Error('未登录搜狐焦点，请先登录');
    }

    // 2. 处理内容格式
    console.log('步骤2: 处理内容格式...');
    let content = article.content || '';
    // 将换行符转换为HTML段落
    content = content.split('\n').map(p => p.trim() ? `<p>${p}</p>` : '').join('');
    // 清理 HTML 中的多余空白
    content = content.replace(/>\s+</g, '><');
    console.log('处理后的内容长度:', content.length);

    // 3. 创建草稿
    console.log('步骤3: 创建草稿...');
    const draftResponse = await fetch('https://mp-fe-pc.focus.cn/news/info/publishNewsInfo', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://mp.focus.cn/',
        'Origin': 'https://mp.focus.cn'
      },
      body: JSON.stringify({
        projectIds: [],
        newsBasic: {
          id: '',
          cityId: 0,
          title: article.title,
          category: 1,
          headImg: '',
          newsAbstract: '',
          isGuide: 0,
          status: 4
        },
        newsContent: {
          content: content
        },
        videoIds: []
      })
    });

    console.log('创建草稿响应状态:', draftResponse.status);

    const draftData = await draftResponse.json();
    console.log('草稿响应数据:', draftData);

    if (!draftData.data?.id) {
      throw new Error('创建草稿失败');
    }

    const postId = draftData.data.id;
    console.log('草稿ID:', postId);
    console.log('========== 搜狐焦点发布成功 ==========');

    return {
      success: true,
      url: `https://mp.focus.cn/fe/index.html#/info/subinfo/${postId}`,
      postId: postId,
      message: '搜狐焦点草稿创建成功'
    };
  } catch (error) {
    console.error('========== 搜狐焦点发布失败 ==========');
    console.error('错误信息:', error.message);
    console.error('错误堆栈:', error.stack);
    return { success: false, error: error.message };
  }
}

// 发布文章到人人都是产品经理
async function publishToWoshipm(article, cookies, draftOnly = false) {
  console.log('========== 开始' + (draftOnly ? '保存草稿到' : '发布到') + '人人都是产品经理 ==========');
  console.log('仅保存草稿:', draftOnly);
  console.log('文章标题:', article.title);
  console.log('文章内容长度:', article.content?.length);
  console.log('Cookie长度:', cookies?.length);

  try {
    // 1. 获取用户信息
    console.log('步骤1: 获取用户信息...');
    const pageResponse = await fetch('https://www.woshipm.com/writing', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://www.woshipm.com/'
      }
    });

    console.log('用户信息响应状态:', pageResponse.status);

    if (!pageResponse.ok) {
      throw new Error('获取用户信息失败，请检查登录状态');
    }

    const pageText = await pageResponse.text();

    // 从页面提取 jltoken: "jltoken":"xxx"
    const jltokenMatch = pageText.match(/"jltoken"\s*:\s*"([^"]+)"/);
    let jltoken = '';
    if (jltokenMatch) {
      jltoken = jltokenMatch[1];
      console.log('Found jltoken');
    }

    // 从页面提取 uid: var userSettings = {"url":"\/","uid":"1585",...}
    const uidMatch = pageText.match(/var\s+userSettings\s*=\s*\{[^}]*"uid"\s*:\s*"(\d+)"/);
    if (!uidMatch) {
      throw new Error('未登录人人都是产品经理，请先登录');
    }

    const uid = uidMatch[1];
    console.log('用户ID:', uid);

    // 2. 处理内容格式
    console.log('步骤2: 处理内容格式...');
    let content = article.content || '';
    console.log('处理后的内容长度:', content.length);

    // 3. 创建草稿
    console.log('步骤3: 创建草稿...');
    const headers = {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Cookie': cookies,
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'application/json, text/javascript, */*; q=0.01',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'Referer': 'https://www.woshipm.com/writing',
      'Origin': 'https://www.woshipm.com',
      'X-Requested-With': 'XMLHttpRequest'
    };

    if (jltoken) {
      headers['jlstar'] = 'Bearer ' + jltoken;
    }

    const createResponse = await fetch('https://www.woshipm.com/wp-admin/admin-ajax.php', {
      method: 'POST',
      headers: headers,
      body: new URLSearchParams({
        action: 'add_draft',
        post_title: article.title,
        post_content: content
      }).toString()
    });

    console.log('创建草稿响应状态:', createResponse.status);

    const responseText = await createResponse.text();
    console.log('Create draft response:', createResponse.status, responseText.substring(0, 300));

    if (!createResponse.ok) {
      throw new Error(`创建草稿失败: ${createResponse.status} - ${responseText}`);
    }

    let createData;
    try {
      createData = JSON.parse(responseText);
    } catch {
      throw new Error(`创建草稿失败: 响应不是有效 JSON - ${responseText.substring(0, 100)}`);
    }

    if (!createData.post_id) {
      throw new Error(createData.error || '创建草稿失败: 无效响应');
    }

    const draftId = String(createData.post_id);
    const draftUrl = createData.url || `https://www.woshipm.com/writing?pid=${draftId}`;
    console.log('草稿ID:', draftId);
    console.log('========== 人人都是产品经理发布成功 ==========');

    return {
      success: true,
      url: draftUrl,
      postId: draftId,
      message: '人人都是产品经理草稿创建成功'
    };
  } catch (error) {
    console.error('========== 人人都是产品经理发布失败 ==========');
    console.error('错误信息:', error.message);
    console.error('错误堆栈:', error.stack);
    return { success: false, error: error.message };
  }
}

// 发布文章到X(Twitter)
async function publishToX(article, cookies, draftOnly = false) {
  console.log('========== 开始' + (draftOnly ? '保存草稿到' : '发布到') + 'X ==========');
  console.log('仅保存草稿:', draftOnly);
  try {
    return {
      success: true,
      url: 'https://x.com/compose/post',
      message: 'X草稿保存成功（演示模式）',
      draftOnly: true
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// 发布文章到小红书
async function publishToXiaohongshu(article, cookies, draftOnly = false) {
  console.log('========== 开始' + (draftOnly ? '保存草稿到' : '发布到') + '小红书 ==========');
  console.log('仅保存草稿:', draftOnly);
  try {
    return {
      success: true,
      url: 'https://creator.xiaohongshu.com/publish/publish',
      message: '小红书草稿保存成功（演示模式）',
      draftOnly: true
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// 发布文章到雪球
async function publishToXueqiu(article, cookies) {
  console.log('========== 开始发布到雪球 ==========');
  console.log('文章标题:', article.title);
  console.log('文章内容长度:', article.content?.length);
  console.log('Cookie长度:', cookies?.length);

  try {
    // 1. 获取用户信息
    console.log('步骤1: 获取用户信息...');
    const userResponse = await fetch('https://mp.xueqiu.com/writeV2', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://mp.xueqiu.com/'
      }
    });

    console.log('用户信息响应状态:', userResponse.status);

    if (!userResponse.ok) {
      throw new Error('获取用户信息失败，请检查登录状态');
    }

    const userHtml = await userResponse.text();

    // 解析 window.UOM_CURRENTUSER - 新版格式
    const userMatch = userHtml.match(/window\.UOM_CURRENTUSER\s*=\s*(\{[\s\S]*?\})\s*<\/script>/);
    if (!userMatch) {
      throw new Error('未登录雪球，请先登录');
    }

    try {
      const state = JSON.parse(userMatch[1]);
      const { currentUser } = state;

      if (!currentUser?.id) {
        throw new Error('未登录雪球，请先登录');
      }

      console.log('用户ID:', currentUser.id);

      // 2. 处理内容格式
      console.log('步骤2: 处理内容格式...');
      let content = article.content || '';
      // 将换行符转换为HTML段落
      content = content.split('\n').map(p => p.trim() ? `<p>${p}</p>` : '').join('');
      console.log('处理后的内容长度:', content.length);

      // 3. 创建草稿
      console.log('步骤3: 创建草稿...');
      const formData = new URLSearchParams({
        text: content,
        title: article.title,
        cover_pic: '',
        flags: 'false',
        original_event: '',
        status_id: '',
        legal_user_visible: 'false',
        is_private: 'false'
      });

      const draftResponse = await fetch('https://mp.xueqiu.com/xq/statuses/draft/save.json', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Cookie': cookies,
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'application/json, text/plain, */*',
          'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
          'Referer': 'https://mp.xueqiu.com/writeV2',
          'Origin': 'https://mp.xueqiu.com'
        },
        body: formData.toString()
      });

      console.log('创建草稿响应状态:', draftResponse.status);

      const draftData = await draftResponse.json();
      console.log('草稿响应数据:', draftData);

      if (!draftData.id) {
        throw new Error(draftData.error_description || '保存失败');
      }

      const postId = draftData.id;
      console.log('草稿ID:', postId);
      console.log('========== 雪球发布成功 ==========');

      return {
        success: true,
        url: `https://mp.xueqiu.com/write/draft/${postId}`,
        postId: postId,
        message: '雪球草稿创建成功'
      };
    } catch (e) {
      console.error('解析用户数据失败:', e);
      throw new Error('解析用户数据失败');
    }
  } catch (error) {
    console.error('========== 雪球发布失败 ==========');
    console.error('错误信息:', error.message);
    console.error('错误堆栈:', error.stack);
    return { success: false, error: error.message };
  }
}

// 发布文章到一点号
async function publishToYidian(article, cookies, draftOnly = false) {
  console.log('========== 开始' + (draftOnly ? '保存草稿到' : '发布到') + '一点号 ==========');
  console.log('文章标题:', article.title);
  console.log('文章内容长度:', article.content?.length);
  console.log('Cookie长度:', cookies?.length);
  console.log('仅保存草稿:', draftOnly);

  try {
    // 1. 获取用户信息
    console.log('步骤1: 获取用户信息...');
    const userResponse = await fetch('https://mp.yidianzixun.com', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://mp.yidianzixun.com/'
      }
    });

    console.log('用户信息响应状态:', userResponse.status);

    if (!userResponse.ok) {
      throw new Error('获取用户信息失败，请检查登录状态');
    }

    const userHtml = await userResponse.text();

    // 解析页面中的用户数据
    const match = userHtml.match(/<script id="__val_"[^>]*>([\s\S]*?)<\/script>/);
    if (!match) {
      throw new Error('未找到用户数据');
    }

    const code = match[1];
    // 使用 Function 解析 window.mpuser
    const userMatch = code.match(/window\.mpuser\s*=\s*(\{[\s\S]*?\});/);
    if (!userMatch) {
      throw new Error('未登录一点号，请先登录');
    }

    try {
      const mpuser = JSON.parse(userMatch[1]);
      if (!mpuser.id) {
        throw new Error('未登录一点号，请先登录');
      }

      console.log('用户ID:', mpuser.id);

      // 2. 处理内容格式
      console.log('步骤2: 处理内容格式...');
      let content = article.content || '';
      // 将换行符转换为HTML段落
      content = content.split('\n').map(p => p.trim() ? `<p>${p}</p>` : '').join('');
      console.log('处理后的内容长度:', content.length);

      // 3. 创建草稿
      console.log('步骤3: 创建草稿...');
      const draftResponse = await fetch('https://mp.yidianzixun.com/model/Article', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Cookie': cookies,
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'application/json, text/plain, */*',
          'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
          'Referer': 'https://mp.yidianzixun.com/',
          'Origin': 'https://mp.yidianzixun.com'
        },
        body: new URLSearchParams({
          title: article.title,
          cate: '',
          cateB: '',
          coverType: 'default',
          covers: '[]',
          content: content,
          hasSubTitle: '0',
          subTitle: '',
          original: '0',
          reward: '0',
          videos: '[]',
          audios: '[]',
          votes: JSON.stringify({
            vote_id: '',
            vote_options: [],
            vote_end_time: '',
            vote_title: '',
            vote_type: 1,
            isAdded: false,
          }),
          images: '[]',
          goods: '[]',
          is_mobile: '0',
          status: '0',
          import_url: '',
          import_hash: '',
          image_urls: '{}',
          minTimingHour: '3',
          maxTimingDay: '7',
          tags: '[]',
          isPubed: 'false',
          lastSaveTime: '',
          dirty: 'false',
          editorType: 'articleEditor',
          activity_id: '0',
          join_activity: '0',
          notSaveToStore: 'true'
        }).toString()
      });

      console.log('创建草稿响应状态:', draftResponse.status);

      const draftData = await draftResponse.json();
      console.log('草稿响应数据:', draftData);

      if (!draftData.id) {
        throw new Error('同步错误: ' + JSON.stringify(draftData));
      }

      const postId = draftData.id;
      console.log('草稿ID:', postId);
      console.log('========== 一点号发布成功 ==========');

      return {
        success: true,
        url: `https://mp.yidianzixun.com/#/Writing/${postId}`,
        postId: postId,
        message: '一点号草稿创建成功'
      };
    } catch {
      throw new Error('解析用户数据失败');
    }
  } catch (error) {
    console.error('========== 一点号发布失败 ==========');
    console.error('错误信息:', error.message);
    console.error('错误堆栈:', error.stack);
    return { success: false, error: error.message };
  }
}

// 发布文章到语雀
async function publishToYuque(article, cookies, draftOnly = false) {
  console.log('========== 开始' + (draftOnly ? '保存草稿到' : '发布到') + '语雀 ==========');
  console.log('文章标题:', article.title);
  console.log('文章内容长度:', article.content?.length);
  console.log('Cookie长度:', cookies?.length);
  console.log('仅保存草稿:', draftOnly);

  try {
    // 1. 获取 CSRF token
    console.log('步骤1: 获取 CSRF token...');
    const cookiesArray = cookies.split('; ');
    let csrfToken = '';
    for (const cookie of cookiesArray) {
      if (cookie.startsWith('yuque_ctoken=')) {
        csrfToken = cookie.split('=')[1];
        break;
      }
    }

    if (!csrfToken) {
      throw new Error('无法获取语雀 CSRF token，请检查登录状态');
    }

    console.log('CSRF token 已获取');

    // 2. 获取用户信息和 bookId
    console.log('步骤2: 获取用户信息...');
    const userResponse = await fetch('https://www.yuque.com/api/mine/common_used', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://www.yuque.com/dashboard',
        'x-csrf-token': csrfToken
      }
    });

    console.log('用户信息响应状态:', userResponse.status);

    if (!userResponse.ok) {
      throw new Error('获取用户信息失败，请检查登录状态');
    }

    const userData = await userResponse.json();
    console.log('用户信息:', userData);

    if (!userData.data?.books || userData.data.books.length === 0) {
      throw new Error('未登录语雀，请先登录');
    }

    const firstBook = userData.data.books[0];
    const bookId = firstBook.target_id;
    console.log('Book ID:', bookId);

    // 3. 创建文档
    console.log('步骤3: 创建文档...');
    const createResponse = await fetch('https://www.yuque.com/api/docs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://www.yuque.com/dashboard',
        'Origin': 'https://www.yuque.com',
        'x-csrf-token': csrfToken
      },
      body: JSON.stringify({
        title: article.title,
        type: 'Doc',
        format: 'lake',
        book_id: bookId,
        status: 0
      })
    });

    console.log('创建文档响应状态:', createResponse.status);

    const createRes = await createResponse.json();
    console.log('创建文档响应数据:', createRes);

    if (!createRes.data?.id) {
      throw new Error(createRes.message || '创建文档失败');
    }

    const postId = createRes.data.id;
    console.log('文档ID:', postId);

    // 4. 处理内容格式
    console.log('步骤4: 处理内容格式...');
    let content = article.content || '';
    // 将换行符转换为HTML段落
    content = content.split('\n').map(p => p.trim() ? `<p>${p}</p>` : '').join('');
    console.log('处理后的内容长度:', content.length);

    // 4. 转换 Markdown 为 Lake 格式
    console.log('步骤4: 转换内容格式...');
    const markdown = htmlToMarkdown(content);
    const convertResponse = await fetch('https://www.yuque.com/api/docs/convert', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://www.yuque.com/dashboard',
        'Origin': 'https://www.yuque.com',
        'x-csrf-token': csrfToken
      },
      body: JSON.stringify({
        from: 'markdown',
        to: 'lake',
        content: markdown
      })
    });

    const convertRes = await convertResponse.json();
    if (!convertRes.data?.content) {
      throw new Error('内容转换失败');
    }
    const lakeContent = convertRes.data.content;
    console.log('Lake 格式转换完成');

    // 5. 保存文档内容
    console.log('步骤5: 保存文档内容...');
    const saveResponse = await fetch(`https://www.yuque.com/api/docs/${postId}/content`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Referer': 'https://www.yuque.com/dashboard',
        'Origin': 'https://www.yuque.com',
        'x-csrf-token': csrfToken
      },
      body: JSON.stringify({
        format: 'lake',
        body_asl: lakeContent,
        body_html: `<div class="lake-content" typography="classic">${lakeContent}</div>`,
        draft_version: 1,
        sync_dynamic_data: false,
        save_type: 'user',
        edit_type: 'lake',
        target_uuid: null
      })
    });

    console.log('保存文档响应状态:', saveResponse.status);

    const saveRes = await saveResponse.json();
    console.log('保存文档响应数据:', saveRes);

    console.log('========== 语雀' + (draftOnly ? '草稿保存' : '发布') + '成功 ==========');

    return {
      success: true,
      url: `https://www.yuque.com/go/doc/${postId}/edit`,
      postId: postId,
      message: draftOnly ? '语雀草稿保存成功' : '语雀文档发布成功',
      draftOnly: draftOnly
    };
  } catch (error) {
    console.error('========== 语雀' + (draftOnly ? '草稿保存' : '发布') + '失败 ==========');
    console.error('错误信息:', error.message);
    console.error('错误堆栈:', error.stack);
    return { success: false, error: error.message };
  }
}

// 发布到 Linux.do
async function publishToLinuxdo(article, cookies, draftOnly = false) {
  console.log('========== 开始' + (draftOnly ? '保存草稿到' : '发布到') + ' Linux.do ==========');
  console.log('文章标题:', article.title);
  console.log('文章内容长度:', article.content?.length);
  console.log('仅保存草稿:', draftOnly);

  try {
    // 1. 从 cookies 中提取 CSRF token
    console.log('步骤1: 提取 CSRF token...');
    const cookiesArray = cookies.split('; ');
    let csrfToken = '';
    for (const cookie of cookiesArray) {
      if (cookie.startsWith('_forum_session=') || cookie.includes('_forum_session')) {
        const parts = cookie.split('=');
        if (parts.length >= 2) {
          csrfToken = parts[1];
        }
      }
    }

    // 2. 获取当前用户信息
    console.log('步骤2: 获取用户信息...');
    const userResponse = await fetch('https://linux.do/session/current.json', {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'Accept': 'application/json, text/plain, */*',
        'X-Requested-With': 'XMLHttpRequest',
        'Referer': 'https://linux.do/'
      }
    });

    if (!userResponse.ok) {
      throw new Error('获取用户信息失败，请检查登录状态');
    }

    const userData = await userResponse.json();
    console.log('用户信息:', userData);

    if (!userData.current_user) {
      throw new Error('未登录 Linux.do，请先登录');
    }

    const username = userData.current_user.username;
    console.log('用户名:', username);

    // 3. 处理内容格式
    console.log('步骤3: 处理内容格式...');
    let content = article.content || '';

    // 4. 创建话题
    console.log('步骤4: 创建话题...');
    const createResponse = await fetch('https://linux.do/posts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'Cookie': cookies,
        'Accept': 'application/json, text/javascript, */*; q=0.01',
        'X-CSRF-Token': csrfToken,
        'X-Requested-With': 'XMLHttpRequest',
        'Referer': 'https://linux.do/',
        'Origin': 'https://linux.do'
      },
      body: new URLSearchParams({
        'raw': content,
        'title': article.title,
        'category': '2', // 默认分类
        'topic_type': 'regular',
        'is_warning': 'false',
        'archetype': 'regular',
        'typing_duration_msecs': '5000',
        'composer_open_duration_msecs': '10000'
      }).toString()
    });

    console.log('创建话题响应状态:', createResponse.status);

    if (!createResponse.ok) {
      const errorText = await createResponse.text();
      console.error('创建话题失败响应:', errorText);
      throw new Error(`创建话题失败: ${createResponse.status} ${errorText}`);
    }

    const createData = await createResponse.json();
    console.log('创建话题响应数据:', createData);

    if (!createData.post || !createData.post.topic_id) {
      throw new Error(createData.errors ? JSON.stringify(createData.errors) : '创建话题失败');
    }

    const topicId = createData.post.topic_id;
    const postId = createData.post.id;
    console.log('话题ID:', topicId, '帖子ID:', postId);

    console.log('========== Linux.do 发布成功 ==========');

    return {
      success: true,
      url: `https://linux.do/t/topic/${topicId}`,
      postId: postId,
      topicId: topicId,
      message: 'Linux.do 发布成功',
      draftOnly: false
    };
  } catch (error) {
    console.error('========== Linux.do 发布失败 ==========');
    console.error('错误信息:', error.message);
    console.error('错误堆栈:', error.stack);
    return { success: false, error: error.message };
  }
}

// 处理获取 Cookie 请求
async function handleGetCookies(request, sender, sendResponse) {
  try {
    const url = request.url || sender.tab?.url;
    if (!url) {
      sendResponse({ success: false, error: '无法获取当前页面 URL' });
      return;
    }

    const platformId = getPlatformId(url);
    if (!platformId) {
      sendResponse({ success: false, error: '当前页面不在支持的平台列表中' });
      return;
    }

    const platform = PLATFORMS[platformId];
    const allCookies = [];

    // 获取所有域名的 Cookie
    for (const domain of platform.domains) {
      const cookies = await getCookies(`https://${domain}`);
      allCookies.push(...cookies);
    }

    const cookieStr = formatCookies(allCookies);

    sendResponse({
      success: true,
      platform: platformId,
      platformName: platform.name,
      cookies: cookieStr,
      cookieCount: allCookies.length
    });
  } catch (error) {
    console.error('获取 Cookie 失败:', error);
    sendResponse({ success: false, error: error.message });
  }
}

// 处理获取当前平台请求
async function handleGetCurrentPlatform(request, sender, sendResponse) {
  try {
    const url = request.url || sender.tab?.url;
    if (!url) {
      sendResponse({ success: false, error: '无法获取当前页面 URL' });
      return;
    }

    const platformId = getPlatformId(url);
    if (!platformId) {
      sendResponse({ success: false, error: '当前页面不在支持的平台列表中' });
      return;
    }

    const platform = PLATFORMS[platformId];
    sendResponse({
      success: true,
      platform: platformId,
      platformName: platform.name
    });
  } catch (error) {
    sendResponse({ success: false, error: error.message });
  }
}

// 处理发布文章请求
async function handlePublishArticle(request, sendResponse, draftOnly = false) {
  try {
    const { platform, article, cookies } = request;

    if (!cookies) {
      sendResponse({ success: false, error: '未提供 Cookie' });
      return;
    }

    let result;
    switch (platform) {
      case 'zhihu':
        result = await publishToZhihu(article, cookies, draftOnly);
        break;
      case 'juejin':
        result = await publishToJuejin(article, cookies, draftOnly);
        break;
      case 'csdn':
        result = await publishToCsdn(article, cookies, draftOnly);
        break;
      case 'jianshu':
        result = await publishToJianshu(article, cookies, draftOnly);
        break;
      case 'toutiao':
        result = await publishToToutiao(article, cookies, draftOnly);
        break;
      case 'wechat':
        result = await publishToWeixin(article, cookies, draftOnly);
        break;
      case 'weibo':
        result = await publishToWeibo(article, cookies, draftOnly);
        break;
      case 'bilibili':
        result = await publishToBilibili(article, cookies, draftOnly);
        break;
      case 'baijiahao':
        result = await publishToBaijiahao(article, cookies, draftOnly);
        break;
      case 'cto51':
        result = await publishToCto51(article, cookies, draftOnly);
        break;
      case 'douban':
        result = await publishToDouban(article, cookies, draftOnly);
        break;
      case 'imooc':
        result = await publishToImooc(article, cookies, draftOnly);
        break;
      case 'oschina':
        result = await publishToOschina(article, cookies, draftOnly);
        break;
      case 'segmentfault':
        result = await publishToSegmentfault(article, cookies, draftOnly);
        break;
      case 'sohu':
        result = await publishToSohu(article, cookies, draftOnly);
        break;
      case 'sohufocus':
        result = await publishToSohufocus(article, cookies, draftOnly);
        break;
      case 'woshipm':
        result = await publishToWoshipm(article, cookies, draftOnly);
        break;
      case 'x':
        result = await publishToX(article, cookies, draftOnly);
        break;
      case 'xiaohongshu':
        result = await publishToXiaohongshu(article, cookies, draftOnly);
        break;
      case 'xueqiu':
        result = await publishToXueqiu(article, cookies, draftOnly);
        break;
      case 'yidian':
        result = await publishToYidian(article, cookies, draftOnly);
        break;
      case 'yuque':
        result = await publishToYuque(article, cookies, draftOnly);
        break;
      case 'linuxdo':
        result = await publishToLinuxdo(article, cookies, draftOnly);
        break;
      default:
        result = { success: false, error: '不支持的平台' };
    }

    // 发布成功后保存到最近文章
    if (result.success && article && article.title) {
      await saveRecentArticle(article);
    }

    sendResponse(result);
  } catch (error) {
    console.error(draftOnly ? '保存草稿失败:' : '发布文章失败:', error);
    sendResponse({ success: false, error: error.message });
  }
}

// 监听消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('收到消息:', request);

  if (request.action === 'getCookies') {
    handleGetCookies(request, sender, sendResponse);
    return true;
  }

  if (request.action === 'getCurrentPlatform') {
    handleGetCurrentPlatform(request, sender, sendResponse);
    return true;
  }

  if (request.action === 'publishArticle') {
    handlePublishArticle(request, sendResponse, false);
    return true;
  }

  if (request.action === 'saveDraft') {
    handlePublishArticle(request, sendResponse, true);
    return true;
  }

  // ============ 定时任务消息处理 ============
  if (request.action === 'createScheduledTask') {
    createScheduledTask(request.taskData).then(task => {
      sendResponse({ success: true, task });
    }).catch(error => {
      sendResponse({ success: false, error: error.message });
    });
    return true;
  }

  if (request.action === 'getScheduledTasks') {
    getScheduledTasks().then(tasks => {
      sendResponse({ success: true, tasks });
    }).catch(error => {
      sendResponse({ success: false, error: error.message });
    });
    return true;
  }

  if (request.action === 'updateScheduledTask') {
    updateScheduledTask(request.taskId, request.updates).then(task => {
      sendResponse({ success: true, task });
    }).catch(error => {
      sendResponse({ success: false, error: error.message });
    });
    return true;
  }

  if (request.action === 'deleteScheduledTask') {
    deleteScheduledTask(request.taskId).then(() => {
      sendResponse({ success: true });
    }).catch(error => {
      sendResponse({ success: false, error: error.message });
    });
    return true;
  }

  if (request.action === 'toggleTaskStatus') {
    toggleTaskStatus(request.taskId).then(task => {
      sendResponse({ success: true, task });
    }).catch(error => {
      sendResponse({ success: false, error: error.message });
    });
    return true;
  }

  if (request.action === 'getTaskLogs') {
    getTaskLogs(request.taskId).then(logs => {
      sendResponse({ success: true, logs });
    }).catch(error => {
      sendResponse({ success: false, error: error.message });
    });
    return true;
  }

  if (request.action === 'saveRecentArticle') {
    saveRecentArticle(request.article).then(articles => {
      sendResponse({ success: true, articles });
    }).catch(error => {
      sendResponse({ success: false, error: error.message });
    });
    return true;
  }

  if (request.action === 'getRecentArticles') {
    getRecentArticles().then(articles => {
      sendResponse({ success: true, articles });
    }).catch(error => {
      sendResponse({ success: false, error: error.message });
    });
    return true;
  }

  // ============ AI生成消息处理 ============
  if (request.action === 'generateContentWithAI') {
    generateContentWithAI(request.topic, request.template, request.customPrompt).then(result => {
      sendResponse({ success: true, result });
    }).catch(error => {
      sendResponse({ success: false, error: error.message });
    });
    return true;
  }

  if (request.action === 'getAIConfig') {
    getAIConfig().then(config => {
      sendResponse({ success: true, config });
    }).catch(error => {
      sendResponse({ success: false, error: error.message });
    });
    return true;
  }

  if (request.action === 'saveAIConfig') {
    saveAIConfig(request.config).then(() => {
      sendResponse({ success: true });
    }).catch(error => {
      sendResponse({ success: false, error: error.message });
    });
    return true;
  }

  if (request.action === 'getPromptTemplates') {
    getPromptTemplates().then(templates => {
      sendResponse({ success: true, templates });
    }).catch(error => {
      sendResponse({ success: false, error: error.message });
    });
    return true;
  }

  if (request.action === 'savePromptTemplate') {
    savePromptTemplate(request.key, request.template).then(() => {
      sendResponse({ success: true });
    }).catch(error => {
      sendResponse({ success: false, error: error.message });
    });
    return true;
  }

  // 测试AI连接
  if (request.action === 'testAIConnection') {
    testAIConnection(request.config).then(result => {
      sendResponse(result);
    }).catch(error => {
      sendResponse({ success: false, error: error.message });
    });
    return true;
  }

  // ============ 自动检测所有平台登录状态 ============
  if (request.action === 'checkAllPlatformsAuth') {
    // 根据请求参数决定是否使用缓存
    const useCache = request.forceRefresh !== true;
    checkAllPlatformsAuth(useCache).then(results => {
      sendResponse({ success: true, results });
    }).catch(error => {
      sendResponse({ success: false, error: error.message });
    });
    return true;
  }

  // ============ 清除登录状态缓存 ============
  if (request.action === 'clearAuthCache') {
    clearAuthCache().then(() => {
      sendResponse({ success: true });
    }).catch(error => {
      sendResponse({ success: false, error: error.message });
    });
    return true;
  }

  // ============ 提取当前页面文章内容（支持并发登录检查） ============
  if (request.action === 'extractCurrentArticle') {
    // 获取当前活动标签页
    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      if (!tabs || tabs.length === 0) {
        sendResponse({ success: false, error: '无法获取当前标签页' });
        return;
      }

      const activeTab = tabs[0];

      // 检查是否是允许的URL
      const url = activeTab.url;
      if (url.startsWith('chrome://') || url.startsWith('chrome-extension://') || url.startsWith('about:')) {
        sendResponse({ success: false, error: '无法在此页面提取文章，请打开一个普通网页' });
        return;
      }

      try {
        // 准备并发任务
        const tasks = [];

        // 任务1：注入 content script 并提取文章
        tasks.push((async () => {
          // 首先尝试注入 content script（如果还没有注入）
          try {
            await chrome.scripting.executeScript({
              target: { tabId: activeTab.id },
              files: ['reader.js', 'Readability.js', 'turndown.js', 'content.js']
            });
            // 等待一小段时间让脚本初始化
            await new Promise(resolve => setTimeout(resolve, 100));
          } catch (injectError) {
            // 可能已经注入了，忽略错误
            console.log('Content script injection (may already exist):', injectError.message);
          }

          // 向 content script 发送提取请求
          const response = await chrome.tabs.sendMessage(activeTab.id, { action: 'extractArticle', embedImages: true });
          return { type: 'article', data: response };
        })());

        // 任务2：如果请求中包含 checkAuth，则并发检查登录状态
        if (request.checkAuth) {
          tasks.push((async () => {
            const authResults = await checkAllPlatformsAuth();
            return { type: 'auth', data: authResults };
          })());
        }

        // 并发执行所有任务
        const results = await Promise.allSettled(tasks);

        // 整理结果
        const response = { success: false };
        const authResults = [];

        for (const result of results) {
          if (result.status === 'fulfilled') {
            if (result.value.type === 'article') {
              Object.assign(response, result.value.data);
            } else if (result.value.type === 'auth') {
              authResults.push(...result.value.data);
            }
          }
        }

        // 如果有登录检查结果，添加到响应中
        if (authResults.length > 0) {
          response.authResults = authResults;
        }

        sendResponse(response);
      } catch (error) {
        console.error('提取文章失败:', error);
        sendResponse({ success: false, error: '提取文章失败: ' + error.message });
      }
    });
    return true;
  }

  // ============ 从URL提取文章内容（支持并发登录检查） ============
  if (request.action === 'extractArticleFromUrl') {
    const url = request.url;

    if (!url) {
      sendResponse({ success: false, error: 'URL不能为空' });
      return true;
    }

    // 验证URL
    try {
      new URL(url);
    } catch (e) {
      sendResponse({ success: false, error: 'URL格式不正确' });
      return true;
    }

    // 检查是否是允许的URL
    if (url.startsWith('chrome://') || url.startsWith('chrome-extension://') || url.startsWith('about:')) {
      sendResponse({ success: false, error: '无法提取此类型页面的文章' });
      return true;
    }

    // 打开URL并提取文章
    chrome.tabs.create({ url: url, active: false }, async (tab) => {
      // 等待页面加载
      await new Promise(resolve => setTimeout(resolve, 3000));

      try {
        // 检查页面是否加载完成
        if (tab.status !== 'complete') {
          try { chrome.tabs.remove(tab.id); } catch (e) {}
          sendResponse({ success: false, error: '页面加载超时，请稍后重试' });
          return;
        }

        // 准备并发任务
        const tasks = [];

        // 任务1：注入content script并提取文章
        tasks.push((async () => {
          try {
            await chrome.scripting.executeScript({
              target: { tabId: tab.id },
              files: ['reader.js', 'Readability.js', 'turndown.js', 'content.js']
            });
            await new Promise(resolve => setTimeout(resolve, 500));
          } catch (injectError) {
            console.log('Content script injection:', injectError.message);
          }

          // 发送提取请求（启用图片嵌入）
          const response = await chrome.tabs.sendMessage(tab.id, { action: 'extractArticle', embedImages: true });
          return { type: 'article', data: response };
        })());

        // 任务2：如果请求中包含 checkAuth，则并发检查登录状态
        if (request.checkAuth) {
          tasks.push((async () => {
            const authResults = await checkAllPlatformsAuth();
            return { type: 'auth', data: authResults };
          })());
        }

        // 并发执行所有任务
        const results = await Promise.allSettled(tasks);

        // 关闭临时标签页
        try { chrome.tabs.remove(tab.id); } catch (e) {}

        // 整理结果
        const response = { success: false };
        const authResults = [];

        for (const result of results) {
          if (result.status === 'fulfilled') {
            if (result.value.type === 'article') {
              Object.assign(response, result.value.data);
            } else if (result.value.type === 'auth') {
              authResults.push(...result.value.data);
            }
          }
        }

        // 如果有登录检查结果，添加到响应中
        if (authResults.length > 0) {
          response.authResults = authResults;
        }

        sendResponse(response);
      } catch (error) {
        try { chrome.tabs.remove(tab.id); } catch (e) {}
        console.error('从URL提取文章失败:', error);
        sendResponse({ success: false, error: '提取文章失败: ' + error.message });
      }
    });
    return true;
  }

  // ============ 通知配置消息处理 ============
  if (request.action === 'getNotificationConfig') {
    getNotificationConfig().then(config => {
      sendResponse({ success: true, config });
    }).catch(error => {
      sendResponse({ success: false, error: error.message });
    });
    return true;
  }

  if (request.action === 'saveNotificationConfig') {
    saveNotificationConfig(request.config).then(() => {
      sendResponse({ success: true });
    }).catch(error => {
      sendResponse({ success: false, error: error.message });
    });
    return true;
  }

  if (request.action === 'testNotification') {
    const testResults = [
      { platform: 'test', success: true },
      { platform: 'notification', success: true }
    ];

    // 使用传入的配置进行测试
    const testConfig = request.config || null;

    if (testConfig && testConfig.qqEmail && testConfig.qqEmail.enabled) {
      // 单独测试邮件发送
      sendQQEmailNotification(testConfig, '测试邮件 - 文章同步助手', '这是一封测试邮件，如果你收到这封邮件，说明通知配置成功！\n\n来自文章同步助手')
        .then(result => {
          if (result.success) {
            sendResponse({ success: true, message: result.message || '邮件发送成功' });
          } else {
            sendResponse({ success: false, error: result.error || '邮件发送失败' });
          }
        })
        .catch(error => {
          sendResponse({ success: false, error: error.message });
        });
    } else {
      // 使用保存的配置发送测试通知
      sendSyncNotification('测试通知', testResults).then(() => {
        sendResponse({ success: true });
      }).catch(error => {
        sendResponse({ success: false, error: error.message });
      });
    }
    return true;
  }

  if (request.action === 'sendSyncNotification') {
    const { articleTitle, results } = request;
    sendSyncNotification(articleTitle, results).then(() => {
      sendResponse({ success: true });
    }).catch(error => {
      sendResponse({ success: false, error: error.message });
    });
    return true;
  }
});

console.log('文章同步助手后台脚本已加载');
