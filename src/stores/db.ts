/**
 * IndexedDB 缓存 (使用 Dexie.js)
 */

import Dexie, { type Table } from 'dexie';
import type { TweetWithSummary } from '../services/api';

class TweetDatabase extends Dexie {
  tweets!: Table<TweetWithSummary, string>;

  constructor() {
    super('XScanDB');
    this.version(1).stores({
      tweets: 'id, createdAt, metrics.likes',
    });
  }
}

export const db = new TweetDatabase();

/**
 * 缓存推文数据
 */
export async function cacheTweets(tweets: TweetWithSummary[]): Promise<void> {
  try {
    await db.tweets.bulkPut(tweets);
  } catch (error) {
    console.error('Error caching tweets:', error);
  }
}

/**
 * 从缓存读取推文数据
 */
export async function getCachedTweets(): Promise<TweetWithSummary[]> {
  try {
    // 只返回 24 小时内的推文
    const twentyFourHoursAgo = Date.now() - 24 * 60 * 60 * 1000;
    return await db.tweets
      .where('createdAt')
      .above(new Date(twentyFourHoursAgo).toISOString())
      .toArray();
  } catch (error) {
    console.error('Error reading cached tweets:', error);
    return [];
  }
}

/**
 * 清除过期缓存
 */
export async function clearExpiredCache(): Promise<void> {
  try {
    const twentyFourHoursAgo = Date.now() - 24 * 60 * 60 * 1000;
    await db.tweets
      .where('createdAt')
      .below(new Date(twentyFourHoursAgo).toISOString())
      .delete();
  } catch (error) {
    console.error('Error clearing expired cache:', error);
  }
}

