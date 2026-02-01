/**
 * Zustand Store for Tweet Management
 */

import { create } from 'zustand';
import type { TweetWithSummary } from '../services/api';
import type { ProcessedTweet } from '../services/twitter';

interface TweetStore {
  tweets: TweetWithSummary[];
  loading: boolean;
  error: string | null;
  lastFetchTime: number | null;
  backendConnected: boolean;
  
  setTweets: (tweets: TweetWithSummary[]) => void;
  addTweets: (tweets: ProcessedTweet[]) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setBackendConnected: (connected: boolean) => void;
  updateTweetSummary: (tweetId: string, summary: string, status: TweetWithSummary['summaryStatus']) => void;
  clearError: () => void;
}

export const useTweetStore = create<TweetStore>((set) => ({
  tweets: [],
  loading: false,
  error: null,
  lastFetchTime: null,
  backendConnected: true,

  setTweets: (tweets) => set({ tweets, lastFetchTime: Date.now() }),
  
  addTweets: (tweets) => set((state) => {
    const existingIds = new Set(state.tweets.map(t => t.id));
    const newTweets = tweets.filter(t => !existingIds.has(t.id));
    return {
      tweets: [...state.tweets, ...newTweets],
    };
  }),

  setLoading: (loading) => set({ loading }),

  setError: (error) => set({ error }),

  setBackendConnected: (connected) => set({ backendConnected: connected }),

  updateTweetSummary: (tweetId, summary, status) => set((state) => ({
    tweets: state.tweets.map((tweet) =>
      tweet.id === tweetId
        ? { ...tweet, summary, summaryStatus: status }
        : tweet
    ),
  })),

  clearError: () => set({ error: null }),
}));

