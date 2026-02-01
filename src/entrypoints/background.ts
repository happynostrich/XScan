import { defineBackground } from 'wxt/sandbox';
import { fetchLists } from '../services/api';
import type { ListInfo } from '../services/api';

export default defineBackground(() => {
  // ============================================
  // 1. 设置侧边栏行为（最优先执行，绝对安全版本）
  // ============================================
  // 使用 try-catch 和存在性检查，防止 Service Worker 崩溃
  // 即使浏览器版本稍旧或权限加载有延迟，也不会导致脚本抛出 TypeError
  try {
    const chromeApi = (globalThis as any).chrome;
    // 只有在 API 存在时才设置行为
    if (typeof chromeApi !== 'undefined' && chromeApi.sidePanel && chromeApi.sidePanel.setPanelBehavior) {
      chromeApi.sidePanel
        .setPanelBehavior({ openPanelOnActionClick: true })
        .then(() => {
          console.log('[XScan Background] ✅ 侧边栏点击行为设置成功');
        })
        .catch((err: any) => {
          console.error('[XScan Background] ❌ 侧边栏设置失败:', err);
        });
    } else {
      console.warn('[XScan Background] ⚠️ 当前浏览器环境不支持 sidePanel API 或版本过低');
    }
  } catch (e: any) {
    console.error('[XScan Background] ❌ Service Worker 启动逻辑出错:', e);
    // 不抛出错误，避免 Service Worker 崩溃
  }

  // ============================================
  // 2. 监听安装事件（双保险）
  // ============================================
  try {
    const chromeApi = (globalThis as any).chrome;
    if (typeof chromeApi !== 'undefined' && chromeApi.runtime && chromeApi.runtime.onInstalled) {
      chromeApi.runtime.onInstalled.addListener(() => {
        console.log('[XScan Background] 📦 XScan 插件已安装/更新');
        // 安装时也尝试设置侧边栏行为（双保险）
        try {
          if (chromeApi.sidePanel && chromeApi.sidePanel.setPanelBehavior) {
            chromeApi.sidePanel
              .setPanelBehavior({ openPanelOnActionClick: true })
              .then(() => {
                console.log('[XScan Background] ✅ 安装时侧边栏行为设置成功');
              })
              .catch((err: any) => {
                console.error('[XScan Background] ❌ 安装时侧边栏设置失败:', err);
              });
          }
        } catch (err: any) {
          console.error('[XScan Background] ❌ 安装时设置侧边栏行为出错:', err);
        }
      });
    }
  } catch (e: any) {
    console.error('[XScan Background] ❌ 注册安装监听器失败:', e);
    // 不抛出错误，避免 Service Worker 崩溃
  }
  
  // ============================================
  // 3. 启动日志和环境检查
  // ============================================
  try {
    console.log('%c[XScan Background] ⚡⚡⚡ Background Script 已启动 ⚡⚡⚡', 'color: #00D9FF; font-size: 16px; font-weight: bold;');
    console.log('[XScan Background] 📍 当前时间:', new Date().toISOString());
    console.log('[XScan Background] ✅ Service Worker 环境检查:');
    console.log('  - self:', typeof self !== 'undefined' ? '✅' : '❌');
    console.log('  - browser:', typeof browser !== 'undefined' ? '✅' : '❌');
    console.log('  - chrome:', typeof (globalThis as any).chrome !== 'undefined' ? '✅' : '❌');
    console.log('  - fetch:', typeof fetch !== 'undefined' ? '✅' : '❌');
    console.log('  - console:', typeof console !== 'undefined' ? '✅' : '❌');
    console.log('  - sidePanel API:', typeof (globalThis as any).chrome?.sidePanel !== 'undefined' ? '✅' : '❌');
  } catch (startupError: any) {
    console.error('[XScan Background] ❌❌❌ 启动时发生错误 ❌❌❌');
    console.error('[XScan Background] ❌ 错误:', startupError);
    if (startupError instanceof Error) {
      console.error('[XScan Background] ❌ 错误消息:', startupError.message);
      console.error('[XScan Background] ❌ 错误堆栈:', startupError.stack);
    }
    // 即使启动时出错，也继续执行，避免 Service Worker 完全无法启动
  }
  
  // 添加错误处理，确保 Service Worker 不会因为错误而停止
  try {
    self.addEventListener('error', (event) => {
      console.error('[XScan Background] ❌ Service Worker 发生错误:', event.error);
      console.error('[XScan Background] ❌ 错误消息:', event.message);
      console.error('[XScan Background] ❌ 错误文件名:', event.filename);
      console.error('[XScan Background] ❌ 错误行号:', event.lineno);
      console.error('[XScan Background] ❌ 错误列号:', event.colno);
    });
    
    self.addEventListener('unhandledrejection', (event) => {
      console.error('[XScan Background] ❌ 未处理的 Promise 拒绝:', event.reason);
      if (event.reason instanceof Error) {
        console.error('[XScan Background] ❌ 错误堆栈:', event.reason.stack);
      }
    });
  } catch (listenerError) {
    console.error('[XScan Background] ❌ 注册错误监听器失败:', listenerError);
  }

  // ============================================
  // 4. 监听来自 sidepanel 的消息
  // ============================================
  // 添加异常捕获，确保消息监听器不会导致 Service Worker 崩溃
  try {
    browser.runtime.onMessage.addListener((message: any, sender: any, sendResponse: any) => {
      console.log('[XScan Background] 📨 收到消息，类型:', message?.type);
      console.log('[XScan Background] 📦 消息完整内容:', message);
      
      // 处理获取 Lists 的请求
      if (message.type === 'XSCAN_GET_LISTS_REQUEST') {
        console.log('[XScan Background] 📋 收到获取 Lists 请求');
        
        (async () => {
          try {
            const allLists = await fetchLists();
            console.log('[XScan Background] ✅ 获取到所有 Lists:', allLists.length, '个');
            
            // 过滤：只返回 offeredBy = '0Bitcrab' AND Tag = 'AI' 的 List
            const filteredLists = allLists.filter((list: ListInfo) => {
              return list.offeredBy === '0Bitcrab' && list.tag === 'AI';
            });
            
            console.log('[XScan Background] ✅ 过滤后的 Lists (offeredBy=0Bitcrab, Tag=AI):', filteredLists.length, '个');
            sendResponse({ success: true, lists: filteredLists });
          } catch (error) {
            console.error('[XScan Background] ❌ 获取 Lists 失败:', error);
            sendResponse({ 
              success: false, 
              error: error instanceof Error ? error.message : String(error) 
            });
          }
        })();
        
        return true; // 保持消息通道开放
      }
      
      // 处理 PING 消息（用于检查 Service Worker 是否可用）
      if (message.type === 'PING') {
        console.log('[XScan Background] 🏓 收到 PING 消息');
        sendResponse({ success: true, pong: true });
        return true;
      }
      
      // 保留其他消息类型的处理（如果需要）
      console.log('[XScan Background] ⚠️ 未识别的消息类型:', message?.type);
      return true;
    });
  } catch (messageListenerError: any) {
    console.error('[XScan Background] ❌ 注册消息监听器失败:', messageListenerError);
    // 不抛出错误，避免 Service Worker 崩溃
  }
  
  console.log('[XScan Background] ✅ 消息监听器已注册');
});
