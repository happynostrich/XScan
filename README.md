# XScan

X (Twitter) Data Scanner with AI - Chrome Extension

## 概述

XScan 是一个 Chrome 扩展，用于扫描和展示 X (Twitter) List 中的推文内容。采用**后端抓取架构**，前端负责 List 管理、Tag 筛选和数据展示。

## 架构设计

### 核心架构

```
┌─────────────────┐
│   Sidepanel     │  ← 主 UI：设置、推文展示、Tag 筛选
│   (React UI)    │
└────────┬────────┘
         │
         ├─→ 读取推文数据 → GET /api/tweets
         └─→ 获取 Lists 列表 → GET /api/lists
         
┌─────────────────┐
│ Background      │  ← Service Worker（处理消息）
│ Script          │
└─────────────────┘

┌─────────────────┐
│   后端服务      │  ← 后端自主抓取推文，AI 处理，存储到数据库
│   (Backend)     │
└─────────────────┘
```

### 数据流程

1. **后端抓取**：
   - 后端自主抓取 List 内容
   - 抓取的数据写入数据库，等待 AI 处理
   - AI 处理生成摘要、设置 `aiRelevant` 标记和 `heatScore` 分数

2. **前端展示**：
   - Sidepanel 从后端 `GET /api/tweets` 读取数据
   - 支持两种模式：
     - **缺省模式（自动刷新）**：每 2 分钟自动刷新，不限制时间范围
     - **加载旧帖模式（暂停刷新）**：手动加载，支持设置时间范围（2天/3天/5天/7天）
   - 根据用户选择的 Tag 和过滤条件展示推文
   - 按发表时间倒序显示（最新的在前）

## Features

- ✅ **后端驱动抓取**：后端自主抓取推文，前端只负责展示
- ✅ **Tag 筛选**：支持多 Tag 选择，默认选择 AI
- ✅ **智能过滤**：
  - Tag 过滤：仅显示选中 Tag 范围内的推文
  - 状态过滤：`status !== 'REJECTED'`
  - 互动过滤：`(点赞+转发 > 阈值)` 或 `(heatScore > 阈值)`
  - 质量过滤：`quality > 阈值`（默认 36）
  - 时间过滤：仅在加载旧帖模式下生效
- ✅ **自动刷新**：缺省模式下每 2 分钟自动从后端获取最新数据
- ✅ **加载旧帖**：支持暂停自动刷新，手动加载指定时间范围内的旧推文
- ✅ **可配置阈值**：通过环境变量配置过滤阈值（点赞+转发、热度分数、质量分数）
- ✅ **深色主题 UI**：现代化的深色主题界面

## Tech Stack

- **Framework**: WXT (Manifest V3)
- **UI**: React + Tailwind CSS
- **State**: Zustand
- **Storage**: chrome.storage.local (设置等)

## Project Structure

```
src/
├── entrypoints/
│   ├── background.ts          # Background Script (Service Worker)
│   │                          # - 处理消息传递
│   │                          # - 处理 Lists 获取请求
│   └── sidepanel/              # 侧边栏入口
│       ├── index.html
│       └── sidepanel.tsx      # 主 UI 组件
│                              # - Tag 筛选器
│                              # - 推文列表展示
│                              # - 加载旧帖功能
├── services/
│   ├── api.ts                 # 后端 API 通讯
│   │                          # - fetchLists: 获取 List 列表
│   │                          # - fetchTweetsFromBackend: 获取推文数据
│   │                          # - checkBackendConnection: 健康检查
│   └── twitter.ts              # Twitter 数据解析（前端已不再使用，保留供参考）
├── stores/
│   └── tweetStore.ts          # Zustand 状态管理
│                              # - tweets: 推文列表
│                              # - loading: 加载状态
│                              # - error: 错误信息
├── components/
│   ├── TweetCard.tsx          # 推文卡片组件
│   ├── LoadingSpinner.tsx    # 加载动画
│   └── ErrorMessage.tsx       # 错误提示
├── config/
│   └── filter.ts              # 过滤阈值配置（从环境变量读取）
└── styles/
    └── globals.css            # 全局样式
```

## Setup

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

创建 `.env.development` 文件（或使用 `.env`）：

```env
# 云端后端 URL（固定使用云端后端）
WXT_PUBLIC_CLOUD_BACKEND_URL=https://xscan.movingapostle.workers.dev

# 过滤阈值配置（可选，有默认值）
WXT_PUBLIC_MIN_LIKES_PLUS_RETWEETS=10    # 默认：10
WXT_PUBLIC_MIN_HEAT_SCORE=1              # 默认：1
WXT_PUBLIC_MIN_QUALITY=36                # 默认：36
```

### 3. 开发模式

```bash
npm run dev
```

