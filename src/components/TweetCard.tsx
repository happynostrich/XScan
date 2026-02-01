import React, { useState } from 'react';
import { Clock, ChevronDown, ChevronUp } from 'lucide-react';
import type { TweetWithSummary } from '../services/api';

interface TweetCardProps {
  tweet: TweetWithSummary;
}

/**
 * 获取用户头像 URL
 * 使用 unavatar.io 作为代理服务获取 Twitter 头像
 */
function getAvatarUrl(handle: string): string {
  // 清理 handle，移除 @ 符号
  const cleanHandle = handle.replace('@', '');
  // 使用 unavatar.io 代理服务
  return `https://unavatar.io/twitter/${cleanHandle}`;
}

export function TweetCard({ tweet }: TweetCardProps) {
  const [showOriginal, setShowOriginal] = useState(false);
  
  const displayTweet = tweet.originalTweet || tweet;
  const summaryText = tweet.summary || '';
  // 如果 summary 是 "SAT"，则视为没有摘要，直接显示原文
  const hasSummary = !!tweet.summary && tweet.summary !== 'SAT';
  const originalText = displayTweet.text;
  const avatarUrl = getAvatarUrl(displayTweet.author.handle);

  // 构建原文链接
  // - 川普 Truth Social 帖子 (ID 以 truth_ 开头): https://truthsocial.com/@realDonaldTrump/posts/{id}
  // - 普通 X/Twitter 帖子: https://x.com/{handle}/status/{id}
  const getXComUrl = () => {
    const tweetId = String(displayTweet.id || '');
    
    // 川普 Truth Social 帖子（ID 以 truth_ 开头）
    if (tweetId && tweetId.startsWith('truth_')) {
      const originalId = tweetId.replace('truth_', '');
      return `https://truthsocial.com/@realDonaldTrump/posts/${originalId}`;
    }
    
    // 普通 X/Twitter 帖子
    const handle = displayTweet.author.handle.replace('@', '');
    return `https://x.com/${handle}/status/${tweetId}`;
  };

  // 构建用户主页链接：https://x.com/{handle}
  const getUserProfileUrl = () => {
    const handle = displayTweet.author.handle.replace('@', '');
    return `https://x.com/${handle}`;
  };

  // 处理点击展开的原文内容，打开原始推文
  const handleOriginalContentClick = () => {
    window.open(getXComUrl(), '_blank', 'noopener,noreferrer');
  };

  // 处理点击头像，打开用户主页
  const handleAvatarClick = () => {
    window.open(getUserProfileUrl(), '_blank', 'noopener,noreferrer');
  };

  // 格式化时间为相对时间（"*m前"、"*hours前"）
  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMinutes = Math.floor(diffMs / (1000 * 60));

    if (diffHours > 0) {
      return `${diffHours}小时前`;
    } else if (diffMinutes > 0) {
      return `${diffMinutes}分钟前`;
    } else {
      return '刚刚';
    }
  };

  return (
    <div className="border-b border-twitter-border bg-twitter-dark-gray hover:bg-twitter-darker-gray transition-colors">
      <div className="p-4">
        {/* 第一行：头像 + 用户信息 + 时间 */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            {/* 小头像（可点击跳转到用户主页） */}
            <img
              src={avatarUrl}
              alt={displayTweet.author.name}
              className="w-8 h-8 rounded-full flex-shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
              onClick={handleAvatarClick}
              onError={(e) => {
                // 如果 unavatar.io 失败，使用默认头像
                const img = e.target as HTMLImageElement;
                if (!img.src.includes('default_profile')) {
                  img.src = 'https://abs.twimg.com/sticky/default_profile_images/default_profile_normal.png';
                }
              }}
            />
            {/* 用户名和 handle */}
            <span className="font-bold text-twitter-text">{displayTweet.author.name}</span>
            <span className="text-twitter-text-secondary">@{displayTweet.author.handle}</span>
          </div>
          {/* 相对时间（右对齐） */}
          <span className="text-twitter-text-secondary text-sm flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {formatTime(displayTweet.createdAt)}
          </span>
        </div>

        {/* 第二行：摘要内容 */}
        <div className="mb-2">
          <div className="flex items-start justify-between gap-2">
            {hasSummary ? (
              // 有摘要时显示摘要文本（不可点击）
              <p className="text-twitter-text whitespace-pre-wrap break-words flex-1">
                {summaryText}
              </p>
            ) : (
              // 没有摘要时（包括 summary 为 "SAT"）显示原文（可点击跳转）
              <div
                onClick={handleOriginalContentClick}
                className="text-twitter-text whitespace-pre-wrap break-words flex-1 cursor-pointer hover:opacity-80 transition-opacity"
              >
                {originalText}
              </div>
            )}
            {/* 原文按钮（仅在有摘要时显示） */}
            {hasSummary && (
              <button
                onClick={() => setShowOriginal(!showOriginal)}
                className="flex items-center gap-1 text-twitter-blue hover:text-blue-400 text-sm whitespace-nowrap flex-shrink-0"
              >
                {showOriginal ? (
                  <>
                    <span>收起</span>
                    <ChevronUp className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    <span>原文</span>
                    <ChevronDown className="w-4 h-4" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* 展开的原文内容（可点击跳转到 x.com） */}
        {showOriginal && hasSummary && (
          <div 
            className="mb-3 mt-2 p-3 bg-twitter-border/30 rounded-lg cursor-pointer hover:bg-twitter-border/50 transition-colors"
            onClick={handleOriginalContentClick}
          >
            <p className="text-twitter-text whitespace-pre-wrap break-words mb-3">
              {originalText}
            </p>
            
            {/* 原文的媒体内容 */}
            {displayTweet.media && displayTweet.media.length > 0 && (
              <div className="grid grid-cols-2 gap-2 rounded-lg overflow-hidden">
                {displayTweet.media.map((mediaItem, index) => {
                  if (mediaItem.type === 'photo' && mediaItem.url) {
                    return (
                      <img
                        key={index}
                        src={mediaItem.preview_url || mediaItem.url}
                        alt={mediaItem.alt_text || 'Tweet media'}
                        className="w-full h-auto object-cover rounded"
                        onClick={(e) => {
                          // 阻止事件冒泡，避免触发内容区域的点击
                          e.stopPropagation();
                        }}
                      />
                    );
                  }
                  // 对于视频和 GIF，可以显示预览图或占位符
                  if ((mediaItem.type === 'video' || mediaItem.type === 'animated_gif') && mediaItem.preview_url) {
                    return (
                      <div
                        key={index}
                        className="relative w-full aspect-video bg-twitter-border rounded overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <img
                          src={mediaItem.preview_url}
                          alt={mediaItem.alt_text || 'Video preview'}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="w-12 h-12 rounded-full bg-black/50 flex items-center justify-center">
                            <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                              <path d="M8 5v14l11-7z" />
                            </svg>
                          </div>
                        </div>
                      </div>
                    );
                  }
                  return null;
                })}
              </div>
            )}
          </div>
        )}

        {/* 底部指标 */}
        <div className="flex items-center gap-4 text-twitter-text-secondary text-sm">
          <span>❤️ {displayTweet.metrics.likes}</span>
          <span>🔄 {displayTweet.metrics.retweets}</span>
          <span>💬 {displayTweet.metrics.replies}</span>
        </div>
      </div>
    </div>
  );
}

