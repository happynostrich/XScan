# 作者信息提取指南

## 问题描述
后端在抓取推文时，`author` 字段为空：`{ "id": "", "name": "", "handle": "", "isVerified": false }`

## 解决方案
后端需要实现与前端相同的作者信息提取逻辑。以下是详细的提取步骤：

## 提取逻辑（基于前端实现）

### 1. 基本结构
X/Twitter 的 GraphQL API 返回的推文数据结构可能包含以下路径：

```typescript
// 推文可能的结构
const legacy = tweet.legacy || tweet;
const result = tweet.result || tweet;
```

### 2. 作者信息提取步骤

#### 步骤 1: 尝试从 `legacy.user` 或 `tweet.user` 获取
```typescript
let user: any = legacy.user || tweet.user;
```

#### 步骤 2: 从 `core.user_results` 中提取
如果步骤 1 失败，尝试以下路径：
```typescript
if (!user && result?.core?.user_results) {
  const ur = result.core.user_results;
  const candidates = [
    ur.result?.legacy,
    ur.result?.result?.legacy,
    ur.legacy,
    ur.result,
    ur, // 兜底
  ];

  user = candidates.find(
    (u) => u && (u.screen_name || u.name || u.id_str),
  );
}
```

#### 步骤 3: 深度搜索（兜底方案）
如果前两步都失败，在整个推文对象中深度搜索包含 `screen_name` 或 `name` 的对象：

```typescript
if (!user) {
  const deepSearchUser = (obj: any, depth: number = 0): any => {
    if (!obj || typeof obj !== 'object' || depth > 8) return null;

    // 命中一个"看起来像用户"的对象
    if (
      (typeof obj.screen_name === 'string' && obj.screen_name.length > 0) ||
      (typeof obj.name === 'string' && obj.name.length > 0)
    ) {
      return obj;
    }

    for (const key of Object.keys(obj)) {
      const value = obj[key];
      const found = deepSearchUser(value, depth + 1);
      if (found) {
        return found;
      }
    }

    return null;
  };

  user = deepSearchUser(tweet);
}
```



















