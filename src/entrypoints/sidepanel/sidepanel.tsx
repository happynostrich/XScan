import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { useTweetStore } from '../../stores/tweetStore';
import { fetchTweetsFromBackend, checkBackendConnection } from '../../services/api';
import { TweetCard } from '../../components/TweetCard';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { browser } from 'wxt/browser';
import { getMinLikesPlusRetweets, getMinHeatScore, getMinQuality } from '../../config/filter';
import '../../styles/globals.css';

// 可选的 Tag 列表
const AVAILABLE_TAGS = ['AI', 'Crypto', 'Prediction Market', 'Politics', 'Economy', 'Tech', 'Culture', 'Business'] as const;
type Tag = typeof AVAILABLE_TAGS[number];

function SidepanelApp() {
  const {
    tweets,
    loading,
    error,
    backendConnected,
    setTweets,
    setLoading,
    setError,
    setBackendConnected,
    clearError,
  } = useTweetStore();

  const [showSettings, setShowSettings] = useState<boolean>(false);

  // Tag 选择状态
  const [selectedTags, setSelectedTags] = useState<Set<Tag>>(new Set(['AI'])); // 默认选择 AI
  
  // 时间范围选择状态（用于加载旧帖）
  const [timeRangeDays, setTimeRangeDays] = useState<number>(2); // 默认2天（用于加载旧帖）
  const [isRefreshPaused, setIsRefreshPaused] = useState<boolean>(false); // 是否暂停刷新
  

  // 过滤和排序推文：
  // 1. 时间范围内的推文（根据用户选择：2天、3天、5天、7天，仅在加载旧帖时使用）
  // 2. Tag 包含在用户选择范围内
  // 3. status !== 'REJECTED'
  // 4. (点赞+转发 > 阈值) 或者 (heatScore > 阈值)
  // 5. quality > 阈值
  // 6. 按发表时间倒序（最新的在前）
  // 注意：timeRangeDays 仅在加载旧帖时使用，缺省模式下不进行时间过滤
  const now = new Date();
  const timeRangeAgo = isRefreshPaused 
    ? new Date(now.getTime() - timeRangeDays * 24 * 60 * 60 * 1000)
    : null; // 缺省模式下不限制时间范围
  const minLikesPlusRetweets = getMinLikesPlusRetweets();
  const minHeatScore = getMinHeatScore();
  const minQuality = getMinQuality();
  
  const filteredTweets = tweets
    .filter((tweet) => {
      // 1. 时间范围内的推文（仅在加载旧帖模式下进行时间过滤）
      if (isRefreshPaused && timeRangeAgo) {
        const tweetDate = new Date(tweet.createdAt);
        const isDateValid = !isNaN(tweetDate.getTime());
        
        if (!isDateValid) {
          console.warn('[XScan Sidepanel] ⚠️ 推文日期无效:', tweet.id, 'createdAt:', tweet.createdAt);
          return false;
        }
        
        if (tweetDate < timeRangeAgo) {
          const hoursDiff = (timeRangeAgo.getTime() - tweetDate.getTime()) / (1000 * 60 * 60);
          // 只记录前几条被过滤的，避免日志过多
          if (tweets.indexOf(tweet) < 3) {
            console.log('[XScan Sidepanel] ⏰ 推文超过时间范围被过滤:', {
              id: tweet.id,
              createdAt: tweet.createdAt,
              tweetDate: tweetDate.toISOString(),
              timeRangeAgo: timeRangeAgo.toISOString(),
              '超过小时数': hoursDiff.toFixed(2),
              '选择的天数': timeRangeDays,
            });
          }
          return false;
        }
      }
      
      // 2. Tag 包含在用户选择范围内（如果推文有 tag，必须在选中范围内；如果没有 tag，暂时允许通过以便调试）
      if (tweet.tag) {
        if (!selectedTags.has(tweet.tag as Tag)) {
          return false;
        }
      }
      // 注意：如果推文没有 tag 字段，暂时允许通过（后续可以根据需求调整）
      
      // 3. status !== 'REJECTED'
      if (tweet.status === 'REJECTED') {
        return false;
      }
      
      // 4. (点赞+转发 > 阈值) 或者 (heatScore > 阈值)
      const likesPlusRetweets = (tweet.metrics.likes || 0) + (tweet.metrics.retweets || 0);
      const hasEnoughEngagement = likesPlusRetweets > minLikesPlusRetweets;
      const hasHighHeatScore = (tweet.heatScore || 0) > minHeatScore;
      
      if (!hasEnoughEngagement && !hasHighHeatScore) {
        return false;
      }
      
      // 5. quality > 阈值
      const quality = (tweet as any).quality || 0;
      if (quality <= minQuality) {
        return false;
      }
      
      return true;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  
  // 调试日志：记录过滤结果
  useEffect(() => {
      if (tweets.length > 0) {
        const now = new Date();
        const timeRangeAgoDebug = isRefreshPaused 
          ? new Date(now.getTime() - timeRangeDays * 24 * 60 * 60 * 1000)
          : null;
      
        // 统计各过滤条件
        const timeFiltered = timeRangeAgoDebug 
          ? tweets.filter(t => {
              const d = new Date(t.createdAt);
              return isNaN(d.getTime()) || d < timeRangeAgoDebug;
            }).length
          : 0; // 缺省模式下不进行时间过滤
      
      const tagFiltered = tweets.filter(t => {
        if (!t.tag) return false;
        return !selectedTags.has(t.tag as Tag);
      }).length;
      
      const statusFiltered = tweets.filter(t => t.status === 'REJECTED').length;
      
      const engagementFiltered = tweets.filter(t => {
        const likesPlusRetweets = (t.metrics.likes || 0) + (t.metrics.retweets || 0);
        const hasEnoughEngagement = likesPlusRetweets > minLikesPlusRetweets;
        const hasHighHeatScore = (t.heatScore || 0) > minHeatScore;
        return !hasEnoughEngagement && !hasHighHeatScore;
      }).length;
      
      const qualityFiltered = tweets.filter(t => {
        const quality = (t as any).quality || 0;
        return quality <= minQuality;
      }).length;
      
        console.log('[XScan Sidepanel] 🔍 过滤统计:', {
          '总推文数': tweets.length,
          '过滤后数量': filteredTweets.length,
          '当前时间': now.toISOString(),
          '刷新模式': isRefreshPaused ? '加载旧帖（已暂停）' : '缺省（自动刷新）',
          '时间范围': isRefreshPaused ? `${timeRangeDays}天` : '不限制',
          '时间范围起点': timeRangeAgoDebug ? timeRangeAgoDebug.toISOString() : '不限制',
        '各条件过滤数量': {
          '时间过滤': timeFiltered,
          'Tag过滤': tagFiltered,
          '状态过滤': statusFiltered,
          '互动过滤': engagementFiltered,
          '质量过滤': qualityFiltered,
        },
        '选中的Tags': Array.from(selectedTags),
        '阈值': {
          '点赞转发': minLikesPlusRetweets,
          '热度分数': minHeatScore,
          '质量分数': minQuality,
        },
      });
      
      // 如果有推文但过滤后为空，显示详细分析
      if (tweets.length > 0 && filteredTweets.length === 0) {
        console.warn('[XScan Sidepanel] ⚠️ 所有推文都被过滤掉了，详细分析：');
        tweets.slice(0, 5).forEach((t, idx) => {
          const d = new Date(t.createdAt);
          const hoursAgo = (now.getTime() - d.getTime()) / (1000 * 60 * 60);
          const likesPlusRetweets = (t.metrics.likes || 0) + (t.metrics.retweets || 0);
          const quality = (t as any).quality || 0;
          console.warn(`推文 ${idx + 1}:`, {
            id: t.id,
            createdAt: t.createdAt,
            '距离现在小时数': hoursAgo.toFixed(2),
            tag: t.tag,
            status: t.status,
            likesPlusRetweets,
            heatScore: t.heatScore,
            quality,
            '是否通过时间检查': !timeRangeAgoDebug || (!isNaN(d.getTime()) && d >= timeRangeAgoDebug),
            '是否通过Tag检查': !t.tag || selectedTags.has(t.tag as Tag),
            '是否通过状态检查': t.status !== 'REJECTED',
            '是否通过互动检查': likesPlusRetweets > minLikesPlusRetweets || (t.heatScore || 0) > minHeatScore,
            '是否通过质量检查': quality > minQuality,
          });
        });
      }
    }
  }, [tweets, selectedTags, minLikesPlusRetweets, minHeatScore, minQuality, isRefreshPaused, timeRangeDays]);

  // 从后端获取推文数据
  const fetchTweets = async (limit?: number) => {
    try {
      setLoading(true);
      clearError();

      // 检查后端连接
      const connected = await checkBackendConnection();
      setBackendConnected(connected);

      if (!connected) {
        setError('后端连接失败');
        return;
      }

      // 如果没有指定limit，使用默认值1000条
      const fetchLimit = limit ?? 1000;
      const fetchedTweets = await fetchTweetsFromBackend(fetchLimit);
      console.log('[XScan Sidepanel] 📊 从后端获取到推文数量:', fetchedTweets.length);
      if (fetchedTweets.length > 0) {
        // 计算时间范围
        const now = new Date();
        const times = fetchedTweets.map(t => {
          const d = new Date(t.createdAt);
          const hoursAgo = (now.getTime() - d.getTime()) / (1000 * 60 * 60);
          return hoursAgo;
        }).sort((a, b) => a - b);
        const oldestHours = times[0];
        const newestHours = times[times.length - 1];
        
        console.log('[XScan Sidepanel] 📋 推文时间范围:', {
          总数量: fetchedTweets.length,
          最早推文: `${oldestHours.toFixed(2)}小时前`,
          最新推文: `${newestHours.toFixed(2)}小时前`,
          第一条推文示例: {
            id: fetchedTweets[0].id,
            tag: fetchedTweets[0].tag,
            status: fetchedTweets[0].status,
            createdAt: fetchedTweets[0].createdAt,
            likes: fetchedTweets[0].metrics.likes,
            retweets: fetchedTweets[0].metrics.retweets,
            heatScore: fetchedTweets[0].heatScore,
          },
        });
      }
      setTweets(fetchedTweets);
    } catch (err) {
      console.error('Error fetching tweets:', err);
      setError(err instanceof Error ? err.message : '获取数据失败');
    } finally {
      setLoading(false);
    }
  };

  // 加载旧帖功能
  const handleLoadOldTweets = async () => {
    if (isRefreshPaused) {
      // 恢复刷新模式
      setIsRefreshPaused(false);
      // 重新加载默认数据（1000条）
      await fetchTweets(1000);
    } else {
      // 加载旧帖模式
      const limit = timeRangeDays * 1500;
      setIsRefreshPaused(true);
      await fetchTweets(limit);
    }
  };

  // 记录用户启动（仅执行一次）
  const recordUserBoot = async () => {
    try {
      const version = chrome.runtime.getManifest().version;
      const backendUrl = (import.meta as any).env?.WXT_PUBLIC_CLOUD_BACKEND_URL || 'https://xscan.movingapostle.workers.dev';
      
      await fetch(`${backendUrl}/api/boot`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ version }),
      });
      
      console.log('[XScan Sidepanel] ✅ Boot record sent successfully');
    } catch (err) {
      // 静默失败，不影响主流程
      console.warn('[XScan Sidepanel] ⚠️ Failed to record boot:', err);
    }
  };

  // 初始化加载和定时刷新（每2分钟）
  useEffect(() => {
    console.log('[XScan Sidepanel] ⚡ Sidepanel 已启动');
    console.log('[XScan Sidepanel] 📝 从后端数据库读取推文内容');
    
    // 记录用户启动（仅在组件挂载时执行一次）
    recordUserBoot();
    
    // 立即加载一次（默认1000条）
    fetchTweets(1000);

    // 只有在未暂停刷新时才设置定时刷新
    if (!isRefreshPaused) {
      const interval = setInterval(() => {
        if (!isRefreshPaused) {
          fetchTweets(1000);
        }
      }, 2 * 60 * 1000);

      return () => {
        clearInterval(interval);
      };
    }
  }, [isRefreshPaused]);


  // 后台检查后端连接状态（不显示在UI）
  useEffect(() => {
    const checkConnection = async () => {
      const connected = await checkBackendConnection();
      setBackendConnected(connected);
    };
    checkConnection();
    // 每30秒检查一次连接状态
    const connectionInterval = setInterval(checkConnection, 30 * 1000);
    return () => clearInterval(connectionInterval);
  }, []);

  // 从 storage 加载保存的设置
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const result = await browser.storage.local.get([
          'selectedTags',
          'timeRangeDays',
        ]);
        // 加载 Tag 选择
        if (result.selectedTags && Array.isArray(result.selectedTags)) {
          const tagsSet = new Set<Tag>(result.selectedTags.filter((tag: string) => AVAILABLE_TAGS.includes(tag as Tag)));
          if (tagsSet.size > 0) {
            setSelectedTags(tagsSet);
            console.log('[XScan Sidepanel] ✅ 从 storage 加载 Tag 选择:', Array.from(tagsSet));
          }
        }
        // 加载时间范围选择（用于加载旧帖）
        if (result.timeRangeDays && typeof result.timeRangeDays === 'number' && [2, 3, 5, 7].includes(result.timeRangeDays)) {
          setTimeRangeDays(result.timeRangeDays);
          console.log('[XScan Sidepanel] ✅ 从 storage 加载时间范围:', result.timeRangeDays, '天');
        }
        // 加载刷新暂停状态
        if (result.isRefreshPaused !== undefined && result.isRefreshPaused !== null) {
          setIsRefreshPaused(!!result.isRefreshPaused);
          console.log('[XScan Sidepanel] ✅ 从 storage 加载刷新状态:', result.isRefreshPaused ? '已暂停' : '正常');
        }
      } catch (error) {
        console.error('[XScan Sidepanel] ❌ 加载设置失败:', error);
      }
    };
    loadSettings();
  }, []);

  // 保存 Tag 选择和时间范围到 storage
  useEffect(() => {
    if (selectedTags.size > 0) {
      browser.storage.local.set({ selectedTags: Array.from(selectedTags) }).catch(err => {
        console.error('[XScan Sidepanel] ❌ 保存 Tag 选择失败:', err);
      });
    }
  }, [selectedTags]);
  
  useEffect(() => {
    browser.storage.local.set({ timeRangeDays }).catch(err => {
      console.error('[XScan Sidepanel] ❌ 保存时间范围失败:', err);
    });
  }, [timeRangeDays]);
  
  // 保存刷新暂停状态到 storage
  useEffect(() => {
    browser.storage.local.set({ isRefreshPaused }).catch(err => {
      console.error('[XScan Sidepanel] ❌ 保存刷新状态失败:', err);
    });
  }, [isRefreshPaused]);
  

  // 切换 Tag 选择
  const toggleTag = (tag: Tag) => {
    setSelectedTags(prev => {
      const newSet = new Set(prev);
      if (newSet.has(tag)) {
        newSet.delete(tag);
      } else {
        newSet.add(tag);
      }
      return newSet;
    });
  };

  // 全选 / 全不选 Tag
  const handleSelectAllTags = () => {
    setSelectedTags(new Set(AVAILABLE_TAGS));
  };

  const handleDeselectAllTags = () => {
    setSelectedTags(new Set());
  };
  return (
    <div className="w-full h-screen sidepanel-container text-white" style={{ overflowY: 'scroll', overflowX: 'hidden' }}>
      {/* 头部 */}
      <div className="sticky top-0 z-10 border-b border-twitter-border" style={{ background: 'rgba(30, 30, 30, 0.75)', backdropFilter: 'blur(15px)', WebkitBackdropFilter: 'blur(15px)' }}>
        <div className="p-4">
          {/* 设置按钮 */}
          <div>
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="text-xs text-blue-400 hover:text-blue-300 underline"
            >
              {showSettings ? '隐藏设置' : '设置'}
            </button>
          </div>

          {/* 设置区域 */}
          {showSettings && (
            <div className="mt-3 p-3 rounded border border-twitter-border" style={{ background: 'rgba(47, 51, 54, 0.5)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)' }}>
              {/* Tag 选择器 */}
              <div className="mb-4 pb-4 border-b border-twitter-border">
                <h4 className="text-sm font-semibold mb-3 text-white">Tag 选择</h4>
                <p className="text-xs text-gray-300 mb-2">
                  选择你感兴趣的领域（可多选）
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {/* 全选 / 全不选 */}
                  <label className="flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      onChange={handleSelectAllTags}
                      checked={selectedTags.size === AVAILABLE_TAGS.length}
                      className="mr-2"
                    />
                    <span className="text-xs text-white">Select ALL</span>
                  </label>
                  <label className="flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      onChange={handleDeselectAllTags}
                      checked={selectedTags.size === 0}
                      className="mr-2"
                    />
                    <span className="text-xs text-white">Deselect ALL</span>
                  </label>

                  {/* 具体 Tag 选项 */}
                  {AVAILABLE_TAGS.map((tag) => (
                    <label key={tag} className="flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedTags.has(tag)}
                        onChange={() => toggleTag(tag)}
                        className="mr-2"
                      />
                      <span className="text-xs text-white">{tag}</span>
                    </label>
                  ))}
                </div>
                {selectedTags.size === 0 && (
                  <p className="text-xs text-red-400 mt-2">⚠️ 至少选择一个 Tag</p>
                )}
              </div>

              {/* 加载旧帖 */}
              <div>
                <h4 className="text-sm font-semibold mb-3 text-white">加载旧帖</h4>
                <p className="text-xs text-gray-300 mb-2">
                  选择时间范围并加载更多历史推文（将暂停自动刷新）
                </p>
                <div className="space-y-3">
                  <div className="flex gap-3">
                    {[2, 3, 5, 7].map((days) => (
                      <label key={days} className="flex items-center cursor-pointer">
                        <input
                          type="radio"
                          name="timeRange"
                          value={days}
                          checked={timeRangeDays === days}
                          onChange={(e) => setTimeRangeDays(Number(e.target.value))}
                          className="mr-2"
                          disabled={isRefreshPaused}
                        />
                        <span className="text-xs text-white">{days}天</span>
                      </label>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleLoadOldTweets}
                    className="px-3 py-1 text-xs bg-twitter-blue hover:bg-blue-600 text-white rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isRefreshPaused ? '恢复刷新' : '加载旧帖'}
                  </button>
                  {isRefreshPaused && (
                    <p className="text-xs text-yellow-400">
                      ⚠️ 自动刷新已暂停，点击"恢复刷新"恢复自动刷新模式
                    </p>
                  )}
                </div>
              </div>
                  </div>
          )}

        </div>
      </div>

      {/* 错误提示 */}
      {error && <ErrorMessage message={error} onDismiss={clearError} />}

      {/* 推文内容区 */}
      {loading && tweets.length === 0 ? (
        <LoadingSpinner />
      ) : filteredTweets.length === 0 ? (
        <div className="p-8 text-center text-gray-300">
          <p>暂无符合条件的推文</p>
          <p className="text-sm mt-2">
            （仅显示{timeRangeDays}天内、Tag在选中范围内、状态非REJECTED、且（点赞+转发&gt;{minLikesPlusRetweets} 或 热度分数&gt;{minHeatScore}）、且质量分数&gt;{minQuality}的推文）
          </p>
        </div>
      ) : (
        <div>
          {filteredTweets.map((tweet) => (
            <TweetCard key={tweet.id} tweet={tweet} />
          ))}
        </div>
      )}

      {/* 底部状态 */}
      <div className="p-4 flex items-center justify-between text-xs text-gray-300 border-t border-twitter-border">
        <div className="truncate">
          共 {filteredTweets.length} 条推文 · 自动刷新: 每 2 分钟
        </div>
        <a
          href="https://x.com/a4_dao"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1 flex-shrink-0"
        >
          <span>关注作者</span>
          <img
            src="https://unavatar.io/x/a4_dao"
            alt="@a4_dao"
            className="w-6 h-6 rounded-full border border-twitter-border"
          />
        </a>
      </div>
    </div>
  );
}

const container = document.getElementById('root');
if (container) {
  try {
  const root = createRoot(container);
  root.render(<SidepanelApp />);
  } catch (e) {
    console.error('[XScan Sidepanel] ❌ 渲染 Sidepanel 时出错:', e);
  }
} else {
  console.error('[XScan Sidepanel] ❌ 找不到 root 容器，无法渲染 UI');
}

