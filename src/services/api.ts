/**
 * 后端 API 通讯服务
 */

import type { ProcessedTweet } from './twitter';
import { browser } from 'wxt/browser';

export interface TweetWithSummary extends ProcessedTweet {
  summary?: string;
  summaryStatus?: 'pending' | 'processing' | 'completed' | 'failed';
  /**
   * 是否被 AI 判定为"值得展示"的推文
   * - 前端上传时一律置为 false，等待后端/AI 处理
   */
  aiRelevant?: boolean;
  /**
   * 推文状态
   */
  status?: string;
  /**
   * 热度分数
   */
  heatScore?: number;
  /**
   * 推文标签（来自所属 List 的 Tag）
   */
  tag?: string;
}

/**
 * KOL 信息接口
 */
export interface KOLInfo {
  id: string;
  name: string;
  handle: string; // 例如: @elonmusk 或 elonmusk
  description?: string;
  following?: number; // 关注数
  followed?: number; // 粉丝数
  createdAt?: string;
  updatedAt?: string;
}

/**
 * 创建 KOL 的请求接口
 */
export interface CreateKOLRequest {
  name: string;
  handle: string;
  description?: string;
  following?: number;
  followed?: number;
}

// 检测是否在 Service Worker 环境中
// Service Worker 没有 window 和 document 对象
function isServiceWorker(): boolean {
  try {
    // Service Worker 环境中没有 window 和 document 对象
    // 使用类型断言来避免 TypeScript 错误
    const globalScope = globalThis as any;
    return typeof window === 'undefined' && 
           typeof document === 'undefined' && 
           typeof self !== 'undefined' &&
           typeof globalScope.importScripts === 'function';
  } catch {
    return false;
  }
}

// 获取后端 URL，支持多种环境
// 注意：此函数必须完全避免访问 DOM（document、window、currentScript）
// 因为 background.ts (Service Worker) 会导入此模块
// 在 Service Worker 环境中，完全避免访问 import.meta，直接返回默认值
function getBackendUrl(): string {
  // 在 Service Worker 环境中，直接返回默认值，不访问 import.meta
  // 这样可以避免 Vite 构建时使用 document.currentScript
  if (isServiceWorker()) {
    return 'http://localhost:3001';
  }
  
  // 在非 Service Worker 环境中，尝试访问环境变量
  try {
    // 检查 import.meta 是否存在
    if (typeof import.meta !== 'undefined') {
      const env = (import.meta as any).env;
      if (env && env.WXT_PUBLIC_BACKEND_URL) {
        return env.WXT_PUBLIC_BACKEND_URL;
      }
    }
  } catch (e) {
    // 忽略错误，使用默认值
  }
  // 默认值（开发环境）
  return 'http://localhost:3001';
}

// 获取云端后端 URL（用于保存到云端）
// 注意：此函数必须完全避免访问 DOM（document、window、currentScript）
// 在 Service Worker 环境中，完全避免访问 import.meta，直接返回默认值
function getCloudBackendUrl(): string {
  // 在 Service Worker 环境中，直接返回默认值，不访问 import.meta
  if (isServiceWorker()) {
    return 'https://xscan.movingapostle.workers.dev';
  }
  
  // 在非 Service Worker 环境中，尝试访问环境变量
  try {
    // 检查 import.meta 是否存在
    if (typeof import.meta !== 'undefined') {
      const env = (import.meta as any).env;
      if (env && env.WXT_PUBLIC_CLOUD_BACKEND_URL) {
        return env.WXT_PUBLIC_CLOUD_BACKEND_URL;
      }
    }
  } catch (e) {
    // 忽略错误，使用默认值
  }
  // 默认值（生产环境）
  return 'https://xscan.movingapostle.workers.dev';
}

// 使用懒加载缓存，避免重复计算
// 注意：这些变量只在函数内部初始化，不会在模块顶层执行
let _BACKEND_URL: string | null = null;
let _CLOUD_BACKEND_URL: string | null = null;

// 导出 getter 函数，实现真正的懒加载
// 只有在首次调用时才会计算，而不是在模块加载时
export function getBackendUrlValue(): string {
  if (_BACKEND_URL === null) {
    _BACKEND_URL = getBackendUrl();
  }
  return _BACKEND_URL;
}

export function getCloudBackendUrlValue(): string {
  if (_CLOUD_BACKEND_URL === null) {
    _CLOUD_BACKEND_URL = getCloudBackendUrl();
  }
  return _CLOUD_BACKEND_URL;
}

