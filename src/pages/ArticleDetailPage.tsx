import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  Maximize2,
  Minimize2,
  Moon,
  Sun,
} from 'lucide-react';
import { ArticleCard } from '../components/ArticleCard.tsx';
import { MarkdownRenderer } from '../components/MarkdownRenderer.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type { ArticleDetail, ArticleSummary } from '../types/askala.ts';
import { formatIndonesianDate, STATUS_LABELS_ID } from '../utils/editorial.ts';

interface ArticleDetailPageProps {
  slug: string;
  isPreview?: boolean;
  onNavigate: (path: string) => void;
}

export function ArticleDetailPage({
  slug,
  isPreview = false,
  onNavigate,
}: ArticleDetailPageProps) {
  const { profile, darkMode, toggleDarkMode } = useAuth();
  const [article, setArticle] = useState<ArticleDetail | null>(null);
  const [related, setRelated] = useState<ArticleSummary[]>([]);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [copied, setCopied] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);
  const [bookmarkFeedback, setBookmarkFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setImgError(false);
    const url = `/api/articles/${encodeURIComponent(slug)}${isPreview ? '?preview=1' : ''}`;
    apiFetch<{ article: ArticleDetail; isBookmarked: boolean; related: ArticleSummary[] }>(url)
      .then((res) => {
        if (!active) return;
        setArticle(res.article);
        setIsBookmarked(res.isBookmarked);
        setRelated(res.related);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Tulisan tidak ditemukan.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, isPreview]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleToggleBookmark = async () => {
    if (!profile) {
      onNavigate('/masuk');
      return;
    }
    if (!article) return;
    try {
      const res = await apiFetch<{ bookmarked: boolean }>(`/api/bookmarks/${article.id}`, {
        method: 'POST',
        requireAuth: true,
      });
      setIsBookmarked(res.bookmarked);
      setBookmarkFeedback(
        res.bookmarked ? 'Disimpan ke daftar bacaan Anda.' : 'Dihapus dari daftar simpanan.',
      );
      setTimeout(() => setBookmarkFeedback(null), 2500);
    } catch (err) {
      setBookmarkFeedback(err instanceof Error ? err.message : 'Gagal memperbarui simpanan.');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 space-y-6">
        <div className="h-4 w-32 animate-pulse bg-[#EBE6DF] dark:bg-[#24201C]" />
        <div className="h-12 w-full animate-pulse bg-[#EBE6DF] dark:bg-[#24201C]" />
        <div className="aspect-[4/3] w-full animate-pulse bg-[#EBE6DF] dark:bg-[#24201C]" />
        <div className="space-y-3">
          <div className="h-5 w-full animate-pulse bg-[#EBE6DF] dark:bg-[#24201C]" />
          <div className="h-5 w-11/12 animate-pulse bg-[#EBE6DF] dark:bg-[#24201C]" />
        </div>
      </div>
    );
  }

  if (error || !article) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center space-y-6">
        <h1 className="font-serif text-3xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
          Tulisan Tidak Tersedia
        </h1>
        <p className="text-base text-[#57534E] dark:text-[#A8A29E]">
          {error || 'Naskah yang Anda cari belum diterbitkan atau sudah dipindahkan.'}
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/jelajahi')}
          className="inline-flex items-center gap-2 bg-[#7A1E24] px-6 py-3 text-sm font-medium text-white rounded-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Katalog</span>
        </button>
      </div>
    );
  }

  return (
    <div className={focusMode ? 'min-h-screen bg-[#FBF9F5] dark:bg-[#141210]' : undefined}>
      <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        {article.status !== 'PUBLISHED' && (
          <div className="mb-6 border border-[#7A1E24]/40 bg-[#7A1E24]/10 px-4 py-3 text-xs font-medium text-[#7A1E24] dark:text-[#E58D93]">
            Pratinjau Naskah Internal — Status saat ini:{' '}
            {STATUS_LABELS_ID[article.status] ?? article.status}. Tulisan ini belum tampil untuk pembaca publik.
          </div>
        )}

        {/* Top Utility Strip */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#E4DDD0] pb-4 dark:border-[#2E2924]">
          <button
            type="button"
            onClick={() => onNavigate('/jelajahi')}
            className="inline-flex items-center gap-2 text-xs font-medium text-[#57534E] hover:text-[#1C1917] dark:text-[#A8A29E] dark:hover:text-[#F2EDE4]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Katalog</span>
          </button>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setFocusMode((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] dark:text-[#A8A29E] dark:hover:text-[#F2EDE4]"
            >
              {focusMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              <span>{focusMode ? 'Keluar Mode Fokus' : 'Mode Baca Fokus'}</span>
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] dark:text-[#A8A29E] dark:hover:text-[#F2EDE4]"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{darkMode ? 'Terang' : 'Gelap'}</span>
            </button>

            {article.status === 'PUBLISHED' && (
              <button
                type="button"
                onClick={handleToggleBookmark}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#7A1E24] dark:text-[#A8A29E] dark:hover:text-[#C45158]"
              >
                {isBookmarked ? (
                  <BookmarkCheck className="h-3.5 w-3.5 text-[#7A1E24] dark:text-[#C45158]" />
                ) : (
                  <Bookmark className="h-3.5 w-3.5" />
                )}
                <span>{isBookmarked ? 'Tersimpan' : 'Simpan'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#7A1E24] dark:text-[#A8A29E] dark:hover:text-[#C45158]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Tautan Disalin' : 'Bagikan Tautan'}</span>
            </button>
          </div>
        </div>

        {bookmarkFeedback && (
          <p className="mb-4 text-xs text-[#7A1E24] dark:text-[#C45158]">{bookmarkFeedback}</p>
        )}

        {/* Header */}
        <header className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] dark:text-[#A8A29E]">
            <a
              href={`/kategori/${article.categorySlug}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(`/kategori/${article.categorySlug}`);
              }}
              className="font-semibold text-[#7A1E24] hover:underline dark:text-[#C45158]"
            >
              {article.categoryName}
            </a>
            <span aria-hidden="true">·</span>
            <span>{formatIndonesianDate(article.publishedAt)}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{article.readingTimeMinutes} menit baca</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{article.wordCount} kata</span>
            {article.isDemo && (
              <>
                <span aria-hidden="true">·</span>
                <span>Contoh Demonstrasi</span>
              </>
            )}
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl font-semibold leading-[1.15] text-[#1C1917] text-balance dark:text-[#F2EDE4]">
            {article.title}
          </h1>

          {article.subtitle && (
            <p className="font-serif italic text-xl leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
              {article.subtitle}
            </p>
          )}

          <div className="pt-2 flex items-center justify-between border-t border-[#E4DDD0] text-sm dark:border-[#2E2924]">
            <a
              href={`/penulis/${article.authorId}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(`/penulis/${article.authorId}`);
              }}
              className="font-medium text-[#1C1917] hover:text-[#7A1E24] dark:text-[#F2EDE4] dark:hover:text-[#C45158]"
            >
              Ditulis oleh {article.authorDisplayName}
            </a>
            {article.status === 'PUBLISHED' && (
              <span className="text-xs text-[#78716C] tabular-nums dark:text-[#A8A29E]">
                {article.readCount} kali dibaca
              </span>
            )}
          </div>
        </header>

        {/* Cover Image */}
        {article.coverImageUrl && !imgError && (
          <figure className="my-8">
            <img
              src={article.coverImageUrl}
              alt={article.title}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="aspect-[4/3] w-full object-cover bg-[#F3EFE7] dark:bg-[#1D1A17]"
            />
            <figcaption className="mt-2 font-serif text-xs italic text-[#78716C] dark:text-[#A8A29E]">
              Ilustrasi pengantar untuk “{article.title}”.
            </figcaption>
          </figure>
        )}

        {/* Body Content */}
        <div className="mx-auto mt-10 max-w-2xl">
          <MarkdownRenderer content={article.content} useDropCap />
        </div>

        {/* Author Bio Footer Card */}
        <section className="mx-auto mt-14 max-w-2xl border-t border-b border-[#E4DDD0] py-8 dark:border-[#2E2924]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <p className="text-xs font-medium tracking-widest uppercase text-[#78716C] dark:text-[#A8A29E]">
                Tentang Penulis
              </p>
              <h2 className="font-serif text-2xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
                {article.authorDisplayName}
              </h2>
              <p className="text-sm leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
                {article.authorBio || 'Kontributor di ruang literasi independen ASKALA.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(`/penulis/${article.authorId}`)}
              className="self-start border border-[#D6CEBE] px-4 py-2 text-xs font-medium text-[#1C1917] hover:border-[#7A1E24] hover:text-[#7A1E24] whitespace-nowrap shrink-0 rounded-sm dark:border-[#3A332C] dark:text-[#F2EDE4]"
            >
              Profil & Karya Penulis
            </button>
          </div>
        </section>
      </article>

      {/* Related Stories */}
      {!focusMode && related.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 border-t border-[#E4DDD0] dark:border-[#2E2924]">
          <h2 className="mb-8 font-serif text-2xl sm:text-3xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
            Bacaan Lanjutan dari ASKALA
          </h2>
          <div className="grid grid-cols-1 gap-10 md:grid-cols-3">
            {related.map((rel) => (
              <ArticleCard key={rel.id} article={rel} onNavigate={onNavigate} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
