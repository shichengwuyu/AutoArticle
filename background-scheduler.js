// Background Script - 定时任务模块
// 负责定时任务的创建、执行和管理

const SchedulerService = {
  // 初始化定时任务
  init() {
    // 监听定时器触发
    chrome.alarms.onAlarm.addListener((alarm) => {
      if (alarm.name.startsWith('scheduled-task-')) {
        const taskId = alarm.name.replace('scheduled-task-', '');
        this.executeTask(taskId);
      }
    });

    console.log('[Scheduler] 定时任务服务已初始化');
  },

  // 创建定时任务
  async createTask(taskData) {
    try {
      const tasks = await BackgroundStorage.getScheduledTasks();

      const newTask = {
        id: Utils.generateId(),
        name: taskData.name,
        platforms: taskData.platforms,
        schedule: taskData.schedule,
        isRecurring: taskData.isRecurring || false,
        draftOnly: taskData.draftOnly || false,
        contentSource: taskData.contentSource || 'manual',
        article: taskData.article || null,
        aiConfig: taskData.aiConfig || null,
        status: 'active',
        createdAt: Date.now(),
        nextRunAt: this.calculateNextRunTime(taskData.schedule)
      };

      tasks.push(newTask);
      await BackgroundStorage.saveScheduledTasks(tasks);

      // 创建 Chrome Alarm
      await this.scheduleAlarm(newTask);

      console.log('[Scheduler] 定时任务创建成功:', newTask.id);
      return { success: true, task: newTask };
    } catch (error) {
      console.error('[Scheduler] 创建定时任务失败:', error);
      return { success: false, error: error.message };
    }
  },

  // 计算下次运行时间
  calculateNextRunTime(schedule) {
    const now = new Date();
    const next = new Date();
    next.setHours(schedule.hour, schedule.minute, 0, 0);

    // 如果今天的时间已过，设置为明天
    if (next <= now) {
      next.setDate(next.getDate() + 1);
    }

    return next.getTime();
  },

  // 创建 Chrome Alarm
  async scheduleAlarm(task) {
    const when = task.nextRunAt;

    if (task.isRecurring) {
      // 每天重复
      await chrome.alarms.create(`scheduled-task-${task.id}`, {
        when: when,
        periodInMinutes: 24 * 60 // 每天
      });
    } else {
      // 一次性
      await chrome.alarms.create(`scheduled-task-${task.id}`, {
        when: when
      });
    }

    console.log('[Scheduler] Alarm 已创建:', task.id, '运行时间:', new Date(when).toLocaleString());
  },

  // 执行定时任务
  async executeTask(taskId) {
    console.log('[Scheduler] 执行任务:', taskId);

    try {
      const tasks = await BackgroundStorage.getScheduledTasks();
      const task = tasks.find(t => t.id === taskId);

      if (!task) {
        console.error('[Scheduler] 任务不存在:', taskId);
        return;
      }

      if (task.status !== 'active') {
        console.log('[Scheduler] 任务未激活，跳过执行:', taskId);
        return;
      }

      // 获取文章内容
      let article = task.article;

      // 如果是 AI 生成，先生成内容
      if (task.contentSource === 'ai' && task.aiConfig) {
        console.log('[Scheduler] AI 生成文章:', task.aiConfig.topic);
        const aiResult = await AIService.generateContent(
          task.aiConfig.topic,
          task.aiConfig.template,
          task.aiConfig.customPrompt
        );

        if (!aiResult.success) {
          console.error('[Scheduler] AI 生成失败:', aiResult.error);
          await this.logTaskExecution(taskId, false, aiResult.error);
          return;
        }

        article = aiResult.result;
      }

      if (!article || !article.title || !article.content) {
        console.error('[Scheduler] 文章内容为空');
        await this.logTaskExecution(taskId, false, '文章内容为空');
        return;
      }

      // 获取平台状态
      const platformStates = await BackgroundStorage.getPlatformStates();

      // 执行发布
      const results = [];
      for (const platformId of task.platforms) {
        const platformState = platformStates[platformId];
        if (!platformState || !platformState.isAuthenticated) {
          results.push({ platform: platformId, success: false, error: '平台未登录' });
          continue;
        }

        const result = await PlatformPublisher.publishToPlatform(
          platformId,
          article,
          platformState.cookies,
          task.draftOnly
        );
        results.push({ platform: platformId, ...result });
      }

      // 记录执行日志
      const allSuccess = results.every(r => r.success);
      await this.logTaskExecution(taskId, allSuccess, null, results);

      // 发送通知
      await NotificationService.sendSyncNotification(article.title, results);

      // 如果不是重复任务，标记为已完成
      if (!task.isRecurring) {
        task.status = 'completed';
        await BackgroundStorage.saveScheduledTasks(tasks);
      } else {
        // 更新下次运行时间
        task.nextRunAt = this.calculateNextRunTime(task.schedule);
        await BackgroundStorage.saveScheduledTasks(tasks);
      }

      console.log('[Scheduler] 任务执行完成:', taskId);
    } catch (error) {
      console.error('[Scheduler] 执行任务失败:', error);
      await this.logTaskExecution(taskId, false, error.message);
    }
  },

  // 记录任务执行日志
  async logTaskExecution(taskId, success, error, results = null) {
    try {
      const logs = await this.getTaskLogs();
      logs.unshift({
        taskId,
        success,
        error,
        results,
        executedAt: Date.now()
      });

      // 只保留最近 50 条日志
      if (logs.length > 50) logs.pop();

      await chrome.storage.local.set({ [CONFIG.STORAGE_KEYS.TASK_LOGS]: logs });
    } catch (e) {
      console.error('[Scheduler] 记录日志失败:', e);
    }
  },

  // 获取任务日志
  async getTaskLogs() {
    const result = await chrome.storage.local.get(CONFIG.STORAGE_KEYS.TASK_LOGS);
    return result[CONFIG.STORAGE_KEYS.TASK_LOGS] || [];
  },

  // 切换任务状态
  async toggleTaskStatus(taskId) {
    try {
      const tasks = await BackgroundStorage.getScheduledTasks();
      const task = tasks.find(t => t.id === taskId);

      if (!task) {
        return { success: false, error: '任务不存在' };
      }

      // 切换状态
      if (task.status === 'active') {
        task.status = 'paused';
        // 清除 alarm
        await chrome.alarms.clear(`scheduled-task-${taskId}`);
      } else {
        task.status = 'active';
        // 重新计算下次运行时间并创建 alarm
        task.nextRunAt = this.calculateNextRunTime(task.schedule);
        await this.scheduleAlarm(task);
      }

      await BackgroundStorage.saveScheduledTasks(tasks);

      return { success: true, task };
    } catch (error) {
      console.error('[Scheduler] 切换任务状态失败:', error);
      return { success: false, error: error.message };
    }
  },

  // 删除任务
  async deleteTask(taskId) {
    try {
      const tasks = await BackgroundStorage.getScheduledTasks();
      const filtered = tasks.filter(t => t.id !== taskId);

      if (filtered.length === tasks.length) {
        return { success: false, error: '任务不存在' };
      }

      await BackgroundStorage.saveScheduledTasks(filtered);

      // 清除 alarm
      await chrome.alarms.clear(`scheduled-task-${taskId}`);

      return { success: true };
    } catch (error) {
      console.error('[Scheduler] 删除任务失败:', error);
      return { success: false, error: error.message };
    }
  },

  // 获取所有任务
  async getAllTasks() {
    return await BackgroundStorage.getScheduledTasks();
  }
};

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
  module.exports = SchedulerService;
}