// 为了向后兼容，导出常量（但使用函数调用）
// 注意：这仍然会在模块顶层执行，但我们已经确保 getBackendUrl() 和 getCloudBackendUrl() 
// 函数本身不会访问 DOM，所以这是安全的
// 如果仍有问题，请将所有使用 BACKEND_URL 和 CLOUD_BACKEND_URL 的地方改为调用函数
export const BACKEND_URL = getBackendUrlValue();
export const CLOUD_BACKEND_URL = getCloudBackendUrlValue();

/**
 * 推送推文数据到后端
 */
export async function pushTweetsToBackend(tweets: ProcessedTweet[]): Promise<void> {
  const backendUrl = CLOUD_BACKEND_URL;
  console.log('[XScan API] 📤 准备推送推文到后端');
  console.log('[XScan API] 📍 后端 URL:', `${backendUrl}/api/tweets`);
  console.log('[XScan API] 📊 推文数量:', tweets.length);
  
  try {
    // 将 createdAt 统一规范为 ISO datetime（后端用 Zod datetime 校验），并强制 aiRelevant=false
    const normalizedTweets: (ProcessedTweet & { aiRelevant: boolean })[] = tweets.map((tweet) => {
      let isoCreatedAt: string;
      try {
        const date = new Date(tweet.createdAt);
        if (Number.isNaN(date.getTime())) {
          console.warn('[XScan API] ⚠️ 无法解析 createdAt，使用当前时间替代。原始值:', tweet.createdAt);
          isoCreatedAt = new Date().toISOString();
        } else {
          isoCreatedAt = date.toISOString();
        }
      } catch {
        console.warn('[XScan API] ⚠️ 解析 createdAt 时抛出异常，使用当前时间替代。原始值:', tweet.createdAt);
        isoCreatedAt = new Date().toISOString();
      }

      return {
        ...tweet,
        createdAt: isoCreatedAt,
        aiRelevant: false,
      };
    });

    const requestBody = { tweets: normalizedTweets };
    const requestBodyStr = JSON.stringify(requestBody);
    console.log('[XScan API] 📦 请求体大小:', requestBodyStr.length, '字符');
    
    const response = await fetch(`${backendUrl}/api/tweets`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: requestBodyStr,
    });

    console.log('[XScan API] 📥 收到响应，状态码:', response.status, response.statusText);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[XScan API] ❌ 响应错误:', errorText);
      throw new Error(`Failed to push tweets: ${response.status} ${response.statusText} - ${errorText}`);
    }
    
    const responseData = await response.json();
    console.log('[XScan API] ✅ 推送成功，响应数据:', responseData);
  } catch (error) {
    console.error('[XScan API] ❌ 推送推文到后端时出错:', error);
    if (error instanceof Error) {
      console.error('[XScan API] 错误消息:', error.message);
      console.error('[XScan API] 错误堆栈:', error.stack);
    }
    throw error;
  }
}

/**
 * 从后端获取推文数据（包含 AI 摘要）
 * @param limit 可选，限制返回的推文数量（如果后端支持）
 */
export async function fetchTweetsFromBackend(limit?: number): Promise<TweetWithSummary[]> {
  try {
    const backendUrl = CLOUD_BACKEND_URL;
    
    // 构建查询参数
    const params = new URLSearchParams();
    if (limit && limit > 0) {
      params.append('limit', limit.toString());
    }
    
    const url = limit && limit > 0 
      ? `${backendUrl}/api/tweets?${params.toString()}`
      : `${backendUrl}/api/tweets`;
    
    console.log('[XScan API] 📤 请求后端推文数据，URL:', url);
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch tweets: ${response.statusText}`);
    }

    const data = await response.json();
    const tweets = data.tweets || [];
    console.log('[XScan API] 📥 后端返回推文数量:', tweets.length);
    
    // 检查是否有分页信息
    if (data.total !== undefined) {
      console.log('[XScan API] 📊 后端返回总数:', data.total);
    }
    
    return tweets;
  } catch (error) {
    console.error('Error fetching tweets from backend:', error);
    throw error;
  }
}

/**
 * 检查后端连接状态
 */
export async function checkBackendConnection(): Promise<boolean> {
  try {
    const backendUrl = CLOUD_BACKEND_URL;
    const response = await fetch(`${backendUrl}/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(5000), // 5秒超时
    });
    return response.ok;
  } catch (error) {
    return false;
  }
}

/**
 * List 信息接口
 */
export interface ListInfo {
  id: string;
  name: string;
  tag: string;
  offeredBy: string;
}

/**
 * 创建 List 的请求接口
 */
