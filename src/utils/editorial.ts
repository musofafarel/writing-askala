export const ARTICLE_STATUSES = [
  'DRAFT',
  'PENDING',
  'IN_REVIEW',
  'REVISION_REQUESTED',
  'APPROVED',
  'PUBLISHED',
  'REJECTED',
  'ARCHIVED',
] as const;

export type ArticleStatus = (typeof ARTICLE_STATUSES)[number];

export type UserRole = 'AUTHOR' | 'ADMIN';

export const STATUS_LABELS_ID: Record<ArticleStatus, string> = {
  DRAFT: 'Draf',
  PENDING: 'Menunggu Persetujuan',
  IN_REVIEW: 'Sedang Ditinjau',
  REVISION_REQUESTED: 'Perlu Revisi',
  APPROVED: 'Disetujui (Belum Terbit)',
  PUBLISHED: 'Diterbitkan',
  REJECTED: 'Ditolak',
  ARCHIVED: 'Diarsipkan',
};

const AUTHOR_TRANSITIONS: Record<ArticleStatus, ArticleStatus[]> = {
  DRAFT: ['DRAFT', 'PENDING'],
  PENDING: [],
  IN_REVIEW: [],
  REVISION_REQUESTED: ['REVISION_REQUESTED', 'PENDING'],
  APPROVED: [],
  PUBLISHED: [],
  REJECTED: [],
  ARCHIVED: [],
};

const ADMIN_TRANSITIONS: Record<ArticleStatus, ArticleStatus[]> = {
  DRAFT: [],
  PENDING: ['IN_REVIEW', 'REVISION_REQUESTED', 'APPROVED', 'REJECTED'],
  IN_REVIEW: ['IN_REVIEW', 'REVISION_REQUESTED', 'APPROVED', 'REJECTED'],
  REVISION_REQUESTED: ['IN_REVIEW', 'APPROVED', 'REJECTED'],
  APPROVED: ['PUBLISHED', 'REVISION_REQUESTED', 'REJECTED', 'ARCHIVED'],
  PUBLISHED: ['ARCHIVED', 'REVISION_REQUESTED'],
  REJECTED: ['IN_REVIEW'],
  ARCHIVED: ['PUBLISHED', 'APPROVED'],
};

export function canTransitionStatus(
  fromStatus: ArticleStatus,
  toStatus: ArticleStatus,
  role: UserRole,
): boolean {
  if (role === 'AUTHOR') {
    return AUTHOR_TRANSITIONS[fromStatus]?.includes(toStatus) ?? false;
  }
  return ADMIN_TRANSITIONS[fromStatus]?.includes(toStatus) ?? false;
}

export function isPubliclyVisibleStatus(status: string): boolean {
  return status === 'PUBLISHED';
}

