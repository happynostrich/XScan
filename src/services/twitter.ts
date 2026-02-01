/**
 * Twitter 数据抓取服务
 * 从 X (Twitter) 的 GraphQL 接口抓取 List 数据
 */

export interface TwitterUser {
  id_str: string;
  name: string;
  screen_name: string;
  profile_image_url_https: string;
}

export interface TwitterTweet {
  id_str: string;
  full_text: string;
  created_at: string;
  favorite_count: number;
  retweet_count: number;
  reply_count: number;
  quote_count: number;
  user: TwitterUser;
  retweeted_status_result?: {
    result: {
      rest_id: string;
      legacy: {
        id_str: string;
        full_text: string;
        created_at: string;
        favorite_count: number;
        retweet_count: number;
        user: TwitterUser;
      };
    };
  };
  entities?: {
    urls?: Array<{
      url: string;
      expanded_url: string;
      display_url: string;
    }>;
  };
}

export interface ProcessedTweet {
  id: string;
  text: string;
  createdAt: string;
  author: {
    id: string;
    name: string;
    handle: string;
    avatar: string;
  };
  metrics: {
    likes: number;
    retweets: number;
    replies: number;
    quotes: number;
  };
  url: string;
  isRetweet: boolean;
  originalTweet?: ProcessedTweet;
  media?: Array<{
    type: 'photo' | 'video' | 'animated_gif';
    url: string;
    preview_url?: string;
    alt_text?: string;
  }>;
}

// 预设的 List ID
export const PRESET_LIST_IDS = [
  '2002225286029451276',
  '2002353278546530731',
  '2002354026449719470',
  '2002354552469926165',
  '2002355125759906025',
];

/**
 * 递归提取转发的原始推文
 */
function extractOriginalTweet(tweet: TwitterTweet): ProcessedTweet | null {
  if (!tweet.retweeted_status_result?.result) {
    return null;
  }

  const retweet = tweet.retweeted_status_result.result;
  const legacy = retweet.legacy;

  return {
    id: legacy.id_str || retweet.rest_id,
    text: legacy.full_text || '',
    createdAt: legacy.created_at,
    author: {
      id: legacy.user.id_str,
      name: legacy.user.name,
      handle: legacy.user.screen_name,
      avatar: legacy.user.profile_image_url_https,
    },
    metrics: {
      likes: legacy.favorite_count || 0,
      retweets: legacy.retweet_count || 0,
      replies: 0,
      quotes: 0,
    },
    url: `https://twitter.com/${legacy.user.screen_name}/status/${legacy.id_str}`,
    isRetweet: false,
  };
}

/**
 * 处理单个推文数据
 */
