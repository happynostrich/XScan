/**
 * 过滤阈值配置
 * 这些值可以从环境变量读取，如果没有设置则使用默认值
 * 
 * 注意：要修改这些值，需要在 .env 文件中设置以下环境变量：
 * - WXT_PUBLIC_MIN_LIKES_PLUS_RETWEETS=10
 * - WXT_PUBLIC_MIN_HEAT_SCORE=1
 * - WXT_PUBLIC_MIN_QUALITY=36
 */

/**
 * 获取点赞+转发的最小阈值
 * 默认值：10
 */
export function getMinLikesPlusRetweets(): number {
  if (typeof import.meta !== 'undefined' && import.meta.env?.WXT_PUBLIC_MIN_LIKES_PLUS_RETWEETS) {
    const value = parseInt(import.meta.env.WXT_PUBLIC_MIN_LIKES_PLUS_RETWEETS, 10);
    if (!isNaN(value)) {
      return value;
    }
  }
  // 默认值
  return 10;
}

/**
 * 获取热度分数的最小阈值
 * 默认值：1
 */
export function getMinHeatScore(): number {
  if (typeof import.meta !== 'undefined' && import.meta.env?.WXT_PUBLIC_MIN_HEAT_SCORE) {
    const value = parseFloat(import.meta.env.WXT_PUBLIC_MIN_HEAT_SCORE);
    if (!isNaN(value)) {
      return value;
    }
  }
  // 默认值
  return 1;
}

/**
 * 获取质量分数的最小阈值
 * 默认值：36
 */
export function getMinQuality(): number {
  if (typeof import.meta !== 'undefined' && import.meta.env?.WXT_PUBLIC_MIN_QUALITY) {
    const value = parseFloat(import.meta.env.WXT_PUBLIC_MIN_QUALITY);
    if (!isNaN(value)) {
      return value;
    }
  }
  // 默认值
  return 36;
}