export function calculateWordCount(text: string): number {
  const cleaned = text
    .replace(/[#>*_`~[\]()-]/g, ' ')
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function calculateReadingTimeMinutes(text: string): number {
  const words = calculateWordCount(text);
  return Math.max(1, Math.ceil(words / 200));
}

export function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 72)
    .replace(/^-|-$/g, '');
  return base || 'tulisan';
}

export interface ArticleValidationInput {
  title: string;
  subtitle?: string | null;
  authorDisplayName: string;
  categoryId: number | null | undefined;
  excerpt: string;
  content: string;
  coverImageUrl?: string | null;
  originalityConfirmed?: boolean;
  guidelinesAccepted?: boolean;
  isSubmit: boolean;
}

export interface ArticleValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateArticleInput(input: ArticleValidationInput): ArticleValidationResult {
  const errors: Record<string, string> = {};
  const title = (input.title ?? '').trim();
  const subtitle = (input.subtitle ?? '').trim();
  const authorDisplayName = (input.authorDisplayName ?? '').trim();
  const excerpt = (input.excerpt ?? '').trim();
  const content = (input.content ?? '').trim();

  if (!title) {
    errors.title = 'Judul tulisan wajib diisi.';
  } else if (title.length < 4) {
    errors.title = 'Judul tulisan minimal 4 karakter.';
  } else if (title.length > 140) {
    errors.title = 'Judul tulisan maksimal 140 karakter.';
  }

  if (subtitle.length > 200) {
    errors.subtitle = 'Subjudul maksimal 200 karakter.';
  }

  if (!authorDisplayName) {
    errors.authorDisplayName = 'Nama penulis atau nama pena wajib diisi.';
  } else if (authorDisplayName.length > 80) {
    errors.authorDisplayName = 'Nama penulis maksimal 80 karakter.';
  }

  if (!input.categoryId || Number.isNaN(Number(input.categoryId)) || Number(input.categoryId) <= 0) {
    errors.categoryId = 'Kategori tulisan wajib dipilih.';
  }

  if (excerpt.length > 320) {
    errors.excerpt = 'Ringkasan tulisan maksimal 320 karakter.';
  }

  if (!content) {
    errors.content = 'Isi tulisan wajib diisi.';
  } else if (input.isSubmit && calculateWordCount(content) < 25) {
    errors.content = 'Naskah yang dikirim untuk ditinjau minimal terdiri dari 25 kata.';
  }

  if (input.isSubmit) {
    if (!excerpt) {
      errors.excerpt = 'Ringkasan tulisan wajib diisi sebelum mengirim naskah.';
    }
    if (!input.originalityConfirmed) {
      errors.originalityConfirmed =
        'Anda wajib menyatakan bahwa karya ini orisinal dan boleh diajukan untuk publikasi.';
    }
    if (!input.guidelinesAccepted) {
      errors.guidelinesAccepted =
        'Anda wajib menyetujui pedoman penulisan dan kebijakan publikasi ASKALA.';
    }
  }

  if (input.coverImageUrl && !sanitizeSafeImageUrl(input.coverImageUrl)) {
    errors.coverImageUrl = 'URL gambar sampul tidak valid.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function sanitizeSafeImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/src/assets/images/') || trimmed.startsWith('/api/media/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeSafeHref(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export type InlineSegment =
  | { type: 'text'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'italic'; text: string }
  | { type: 'code'; text: string }
  | { type: 'link'; text: string; href: string };

export type MarkdownBlock =
  | { type: 'heading2'; segments: InlineSegment[] }
  | { type: 'heading3'; segments: InlineSegment[] }
  | { type: 'blockquote'; segments: InlineSegment[] }
  | { type: 'list'; ordered: boolean; items: InlineSegment[][] }
  | { type: 'hr' }
  | { type: 'paragraph'; segments: InlineSegment[] };

export function parseInlineSegments(text: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', text: text.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      segments.push({ type: 'bold', text: token.slice(2, -2) });
    } else if (token.startsWith('*') && token.endsWith('*')) {
      segments.push({ type: 'italic', text: token.slice(1, -1) });
    } else if (token.startsWith('`') && token.endsWith('`')) {
      segments.push({ type: 'code', text: token.slice(1, -1) });
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch) {
        const safe = sanitizeSafeHref(linkMatch[2]);
        if (safe) {
          segments.push({ type: 'link', text: linkMatch[1], href: safe });
        } else {
          segments.push({ type: 'text', text: linkMatch[1] });
        }
      }
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', text: text.slice(lastIndex) });
  }

  return segments;
}

export function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    if (trimmed.startsWith('### ')) {
      blocks.push({ type: 'heading3', segments: parseInlineSegments(trimmed.slice(4).trim()) });
      i++;
      continue;
    }

    if (trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
      const content = trimmed.startsWith('## ') ? trimmed.slice(3) : trimmed.slice(2);
      blocks.push({ type: 'heading2', segments: parseInlineSegments(content.trim()) });
      i++;
      continue;
    }

    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2));
        i++;
      }
      blocks.push({
        type: 'blockquote',
        segments: parseInlineSegments(quoteLines.join(' ')),
      });
      continue;
    }

    if (/^[-*] /.test(trimmed)) {
      const items: InlineSegment[][] = [];
      while (i < lines.length && /^[-*] /.test(lines[i].trim())) {
        items.push(parseInlineSegments(lines[i].trim().slice(2)));
        i++;
      }
      blocks.push({ type: 'list', ordered: false, items });
      continue;
    }

    if (/^\d+\. /.test(trimmed)) {
      const items: InlineSegment[][] = [];
      while (i < lines.length && /^\d+\. /.test(lines[i].trim())) {
        items.push(parseInlineSegments(lines[i].trim().replace(/^\d+\.\s+/, '')));
        i++;
      }
      blocks.push({ type: 'list', ordered: true, items });
      continue;
    }

    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('> ') &&
      !/^[-*] /.test(lines[i].trim()) &&
      !/^\d+\. /.test(lines[i].trim()) &&
      !/^(-{3,}|\*{3,})$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    blocks.push({
      type: 'paragraph',
      segments: parseInlineSegments(paraLines.join(' ')),
    });
  }

  return blocks;
}

export function formatIndonesianDate(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '—';
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}
