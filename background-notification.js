// Background Script - 通知服务模块
// 负责邮件和企业微信通知

const NotificationService = {
  // 发送QQ邮件通知
  async sendQQEmailNotification(config, subject, content) {
    if (!config.qqEmail?.enabled) {
      console.log('QQ邮箱通知未启用');
      return { success: false, error: 'QQ邮箱未启用' };
    }

    const method = config.qqEmail.method || 'formspree';

    try {
      switch (method) {
        case 'formspree':
          return await this.sendViaFormspree(config.qqEmail, subject, content);
        case 'formsubmit':
          return await this.sendViaFormsubmit(config.qqEmail, subject, content);
        case 'customapi':
          return await this.sendViaCustomApi(config.qqEmail, subject, content);
        default:
          return { success: false, error: '未知的邮件发送方式' };
      }
    } catch (error) {
      console.error('发送邮件通知失败:', error);
      return { success: false, error: error.message };
    }
  },

  // 通过 Formspree 发送
  async sendViaFormspree(config, subject, content) {
    if (!config.formspreeFormId) {
      return { success: false, error: 'Formspree Form ID 未配置' };
    }

    const response = await fetch(`https://formspree.io/f/${config.formspreeFormId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        subject,
        message: content,
        _replyto: config.toEmail || 'noreply@example.com'
      })
    });

    if (response.ok) {
      return { success: true };
    } else {
      const error = await response.text();
      return { success: false, error: `Formspree 错误: ${error}` };
    }
  },

  // 通过 Formsubmit 发送
  async sendViaFormsubmit(config, subject, content) {
    if (!config.formsubmitEmail) {
      return { success: false, error: '目标邮箱未配置' };
    }

    const formData = new FormData();
    formData.append('_subject', subject);
    formData.append('message', content);
    formData.append('_replyto', config.toEmail || 'noreply@example.com');

    const response = await fetch(`https://formsubmit.co/ajax/${config.formsubmitEmail}`, {
      method: 'POST',
      body: formData
    });

    const result = await response.json();
    if (result.success) {
      return { success: true };
    } else {
      return { success: false, error: 'Formsubmit 发送失败' };
    }
  },

  // 通过自定义API发送
  async sendViaCustomApi(config, subject, content) {
    if (!config.apiEndpoint) {
      return { success: false, error: 'API 端点未配置' };
    }

    const response = await fetch(config.apiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        subject,
        content,
        to: config.toEmail
      })
    });

    if (response.ok) {
      return { success: true };
    } else {
      const error = await response.text();
      return { success: false, error: `API 错误: ${error}` };
    }
  },

  // 发送企业微信通知
  async sendWecomNotification(config, message) {
    if (!config.wecom?.enabled || !config.wecom?.webhookUrl) {
      console.log('企业微信通知未启用或未配置');
      return { success: false, error: '企业微信未启用或未配置' };
    }

    try {
      const response = await fetch(config.wecom.webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          msgtype: 'text',
          text: {
            content: message
          }
        })
      });

      const result = await response.json();
      if (result.errcode === 0) {
        return { success: true };
      } else {
        return { success: false, error: `企业微信错误: ${result.errmsg}` };
      }
    } catch (error) {
      console.error('发送企业微信通知失败:', error);
      return { success: false, error: error.message };
    }
  },

  // 发送同步完成通知
  async sendSyncNotification(articleTitle, results) {
    const config = await BackgroundStorage.getNotificationConfig();
    if (!config.enabled) {
      console.log('通知未启用');
      return { success: false, error: '通知未启用' };
    }

    const successCount = results.filter(r => r.success).length;
    const failCount = results.length - successCount;

    const subject = `文章同步完成: ${articleTitle}`;
    const content = `
文章《${articleTitle}》同步完成！

同步结果：
- 成功: ${successCount} 个平台
- 失败: ${failCount} 个平台

详细结果：
${results.map(r => `- ${r.platform}: ${r.success ? '✅ 成功' : '❌ 失败' + (r.error ? ` (${r.error})` : '')}`).join('\n')}

发送时间: ${new Date().toLocaleString('zh-CN')}
    `.trim();

    const notifications = [];

    // 发送邮件通知
    if (config.qqEmail?.enabled) {
      notifications.push(this.sendQQEmailNotification(config, subject, content));
    }

    // 发送企业微信通知
    if (config.wecom?.enabled) {
      notifications.push(this.sendWecomNotification(config, content));
    }

    const results2 = await Promise.all(notifications);
    const allSuccess = results2.every(r => r.success);

    return {
      success: allSuccess,
      results: results2
    };
  }
};

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
  module.exports = NotificationService;
}
