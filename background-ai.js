// Background Script - AI 服务模块
// 负责 AI 内容生成

const AIService = {
  // 生成内容
  async generateContent(topic, template = 'tech', customPrompt = null) {
    try {
      const config = await BackgroundStorage.getAIConfig();

      if (!config.apiKey) {
        return { success: false, error: 'AI API Key 未配置' };
      }

      // 获取模板
      const templates = await BackgroundStorage.getPromptTemplates();
      const templateConfig = templates[template] || templates.tech;

      // 构建 prompt
      let prompt = customPrompt || templateConfig.prompt;
      prompt = prompt.replace(/\{\{topic\}\}/g, topic);

      // 调用 AI API
      const result = await this.callAIAPI(config, prompt);

      if (!result.success) {
        return result;
      }

      // 解析结果
      const parsed = this.parseAIResponse(result.content);

      return {
        success: true,
        result: parsed
      };
    } catch (error) {
      console.error('[AI] 生成内容失败:', error);
      return { success: false, error: error.message };
    }
  },

  // 调用 AI API
  async callAIAPI(config, prompt) {
    const { provider, apiKey, apiUrl, model, temperature, maxTokens } = config;

    try {
      switch (provider) {
        case 'openai':
          return await this.callOpenAI(apiKey, apiUrl, model, prompt, temperature, maxTokens);
        case 'azure':
          return await this.callAzureOpenAI(apiKey, apiUrl, model, prompt, temperature, maxTokens);
        case 'claude':
          return await this.callClaude(apiKey, apiUrl, model, prompt, maxTokens);
        case 'custom':
          return await this.callCustomAPI(apiKey, apiUrl, model, prompt, temperature, maxTokens);
        default:
          return { success: false, error: '未知的 AI 提供商' };
      }
    } catch (error) {
      console.error('[AI] API 调用失败:', error);
      return { success: false, error: error.message };
    }
  },

  // 调用 OpenAI API
  async callOpenAI(apiKey, apiUrl, model, prompt, temperature, maxTokens) {
    const url = apiUrl || 'https://api.openai.com/v1/chat/completions';
    const modelName = model || 'gpt-3.5-turbo';

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: modelName,
        messages: [
          { role: 'system', content: '你是一个专业的技术文章写作助手。' },
          { role: 'user', content: prompt }
        ],
        temperature: temperature,
        max_tokens: maxTokens
      })
    });

    if (!response.ok) {
      const error = await response.text();
      return { success: false, error: `OpenAI API 错误: ${error}` };
    }

    const data = await response.json();
    return {
      success: true,
      content: data.choices[0]?.message?.content || ''
    };
  },

  // 调用 Azure OpenAI API
  async callAzureOpenAI(apiKey, apiUrl, model, prompt, temperature, maxTokens) {
    if (!apiUrl) {
      return { success: false, error: 'Azure OpenAI 需要配置 API URL' };
    }

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': apiKey
      },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: '你是一个专业的技术文章写作助手。' },
          { role: 'user', content: prompt }
        ],
        temperature: temperature,
        max_tokens: maxTokens
      })
    });

    if (!response.ok) {
      const error = await response.text();
      return { success: false, error: `Azure OpenAI API 错误: ${error}` };
    }

    const data = await response.json();
    return {
      success: true,
      content: data.choices[0]?.message?.content || ''
    };
  },

  // 调用 Claude API
  async callClaude(apiKey, apiUrl, model, prompt, maxTokens) {
    const url = apiUrl || 'https://api.anthropic.com/v1/messages';
    const modelName = model || 'claude-3-sonnet-20240229';

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: modelName,
        max_tokens: maxTokens,
        messages: [
          { role: 'user', content: prompt }
        ]
      })
    });

    if (!response.ok) {
      const error = await response.text();
      return { success: false, error: `Claude API 错误: ${error}` };
    }

    const data = await response.json();
    return {
      success: true,
      content: data.content[0]?.text || ''
    };
  },

  // 调用自定义 API
  async callCustomAPI(apiKey, apiUrl, model, prompt, temperature, maxTokens) {
    if (!apiUrl) {
      return { success: false, error: '自定义 API 需要配置 API URL' };
    }

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: model,
        prompt: prompt,
        temperature: temperature,
        max_tokens: maxTokens
      })
    });

    if (!response.ok) {
      const error = await response.text();
      return { success: false, error: `自定义 API 错误: ${error}` };
    }

    const data = await response.json();
    return {
      success: true,
      content: data.text || data.content || data.response || ''
    };
  },

  // 解析 AI 响应
  parseAIResponse(content) {
    // 尝试提取标题
    const titleMatch = content.match(/标题[:：]\s*(.+?)(?:\n|$)/);
    const title = titleMatch ? titleMatch[1].trim() : '未命名文章';

    // 移除标题行，保留内容
    let articleContent = content;
    if (titleMatch) {
      articleContent = content.replace(/标题[:：]\s*(.+?)(?:\n|$)/, '').trim();
    }

    return {
      title,
      content: articleContent
    };
  },

  // 测试 AI 连接
  async testConnection(config) {
    try {
      const result = await this.callAIAPI(
        config,
        '你好，请回复"连接成功"以确认 API 配置正确。'
      );

      if (result.success) {
        return { success: true, message: 'AI 连接测试成功' };
      } else {
        return { success: false, error: result.error };
      }
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
};

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
  module.exports = AIService;
}