function processTweet(tweet: TwitterTweet): ProcessedTweet {
  const legacy = (tweet as any).legacy || tweet;
  const result = (tweet as any).result || tweet;

  const tweetId = legacy.id_str || result?.rest_id || tweet.id_str;
  const fullText = legacy.full_text || tweet.full_text || '';

  // ===== 作者解析逻辑 =====
  // 1. 先看 legacy.user / tweet.user（某些旧接口会直接带 user）
  let user: any = (legacy as any).user || (tweet as any).user;

  // 2. 再从 core.user_results 里尝试多种常见结构
  if (!user && (result as any)?.core?.user_results) {
    const ur: any = (result as any).core.user_results;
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

  // 3. 如果还是拿不到 user，进行一次深度搜索兜底
  if (!user) {
    // 在 tweet 对象中深度搜索包含 screen_name 或 name 字段的对象
    const deepSearchUser = (obj: any, depth: number = 0): any => {
      if (!obj || typeof obj !== 'object' || depth > 8) return null;

      // 命中一个“看起来像用户”的对象
      if (
        (typeof (obj as any).screen_name === 'string' && (obj as any).screen_name.length > 0) ||
        (typeof (obj as any).name === 'string' && (obj as any).name.length > 0)
      ) {
        return obj;
      }

      for (const key of Object.keys(obj)) {
        const value = (obj as any)[key];
        const found = deepSearchUser(value, depth + 1);
        if (found) {
          return found;
        }
      }

      return null;
    };

    const searchedUser = deepSearchUser(tweet);
    if (searchedUser) {
      user = searchedUser;
      console.log(
        '[XScan] 🟢 通过深度搜索找到了用户:',
        searchedUser.screen_name || searchedUser.name || searchedUser.id_str,
      );
    } else {
      // 仍然失败时，打印完整 tweet JSON 方便你在控制台查看真实结构
      console.warn(
        '[XScan ProcessTweet] ⚠️ 无法从 tweet 中解析作者信息，tweet id:',
        tweetId,
      );
      console.log('[DEBUG_JSON]', JSON.stringify(tweet, null, 2));
    }
  }

  // 4. avatar 可能在其他对象里，做一次基于 id/screen_name 的深度搜索兜底
  let avatarUrl: string = user?.profile_image_url_https || '';

  if (!avatarUrl && user) {
    const targetId = (user as any).id_str;
    const targetScreenName = (user as any).screen_name;

    const deepSearchAvatar = (obj: any, depth: number = 0): string | null => {
      if (!obj || typeof obj !== 'object' || depth > 8) return null;

      if (
        typeof (obj as any).profile_image_url_https === 'string' &&
        (obj as any).profile_image_url_https.length > 0
      ) {
        const sameId =
          targetId && (obj as any).id_str && (obj as any).id_str === targetId;
        const sameScreenName =
          targetScreenName &&
          (obj as any).screen_name &&
          (obj as any).screen_name === targetScreenName;

        if (sameId || sameScreenName) {
          return (obj as any).profile_image_url_https;
        }
      }

      for (const key of Object.keys(obj)) {
        const value = (obj as any)[key];
        const found = deepSearchAvatar(value, depth + 1);
        if (found) return found;
      }

      return null;
    };

    const foundAvatar = deepSearchAvatar(tweet);
    if (foundAvatar) {
      avatarUrl = foundAvatar;
      console.log(
        '[XScan] 🟢 通过深度搜索找到了 avatar:',
        foundAvatar,
        'for user:',
        targetScreenName || targetId,
      );
    }
  }

  // 5. 仍然拿不到 avatar 时，使用 https://x.com/<handle>/photo 作为兜底头像 URL
  if (!avatarUrl && user?.screen_name) {
    avatarUrl = `https://x.com/${user.screen_name}/photo`;
    console.log(
      '[XScan] 🟢 使用 handle 构造头像 URL:',
      avatarUrl,
      'for user:',
      user.screen_name,
    );
  }
  // 提取 URL
  const entities = legacy.entities || tweet.entities;
  const tweetUrl = entities?.urls?.[0]?.expanded_url || 
    `https://twitter.com/${user?.screen_name}/status/${tweetId}`;

  const processed: ProcessedTweet = {
    id: tweetId,
    text: fullText,
    createdAt: legacy.created_at || tweet.created_at,
    author: {
      id: user?.id_str || '',
      name: user?.name || '',
      handle: user?.screen_name || '',
      avatar: avatarUrl || '',
    },
    metrics: {
      likes: legacy.favorite_count || tweet.favorite_count || 0,
      retweets: legacy.retweet_count || tweet.retweet_count || 0,
      replies: legacy.reply_count || tweet.reply_count || 0,
      quotes: legacy.quote_count || tweet.quote_count || 0,
    },
    url: tweetUrl,
    isRetweet: !!tweet.retweeted_status_result,
  };

  // 如果是转发，提取原始推文
  if (tweet.retweeted_status_result) {
    processed.originalTweet = extractOriginalTweet(tweet);
  }

  return processed;
}

/**
 * 过滤 24 小时内的推文
 */
function filterRecentTweets(tweets: ProcessedTweet[]): ProcessedTweet[] {
  const now = Date.now();
  const twentyFourHoursAgo = now - 24 * 60 * 60 * 1000;

  return tweets.filter((tweet) => {
    const tweetTime = new Date(tweet.createdAt).getTime();
    return tweetTime >= twentyFourHoursAgo;
  });
}

/**
 * 从 GraphQL 响应中提取推文数据
 */
export function extractTweetsFromResponse(response: any): ProcessedTweet[] {
  const tweets: ProcessedTweet[] = [];

  try {
    console.log('[XScan Extract] 🔍 开始解析响应数据结构...');
    console.log('[XScan Extract] 📦 响应顶层键:', Object.keys(response || {}));
    
    // 尝试多种可能的数据结构路径
    let instructions: any[] = [];
    
    // 路径1: response.data.list.tweets_timeline.timeline.instructions
    if (response?.data?.list?.tweets_timeline?.timeline?.instructions) {
      instructions = response.data.list.tweets_timeline.timeline.instructions;
      console.log('[XScan Extract] ✅ 找到路径1: data.list.tweets_timeline.timeline.instructions');
    }
    // 路径2: response.data.list.timeline.instructions
    else if (response?.data?.list?.timeline?.instructions) {
      instructions = response.data.list.timeline.instructions;
      console.log('[XScan Extract] ✅ 找到路径2: data.list.timeline.instructions');
    }
    // 路径3: response.data.threaded_conversation_with_injections_v2.timeline.instructions
    else if (response?.data?.threaded_conversation_with_injections_v2?.timeline?.instructions) {
      instructions = response.data.threaded_conversation_with_injections_v2.timeline.instructions;
      console.log('[XScan Extract] ✅ 找到路径3: data.threaded_conversation_with_injections_v2.timeline.instructions');
    }
    // 路径4: response.data.user.tweets_timeline.timeline.instructions
    else if (response?.data?.user?.tweets_timeline?.timeline?.instructions) {
      instructions = response.data.user.tweets_timeline.timeline.instructions;
      console.log('[XScan Extract] ✅ 找到路径4: data.user.tweets_timeline.timeline.instructions');
    }
    // 路径5: 直接查找 instructions
    else if (response?.data?.instructions) {
      instructions = response.data.instructions;
      console.log('[XScan Extract] ✅ 找到路径5: data.instructions');
    }
    // 路径6: 尝试查找所有可能的 timeline 路径
    else {
      console.log('[XScan Extract] ⚠️  未找到标准路径，尝试深度搜索...');
      const searchForInstructions = (obj: any, path: string = ''): any[] => {
        if (!obj || typeof obj !== 'object') return [];
        
        if (Array.isArray(obj.instructions)) {
          console.log(`[XScan Extract] ✅ 在路径 ${path} 找到 instructions`);
          return obj.instructions;
        }
        
        for (const key in obj) {
          if (obj.hasOwnProperty(key) && typeof obj[key] === 'object') {
            const result = searchForInstructions(obj[key], path ? `${path}.${key}` : key);
            if (result.length > 0) return result;
          }
        }
        
        return [];
      };
      
      instructions = searchForInstructions(response);
    }
    
    console.log(`[XScan Extract] 📊 找到 ${instructions.length} 条 instructions`);
    
    for (let i = 0; i < instructions.length; i++) {
      const instruction = instructions[i];
      console.log(`[XScan Extract] 🔍 处理 instruction ${i + 1}/${instructions.length}, type: ${instruction?.type}`);
      
      if (instruction.type === 'TimelineAddEntries') {
        const entries = instruction.entries || [];
        console.log(`[XScan Extract] 📝 找到 ${entries.length} 个 entries`);
        
        for (let j = 0; j < entries.length; j++) {
          const entry = entries[j];
          
          // 尝试多种 entry 结构
          let itemContent = null;
          
          if (entry.content?.entryType === 'TimelineTimelineItem') {
            itemContent = entry.content.itemContent;
          } else if (entry.content?.itemContent) {
            itemContent = entry.content.itemContent;
          } else if (entry.content?.items) {
            // 某些情况下 content 是数组
            for (const contentItem of entry.content.items) {
              if (contentItem.itemContent) {
                itemContent = contentItem.itemContent;
                break;
              }
            }
          }
          
          if (itemContent?.tweet_results?.result) {
            // tweet_results.result 中包含 legacy（推文本体）和 core.user_results（作者信息）等字段
            const tweetResult = itemContent.tweet_results.result;
            const legacy = tweetResult.legacy || tweetResult;

            try {
              console.log(
                `[XScan Extract] ✅ 提取到推文: ${legacy?.id_str || legacy?.id || 'unknown'}`
              );

              // 直接把 tweetResult 传给 processTweet，这样内部可以同时访问 legacy 和 core.user_results
              const processed = processTweet(tweetResult as any as TwitterTweet);

              if (!processed.author.name && !processed.author.handle) {
                console.warn(
                  '[XScan Extract] ⚠️ 提取到的作者信息为空，tweet id:',
                  processed.id
                );
              }

              tweets.push(processed);
            } catch (err) {
              console.error('[XScan Extract] ❌ 处理单条推文失败:', err);
            }
          }
        }
      }
    }
    
    console.log(`[XScan Extract] 📊 总共提取到 ${tweets.length} 条推文（过滤前）`);
  } catch (error) {
    console.error('[XScan Extract] ❌ 提取推文时出错:', error);
    console.error('[XScan Extract] 错误堆栈:', error instanceof Error ? error.stack : 'N/A');
  }

  const filtered = filterRecentTweets(tweets);
  console.log(`[XScan Extract] 📊 过滤后剩余 ${filtered.length} 条推文（24小时内）`);
  return filtered;
}

/**
 * 构建 GraphQL 请求
 */
export function buildListTimelineQuery(listId: string, count: number = 20) {
  return {
    variables: {
      listId,
      count,
      with_rux_injections: false,
      includePromotedContent: false,
    },
    features: {
      rweb_tipjar_consumption_enabled: true,
      responsive_web_graphql_exclude_directive_enabled: true,
      verified_phone_label_enabled: false,
      creator_subscriptions_quote_tweet_preview_enabled: true,
      responsive_web_graphql_timeline_navigation_enabled: true,
      responsive_web_graphql_skip_user_profile_image_extensions_enabled: false,
      communities_web_enable_tweet_community_results_fetch: true,
      c9s_tweet_anatomy_moderator_badge_enabled: true,
      articles_preview_enabled: true,
      responsive_web_edit_tweet_api_enabled: true,
      graphql_is_translatable_rweb_tweet_is_translatable_enabled: true,
      view_counts_everywhere_api_enabled: true,
      longform_notetweets_consumption_enabled: true,
      responsive_web_twitter_article_tweet_consumption_enabled: true,
      tweet_awards_web_tipping_enabled: false,
      freedom_of_speech_not_reach_fetch_enabled: true,
      standardized_nudges_misinfo: true,
      tweet_with_visibility_results_prefer_gql_limited_actions_policy_enabled: true,
      rweb_video_timestamps_enabled: true,
      longform_notetweets_rich_text_read_enabled: true,
      longform_notetweets_inline_media_enabled: true,
      responsive_web_enhance_cards_enabled: false,
    },
    queryId: 'Vd6y1Vz8jqF8jqF8jqF8jqF8', // ListLatestTweetsTimeline query ID
  };
}

