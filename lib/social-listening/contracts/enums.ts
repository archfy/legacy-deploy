// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/contracts/enums.ts
// Transplanted from: packages/contracts/src/enums/index.ts
// Adapted: removed org/auth/session, kept social domain enums
// ═══════════════════════════════════════════════════════════════════════

export enum MentionType {
  KEYWORD = 'keyword',
  BRAND = 'brand',
  CREATOR = 'creator',
  HASHTAG = 'hashtag',
  TAG = 'tag',
  COMMENT = 'comment',
}

export enum Sentiment {
  POSITIVE = 'positive',
  NEGATIVE = 'negative',
  NEUTRAL = 'neutral',
}

export enum WatchlistStatus {
  ACTIVE = 'active',
  PAUSED = 'paused',
  ARCHIVED = 'archived',
}

export enum KeywordMatchMode {
  CONTAINS = 'contains',
  EXACT = 'exact',
  REGEX = 'regex',
}

export enum AlertSeverity {
  INFO = 'info',
  WARNING = 'warning',
  CRITICAL = 'critical',
}

export enum AlertStatus {
  UNREAD = 'unread',
  READ = 'read',
  DISMISSED = 'dismissed',
}

export enum AlertRuleType {
  MENTION_SPIKE = 'mention_spike',
  NEGATIVE_SENTIMENT = 'negative_sentiment',
  COMPETITOR_MENTION = 'competitor_mention',
  CREATOR_VOLUME = 'creator_volume',
}

export enum MentionStatus {
  NEW = 'new',
  REVIEWED = 'reviewed',
  ARCHIVED = 'archived',
}

export enum Platform {
  INSTAGRAM = 'instagram',
  TIKTOK = 'tiktok',
}

export enum MonitorType {
  ALL = 'all',
  MENTIONS_ONLY = 'mentions_only',
  POSTS_ONLY = 'posts_only',
}