export interface CreateListRequest {
  id: string;  // List ID
  tag: string;  // Tag: 8个可选Tag之一
  name: string;  // List 名称（用户输入）
  offeredBy?: string;  // Optional offeredBy
}

/**
 * 从后端获取 Lists 列表
 */
export async function fetchLists(): Promise<ListInfo[]> {
  try {
    const backendUrl = CLOUD_BACKEND_URL;
    const response = await fetch(`${backendUrl}/api/lists`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch lists: ${response.statusText}`);
    }

    const data = await response.json();
    return data.lists || [];
  } catch (error) {
    console.error('Error fetching lists from backend:', error);
    throw error;
  }
}

/**
 * KOL 信息接口
 */
export interface KOLInfo {
  id: string;
  name: string;
  handle: string; // 例如: @elonmusk 或 elonmusk
  description?: string;
  following?: number; // 关注数
  followed?: number; // 粉丝数
  createdAt?: string;
  updatedAt?: string;
}

/**
 * 创建 KOL 的请求接口
 */
export interface CreateKOLRequest {
  name: string;
  handle: string;
  description?: string;
  following?: number;
  followed?: number;
}

/**
 * 从后端获取 KOL 列表
 */
export async function fetchKOLs(): Promise<KOLInfo[]> {
  try {
    const backendUrl = CLOUD_BACKEND_URL;
    const response = await fetch(`${backendUrl}/api/kol`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch KOLs: ${response.statusText}`);
    }

    const data = await response.json();
    return data.kols || [];
  } catch (error) {
    console.error('Error fetching KOLs from backend:', error);
    throw error;
  }
}

/**
 * 创建新的 KOL 到后端
 */
export async function createKOL(kolData: CreateKOLRequest): Promise<KOLInfo> {
  const backendUrl = CLOUD_BACKEND_URL;
  console.log('[XScan API] 📤 准备创建 KOL 到后端');
  console.log('[XScan API] 📍 后端 URL:', `${backendUrl}/api/kol`);
  console.log('[XScan API] 📦 请求数据:', kolData);
  
  try {
    const response = await fetch(`${backendUrl}/api/kol`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(kolData),
    });

    console.log('[XScan API] 📥 收到响应，状态码:', response.status, response.statusText);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[XScan API] ❌ 创建 KOL 失败，响应内容:', errorText);
      throw new Error(`Failed to create KOL: ${response.status} ${response.statusText} - ${errorText}`);
    }

    const responseData = await response.json();
    console.log('[XScan API] ✅ KOL 创建成功，响应数据:', responseData);
    return responseData.kol || responseData;
  } catch (error) {
    console.error('[XScan API] ❌ 创建 KOL 时出错:', error);
    throw error;
  }
}

/**
 * 创建新的 List 到后端
 */
export async function createList(listData: CreateListRequest): Promise<void> {
  const backendUrl = CLOUD_BACKEND_URL;
  console.log('[XScan API] 📤 准备创建 List 到后端');
  console.log('[XScan API] 📍 后端 URL:', `${backendUrl}/api/lists`);
  console.log('[XScan API] 📦 请求数据:', listData);
  console.log('[XScan API] 📦 请求数据详情:', {
    id: listData.id,
    tag: listData.tag,
    name: listData.name,
    nameLength: listData.name?.length || 0,
    nameType: typeof listData.name,
  });
  
  // 确保 name 字段存在且不为空
  if (!listData.name || listData.name.trim() === '') {
    throw new Error('List name 不能为空');
  }
  
  // 构造请求体，确保所有字段都被包含
  const requestBody = {
    id: listData.id.trim(),
    tag: listData.tag,
    name: listData.name.trim(), // 确保使用trim后的name
    ...(listData.offeredBy && { offeredBy: listData.offeredBy }),
  };
  
  console.log('[XScan API] 📦 最终请求体:', requestBody);
  console.log('[XScan API] 📦 请求体 JSON:', JSON.stringify(requestBody));
  
  try {
    const response = await fetch(`${backendUrl}/api/lists`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    console.log('[XScan API] 📥 收到响应，状态码:', response.status, response.statusText);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[XScan API] ❌ 响应错误:', errorText);
      throw new Error(`Failed to create list: ${response.status} ${response.statusText} - ${errorText}`);
    }
    
    const responseData = await response.json();
    console.log('[XScan API] ✅ List 创建成功，响应数据:', responseData);
  } catch (error) {
    console.error('[XScan API] ❌ 创建 List 时出错:', error);
    if (error instanceof Error) {
      console.error('[XScan API] 错误消息:', error.message);
    }
    throw error;
  }
}

