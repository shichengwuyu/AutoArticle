# 代码重构说明

## 解耦方案

为了更好地组织代码，已将功能拆分为以下模块：

### 1. platform-auth.js
负责所有平台的登录状态检测。

**主要函数：**
- `checkPlatformAuth(platformId)` - 检查单个平台登录状态
- `checkAllPlatformsAuth()` - 批量检查所有平台
- `checkZhihuAuth(cookies)` - 知乎登录检测
- `checkJuejinAuth(cookies)` - 掘金登录检测
- `checkCsdnAuth(cookies)` - CSDN 登录检测
- `checkWeixinAuth(cookies)` - 微信公众号登录检测
- `checkBilibiliAuth(cookies)` - B站登录检测
- `checkXiaohongshuAuth(cookies)` - 小红书登录检测
- `checkYuqueAuth(cookies)` - 语雀登录检测
- `checkLinuxdoAuth(cookies)` - Linux.do 登录检测

### 2. platform-publish.js
负责文章发布和草稿保存。

**主要函数：**
- `publishToPlatform(platformId, article, cookies, draftOnly)` - 发布到单个平台
- `publishToMultiplePlatforms(platformIds, article, platformStates, draftOnly)` - 批量发布（并发）
- `publishToZhihu(article, cookies, draftOnly)` - 知乎发布
- `publishToJuejin(article, cookies, draftOnly)` - 掘金发布
- `publishToCsdn(article, cookies, draftOnly)` - CSDN 发布
- `publishToWeixin(article, cookies, draftOnly)` - 微信公众号发布
- `publishToBilibili(article, cookies, draftOnly)` - B站发布
- `publishToXiaohongshu(article, cookies, draftOnly)` - 小红书发布
- `publishToYuque(article, cookies, draftOnly)` - 语雀发布
- `publishToLinuxdo(article, cookies, draftOnly)` - Linux.do 发布

### 3. background.js（主控制器）
负责：
- 消息处理（来自 popup/content 脚本）
- 定时任务管理
- AI 内容生成
- 调用 platform-auth.js 和 platform-publish.js 的函数

## 使用方式

由于 Chrome Extension Manifest V3 的限制，Service Worker 中需要通过以下方式引入模块：

### 方案一：ES6 模块（推荐）

修改 manifest.json：
```json
{
  "background": {
    "service_worker": "background.js",
    "type": "module"
  }
}
```

然后在 background.js 中：
```javascript
import { checkPlatformAuth, checkAllPlatformsAuth } from './platform-auth.js';
import { publishToPlatform, publishToMultiplePlatforms } from './platform-publish.js';
```

### 方案二：合并文件（当前采用）

将 platform-auth.js 和 platform-publish.js 的内容复制到 background.js 中，保持单一文件结构。

## 下一步优化建议

1. **使用构建工具**：如 Webpack、Rollup 等，在构建时将多个文件打包成单个 background.js
2. **使用 TypeScript**：增加类型安全
3. **添加单元测试**：对每个平台的发布逻辑进行测试
4. **错误处理优化**：统一错误处理逻辑