然后在 Chrome 中加载扩展：
1. 打开 `chrome://extensions/`
2. 启用"开发者模式"
3. 点击"加载已解压的扩展程序"
4. 选择项目的 `.output/chrome-mv3` 目录（WXT 构建输出目录）

### 4. 构建生产版本

```bash
npm run build
```

构建输出目录：`.output/chrome-mv3`

## 使用说明

### 1. Tag 筛选

1. 在 Sidepanel 顶部找到"设置"按钮
2. 在设置区域中找到"Tag 选择"部分
3. 勾选你想要查看的 Tag（可多选）
4. 默认选择 `AI`
5. 推文列表会根据选中的 Tag 自动过滤

### 2. 查看推文

#### 缺省模式（自动刷新）

- Sidepanel 会自动每 2 分钟从后端 `GET /api/tweets` 获取最新数据（默认获取 1000 条）
- **不限制时间范围**：显示所有符合条件的推文
- 过滤条件：
  - Tag 包含在用户选择范围内
  - `status !== 'REJECTED'`
  - `(点赞+转发 > 阈值)` 或 `(heatScore > 阈值)`
  - `quality > 阈值`（默认 36）
- 按发表时间倒序显示（最新的在前）

#### 加载旧帖模式（暂停刷新）

1. 在设置区域找到"加载旧帖"部分
2. 选择时间范围：2天、3天、5天、7天
3. 点击"加载旧帖"按钮（会自动暂停自动刷新）
4. 系统会加载指定时间范围内的推文（数量 = 天数 × 1500）
5. 过滤条件包括时间范围限制
6. 点击"恢复刷新"可以返回自动刷新模式

每个推文卡片显示：
- 作者信息（头像、名称、handle）
- 推文内容
- AI 摘要（如果有）
- 推文标签（Tag）
- 互动数据（点赞、转发、回复、引用）
- 热度分数（heatScore）
- 原文链接

## 核心逻辑详解

### 1. 推文数据获取

**位置**：`src/entrypoints/sidepanel/sidepanel.tsx` → `fetchTweets`

**流程**：
1. 检查后端连接状态（`GET /health`）
2. 从后端获取推文数据（`GET /api/tweets`），支持 limit 参数
3. 更新 Zustand store

**定时刷新**（缺省模式）：
- 组件挂载时立即加载一次（1000条）
- 每 2 分钟自动刷新（1000条）
- 仅在未暂停刷新时执行

**加载旧帖**（暂停刷新模式）：
- 手动触发加载
- 加载数量 = `timeRangeDays × 1500`
- 加载时会暂停自动刷新

### 2. 推文过滤逻辑

**位置**：`src/entrypoints/sidepanel/sidepanel.tsx` → `filteredTweets`

**过滤条件**：

1. **时间过滤**（仅在加载旧帖模式下）：
   ```typescript
   if (isRefreshPaused && timeRangeAgo) {
     const tweetDate = new Date(tweet.createdAt);
     if (tweetDate < timeRangeAgo) return false;
   }
   ```

2. **Tag 过滤**：
   ```typescript
   if (tweet.tag) {
     if (!selectedTags.has(tweet.tag as Tag)) return false;
   }
   ```

3. **状态过滤**：
   ```typescript
   if (tweet.status === 'REJECTED') return false;
   ```

4. **互动过滤**：
   ```typescript
   const likesPlusRetweets = (tweet.metrics.likes || 0) + (tweet.metrics.retweets || 0);
   const hasEnoughEngagement = likesPlusRetweets > minLikesPlusRetweets;
   const hasHighHeatScore = (tweet.heatScore || 0) > minHeatScore;
   if (!hasEnoughEngagement && !hasHighHeatScore) return false;
   ```

5. **质量过滤**：
   ```typescript
   const quality = (tweet as any).quality || 0;
   if (quality <= minQuality) return false;
   ```

6. **排序**：
   ```typescript
   .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
   ```

**阈值配置**：
- `minLikesPlusRetweets`：从 `getMinLikesPlusRetweets()` 获取（默认 10，可通过环境变量配置）
- `minHeatScore`：从 `getMinHeatScore()` 获取（默认 1，可通过环境变量配置）
- `minQuality`：从 `getMinQuality()` 获取（默认 36，可通过环境变量配置）

### 3. Background Script

**位置**：`src/entrypoints/background.ts`

**功能**：
- Service Worker，处理消息传递
- 处理 `XSCAN_GET_LISTS_REQUEST` 消息（获取 Lists 列表）
- 处理 `PING` 消息（检查 Service Worker 是否可用）

## 后端 API 要求

后端需要提供以下接口：

### 1. 推文数据

