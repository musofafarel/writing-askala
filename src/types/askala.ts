import type { ArticleStatus, UserRole } from '../utils/editorial.ts';

export interface Profile {
  id: number;
  email: string;
  displayName: string;
  penName: string | null;
  bio: string;
  avatarUrl: string | null;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  isActive: boolean;
  sortOrder: number;
  publishedCount?: number;
}

export interface ArticleSummary {
  id: number;
  authorId: number;
  authorDisplayName: string;
  title: string;
  subtitle: string | null;
  slug: string;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  excerpt: string;
  coverImageUrl: string | null;
  isFeatured: boolean;
  isDemo: boolean;
  wordCount: number;
  readingTimeMinutes: number;
  readCount: number;
  publishedAt: string | null;
}

export interface ArticleDetail extends ArticleSummary {
  content: string;
  status: ArticleStatus;
  authorBio: string;
  authorAvatarUrl: string | null;
}

export interface EditorialReview {
  id: number;
  action: string;
  feedback: string;
  adminNote?: string;
  reviewerName?: string;
  createdAt: string;
}

export interface ArticleRevision {
  id: number;
  versionNumber: number;
  title: string;
  content?: string;
  changeSummary: string;
  changedByName?: string;
  createdAt: string;
}

export interface AuthorArticleRecord {
  id: number;
  authorId: number;
  authorDisplayName: string;
  title: string;
  subtitle: string | null;
  slug: string;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  excerpt: string;
  content: string;
  coverImageUrl: string | null;
  status: ArticleStatus;
  isFeatured: boolean;
  isDemo: boolean;
  originalityConfirmed: boolean;
  guidelinesAccepted: boolean;
  wordCount: number;
  readingTimeMinutes: number;
  pendingUpdateJson: string | null;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  reviews?: EditorialReview[];
}

export interface NotificationItem {
  id: number;
  userId: number;
  articleId: number | null;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface SiteSettings {
  site_name?: string;
  tagline?: string;
  alt_tagline?: string;
  submissions_open?: string;
  editorial_notice?: string;
  contact_email?: string;
}