- **`GET /api/tweets`**：获取推文数据（包含 AI 摘要）
  - 查询参数：
    - `limit`（可选）：限制返回的推文数量
  - 响应：
    ```typescript
    {
      tweets: Array<{
        id: string;
        text: string;
        createdAt: string;
        author: {
          id: string;
          name: string;
          handle: string;
          avatar: string;
          isVerified?: boolean;
        };
        metrics: {
          likes: number;
          retweets: number;
          replies: number;
          quotes: number;
        };
        summary?: string;
        aiRelevant?: boolean;
        status?: string;
        heatScore?: number;
        quality?: number;
        tag?: string;  // 推文标签（来自所属 List 的 Tag）
        // ... 其他字段
      }>,
      total?: number;  // 可选：总推文数量（如果后端支持分页）
    }
    ```

### 2. List 管理

- **`GET /api/lists`**：获取 List 列表
  - 响应：
    ```typescript
    {
      lists: Array<{
        id: string;
        name: string;
        tag: string;
        offeredBy: string;
      }>
    }
    ```

### 3. 健康检查

- **`GET /health`**：健康检查
  - 返回：`200 OK` 表示后端可用

## 数据过滤规则

前端展示的推文必须满足以下条件：

1. **Tag 过滤**：推文的 `tag` 字段必须在用户选择的 Tag 集合中
2. **状态过滤**：`status !== 'REJECTED'`
3. **互动或热度**：满足以下任一条件
   - `(metrics.likes + metrics.retweets) > 阈值`（默认 10）
   - `heatScore > 阈值`（默认 1）
4. **质量过滤**：`quality > 阈值`（默认 36）
5. **时间过滤**（仅在加载旧帖模式下）：推文在指定的时间范围内（2天/3天/5天/7天）

**排序**：按发表时间倒序（最新的在前）

**阈值配置**：
- 通过环境变量 `WXT_PUBLIC_MIN_LIKES_PLUS_RETWEETS` 配置（默认 10）
- 通过环境变量 `WXT_PUBLIC_MIN_HEAT_SCORE` 配置（默认 1）
- 通过环境变量 `WXT_PUBLIC_MIN_QUALITY` 配置（默认 36）

## 注意事项

1. **后端连接**：
   - 确保后端服务运行在配置的 URL 上
   - 检查后端 CORS 配置，允许扩展的请求
   - 固定使用云端后端（`WXT_PUBLIC_CLOUD_BACKEND_URL`）

2. **数据刷新**：
   - 缺省模式下每 2 分钟自动刷新
   - 加载旧帖模式会暂停自动刷新
   - 如果后端抓取失败，前端仍会显示缓存的数据

3. **Tag 列表**：
   - 当前支持的 Tag：`AI`、`Crypto`、`Prediction Market`、`Politics`、`Economy`、`Tech`、`Culture`、`Business`
   - 默认选择 `AI`

4. **作者信息提取**：
   - 如果后端抓取的推文作者信息为空，参考 `AUTHOR_EXTRACTION_GUIDE.md`
   - 前端代码中的 `src/services/twitter.ts` 包含完整的作者提取逻辑（供参考）

## 调试

### 查看日志

1. **Sidepanel 日志**：
   - 打开 Sidepanel
   - 按 F12 打开开发者工具
   - 查看 Console 标签
   - 查找 `[XScan Sidepanel]` 前缀的日志

2. **Background Script 日志**：
   - 打开 `chrome://extensions/`
   - 找到 XScan 扩展
   - 点击"service worker"链接
   - 查看 Console 标签

3. **API 请求日志**：
   - 在 Sidepanel 开发者工具的 Console 中
   - 查找 `[XScan API]` 前缀的日志
   - 查看 Network 标签中的请求和响应

### 常见问题

1. **后端连接失败**：
   - 检查后端服务是否运行
   - 检查 `WXT_PUBLIC_CLOUD_BACKEND_URL` 环境变量
   - 检查后端 CORS 配置

2. **推文数据为空**：
   - 检查后端是否成功抓取了数据
   - 检查 Tag 筛选设置（是否选择了正确的 Tag）
   - 检查过滤条件（阈值是否设置过高）
   - 检查是否在加载旧帖模式下设置了时间范围
   - 检查后端数据库中的数据

3. **自动刷新不工作**：
   - 检查是否在加载旧帖模式（已暂停刷新）
   - 点击"恢复刷新"按钮
   - 检查浏览器控制台是否有错误

4. **Tag 筛选不生效**：
   - 检查是否选择了至少一个 Tag
   - 检查推文数据中是否包含 `tag` 字段
   - 检查后端返回的推文是否有正确的 `tag` 值

## 参考文档

- `AUTHOR_EXTRACTION_GUIDE.md`：作者信息提取指南（供后端参考）
