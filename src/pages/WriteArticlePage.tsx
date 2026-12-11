import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bold,
  CheckCircle2,
  Eye,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Minus,
  Quote,
  Trash2,
} from 'lucide-react';
import { MarkdownRenderer } from '../components/MarkdownRenderer.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { ApiError, apiFetch } from '../lib/api.ts';
import type { AuthorArticleRecord, Category, EditorialReview } from '../types/askala.ts';
import {
  calculateReadingTimeMinutes,
  calculateWordCount,
  STATUS_LABELS_ID,
  validateArticleInput,
} from '../utils/editorial.ts';

interface WriteArticlePageProps {
  articleId?: number;
  onNavigate: (path: string) => void;
}

const AUTOSAVE_KEY = 'askala_draft_recovery_v1';

export function WriteArticlePage({ articleId, onNavigate }: WriteArticlePageProps) {
  const { profile, loading: authLoading } = useAuth();

  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingArticle, setLoadingArticle] = useState(Boolean(articleId));
  const [existingStatus, setExistingStatus] = useState<string | null>(null);
  const [reviews, setReviews] = useState<EditorialReview[]>([]);

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [authorDisplayName, setAuthorDisplayName] = useState('');
  const [categoryId, setCategoryId] = useState<number>(0);
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(null);
  const [originalityConfirmed, setOriginalityConfirmed] = useState(false);
  const [guidelinesAccepted, setGuidelinesAccepted] = useState(false);

  const [previewMode, setPreviewMode] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [submissionDone, setSubmissionDone] = useState<{
    mode: 'draft' | 'submitted' | 'published_update';
    title: string;
  } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const wordCount = useMemo(() => calculateWordCount(content), [content]);
  const readingMinutes = useMemo(() => calculateReadingTimeMinutes(content), [content]);

  useEffect(() => {
    apiFetch<{ categories: Category[] }>('/api/categories')
      .then((res) => {
        setCategories(res.categories);
        if (!articleId && res.categories[0]) {
          setCategoryId((prev) => prev || res.categories[0].id);
        }
      })
      .catch(() => {});
  }, [articleId]);

  useEffect(() => {
    if (profile && !articleId && !authorDisplayName) {
      setAuthorDisplayName(profile.penName || profile.displayName);
    }
  }, [profile, articleId, authorDisplayName]);

  useEffect(() => {
    if (!articleId && profile) {
      try {
        const raw = localStorage.getItem(AUTOSAVE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed.title || parsed.content) {
            setTitle(parsed.title || '');
            setSubtitle(parsed.subtitle || '');
            setExcerpt(parsed.excerpt || '');
            setContent(parsed.content || '');
            if (parsed.categoryId) setCategoryId(Number(parsed.categoryId));
          }
        }
      } catch {
        // ignore storage errors
      }
    }
  }, [articleId, profile]);

  useEffect(() => {
    if (!articleId && (title || content)) {
      try {
        localStorage.setItem(
          AUTOSAVE_KEY,
          JSON.stringify({ title, subtitle, excerpt, content, categoryId }),
        );
      } catch {
        // ignore
      }
    }
  }, [articleId, title, subtitle, excerpt, content, categoryId]);

  useEffect(() => {
    if (!articleId || !profile) return;
    setLoadingArticle(true);
    apiFetch<{ article: AuthorArticleRecord; reviews: EditorialReview[] }>(
      `/api/author/articles/${articleId}`,
      { requireAuth: true },
    )
      .then((res) => {
        const a = res.article;
        setTitle(a.title);
        setSubtitle(a.subtitle || '');
        setAuthorDisplayName(a.authorDisplayName);
        setCategoryId(a.categoryId);
        setExcerpt(a.excerpt);
        setContent(a.content);
        setCoverImageUrl(a.coverImageUrl);
        setOriginalityConfirmed(a.originalityConfirmed);
        setGuidelinesAccepted(a.guidelinesAccepted);
        setExistingStatus(a.status);
        setReviews(res.reviews || []);
      })
      .catch((err) => {
        setGlobalError(err instanceof Error ? err.message : 'Gagal memuat naskah.');
      })
      .finally(() => setLoadingArticle(false));
  }, [articleId, profile]);

  const applyFormat = (prefix: string, suffix = '', placeholder = 'teks') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const next = content.slice(0, start) + prefix + selected + suffix + content.slice(end);
    setContent(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    });
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFieldErrors((prev) => ({
        ...prev,
        coverImageUrl: 'Format gambar harus JPG, PNG, atau WebP.',
      }));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setFieldErrors((prev) => ({
        ...prev,
        coverImageUrl: 'Ukuran gambar maksimal 2 MB.',
      }));
      return;
    }

    setUploadingImage(true);
    setFieldErrors((prev) => {
      const copy = { ...prev };
      delete copy.coverImageUrl;
      return copy;
    });

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
        reader.readAsDataURL(file);
      });

      const res = await apiFetch<{ url: string }>('/api/upload', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({ dataUrl, filename: file.name }),
      });
      setCoverImageUrl(res.url);
    } catch (err) {
      setFieldErrors((prev) => ({
        ...prev,
        coverImageUrl: err instanceof Error ? err.message : 'Gagal mengunggah gambar sampul.',
      }));
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSave = async (submitForReview: boolean) => {
    setGlobalError(null);
    const validation = validateArticleInput({
      title,
      subtitle,
      authorDisplayName,
      categoryId,
      excerpt,
      content,
      coverImageUrl,
      originalityConfirmed,
      guidelinesAccepted,
      isSubmit: submitForReview,
    });

    if (!validation.valid) {
      setFieldErrors(validation.errors);
      setGlobalError('Terdapat beberapa isian yang perlu dilengkapi sebelum melanjutkan.');
      return;
    }

    setFieldErrors({});
    setSaving(true);

    try {
      const payload = {
        title,
        subtitle,
        authorDisplayName,
        categoryId,
        excerpt,
        content,
        coverImageUrl,
        originalityConfirmed,
        guidelinesAccepted,
        submit: submitForReview,
      };

      if (articleId) {
        const res = await apiFetch<{
          article: AuthorArticleRecord;
          queuedPublishedUpdate?: boolean;
        }>(`/api/author/articles/${articleId}`, {
          method: 'PATCH',
          requireAuth: true,
          body: JSON.stringify(payload),
        });
        if (res.queuedPublishedUpdate) {
          setSubmissionDone({ mode: 'published_update', title: res.article.title });
        } else {
          setSubmissionDone({
            mode: submitForReview ? 'submitted' : 'draft',
            title: res.article.title,
          });
        }
      } else {
        const res = await apiFetch<{ article: AuthorArticleRecord }>('/api/author/articles', {
          method: 'POST',
          requireAuth: true,
          body: JSON.stringify(payload),
        });
        try {
          localStorage.removeItem(AUTOSAVE_KEY);
        } catch {
          // ignore
        }
        setSubmissionDone({
          mode: submitForReview ? 'submitted' : 'draft',
          title: res.article.title,
        });
      }
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setFieldErrors(err.fieldErrors);
      }
      setGlobalError(err instanceof Error ? err.message : 'Gagal menyimpan naskah.');
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || loadingArticle) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 space-y-4">
        <div className="h-8 w-64 animate-pulse bg-[#EBE6DF] dark:bg-[#24201C]" />
        <div className="h-96 w-full animate-pulse bg-[#EBE6DF] dark:bg-[#24201C]" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-6">
        <p className="text-xs font-semibold tracking-widest uppercase text-[#7A1E24] dark:text-[#C45158]">
          Ruang Tulis ASKALA
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
          Masuk untuk Mengirimkan Tulisan
        </h1>
        <p className="text-base text-[#57534E] dark:text-[#A8A29E]">
          Setiap penulis perlu memiliki akun agar dapat menyimpan draf, memantau proses pemeriksaan admin, dan menerima catatan revisi.
        </p>
        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => onNavigate('/masuk')}
            className="bg-[#7A1E24] px-6 py-3 text-sm font-medium text-white rounded-sm"
          >
            Masuk ke Akun
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/daftar')}
            className="border border-[#D6CEBE] px-6 py-3 text-sm font-medium text-[#1C1917] rounded-sm dark:border-[#3A332C] dark:text-[#F2EDE4]"
          >
            Daftar Penulis Baru
          </button>
        </div>
      </div>
    );
  }

  if (submissionDone) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20">
        <div className="border border-[#D6CEBE] bg-white p-8 sm:p-10 space-y-5 dark:border-[#2E2924] dark:bg-[#1D1A17]">
          <div className="flex items-center gap-2.5 text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="h-6 w-6" />
            <span className="text-xs font-semibold tracking-widest uppercase">
              {submissionDone.mode === 'draft'
                ? 'Draf Tersimpan'
                : submissionDone.mode === 'published_update'
                  ? 'Usulan Pembaruan Terkirim'
                  : 'Menunggu Persetujuan Admin'}
            </span>
          </div>
          <h1 className="font-serif text-3xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
            {submissionDone.mode === 'draft'
              ? `Draf “${submissionDone.title}” berhasil disimpan.`
              : submissionDone.mode === 'published_update'
                ? `Pembaruan untuk “${submissionDone.title}” telah diajukan.`
                : `Naskah “${submissionDone.title}” berhasil dikirim untuk ditinjau.`}
          </h1>
          <p className="text-sm leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
            {submissionDone.mode === 'draft'
              ? 'Draf ini hanya terlihat di Dashboard Penulis Anda. Anda dapat melanjutkan menyunting kapan saja sebelum mengirimkannya ke antrean redaksi.'
              : submissionDone.mode === 'published_update'
                ? 'Versi tulisan yang sudah terbit tetap tampil sebagaimana adanya sampai admin menyetujui pembaruan ini.'
                : 'Tulisan Anda berstatus Menunggu Persetujuan (PENDING), belum diterbitkan ke halaman publik, dan akan diperiksa terlebih dahulu oleh admin redaksi ASKALA.'}
          </p>
          <div className="pt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/dashboard')}
              className="bg-[#7A1E24] px-6 py-2.5 text-sm font-medium text-white rounded-sm"
            >
              Buka Dashboard Penulis
            </button>
            <button
              type="button"
              onClick={() => {
                setSubmissionDone(null);
                setTitle('');
                setSubtitle('');
                setExcerpt('');
                setContent('');
                setCoverImageUrl(null);
                setOriginalityConfirmed(false);
                setGuidelinesAccepted(false);
                onNavigate('/kirim-tulisan');
              }}
              className="border border-[#D6CEBE] px-6 py-2.5 text-sm font-medium text-[#1C1917] rounded-sm dark:border-[#3A332C] dark:text-[#F2EDE4]"
            >
              Tulis Naskah Lain
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex items-center justify-between gap-4 border-b border-[#E4DDD0] pb-6 dark:border-[#2E2924]">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('/dashboard')}
            className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] dark:text-[#A8A29E]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Dashboard</span>
          </button>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
            {articleId ? 'Sunting Naskah' : 'Kirim Tulisan'}
          </h1>
          {existingStatus && (
            <p className="mt-1 text-xs text-[#7A1E24] dark:text-[#C45158]">
              Status saat ini: {STATUS_LABELS_ID[existingStatus as keyof typeof STATUS_LABELS_ID] || existingStatus}
            </p>
          )}
        </div>

        <div className="text-right text-xs text-[#57534E] tabular-nums dark:text-[#A8A29E]">
          <div>{wordCount} kata</div>
          <div>Perkiraan {readingMinutes} menit baca</div>
        </div>
      </div>

      {existingStatus === 'REVISION_REQUESTED' && reviews.length > 0 && (
        <div className="mb-8 border border-[#7A1E24]/40 bg-[#7A1E24]/5 p-5 space-y-2">
          <p className="text-xs font-semibold tracking-wider uppercase text-[#7A1E24] dark:text-[#E58D93]">
            Catatan Revisi dari Admin Redaksi
          </p>
          <p className="text-sm text-[#1C1917] dark:text-[#F2EDE4]">
            {reviews.find((r) => r.action === 'REVISION_REQUESTED')?.feedback || reviews[0]?.feedback}
          </p>
        </div>
      )}

      {existingStatus === 'PUBLISHED' && (
        <div className="mb-8 border border-[#D6CEBE] bg-[#F3EFE7] p-5 text-sm text-[#44403C] dark:border-[#3A332C] dark:bg-[#1D1A17] dark:text-[#D6D3CD]">
          Tulisan ini sudah terbit di halaman publik. Perubahan yang Anda kirimkan akan masuk peninjauan admin terlebih dahulu sebelum menggantikan versi publik yang sedang tayang.
        </div>
      )}

      {globalError && (
        <div
          role="alert"
          className="mb-6 border border-[#7A1E24]/40 bg-[#7A1E24]/5 p-4 text-sm text-[#7A1E24] dark:text-[#E58D93]"
        >
          {globalError}
        </div>
      )}

      <div className="space-y-6">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="art-title" className="text-sm font-medium">
              Judul Tulisan <span className="text-[#7A1E24]">*</span>
            </label>
            <span className="text-xs text-[#78716C] tabular-nums">{title.length}/140</span>
          </div>
          <input
            id="art-title"
            value={title}
            maxLength={140}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tuliskan judul yang kuat dan mencerminkan gagasan..."
            className="w-full border border-[#D6CEBE] bg-white px-4 py-3 font-serif text-xl text-[#1C1917] focus:border-[#7A1E24] focus:outline-none rounded-sm dark:border-[#3A332C] dark:bg-[#1D1A17] dark:text-[#F2EDE4]"
          />
          {fieldErrors.title && <p className="mt-1 text-xs text-[#7A1E24]">{fieldErrors.title}</p>}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="art-subtitle" className="text-sm font-medium">
              Subjudul (Opsional)
            </label>
            <span className="text-xs text-[#78716C] tabular-nums">{subtitle.length}/200</span>
          </div>
          <input
            id="art-subtitle"
            value={subtitle}
            maxLength={200}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Kalimat pengantar singkat di bawah judul"
            className="w-full border border-[#D6CEBE] bg-white px-4 py-2.5 text-sm text-[#1C1917] focus:border-[#7A1E24] focus:outline-none rounded-sm dark:border-[#3A332C] dark:bg-[#1D1A17] dark:text-[#F2EDE4]"
          />
          {fieldErrors.subtitle && (
            <p className="mt-1 text-xs text-[#7A1E24]">{fieldErrors.subtitle}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="art-author" className="block text-sm font-medium mb-1.5">
              Nama Penulis / Nama Pena <span className="text-[#7A1E24]">*</span>
            </label>
            <input
              id="art-author"
              value={authorDisplayName}
              maxLength={80}
              onChange={(e) => setAuthorDisplayName(e.target.value)}
              className="w-full border border-[#D6CEBE] bg-white px-3.5 py-2.5 text-sm rounded-sm focus:border-[#7A1E24] focus:outline-none dark:border-[#3A332C] dark:bg-[#1D1A17]"
            />
            {fieldErrors.authorDisplayName && (
              <p className="mt-1 text-xs text-[#7A1E24]">{fieldErrors.authorDisplayName}</p>
            )}
          </div>

          <div>
            <label htmlFor="art-category" className="block text-sm font-medium mb-1.5">
              Kategori Tulisan <span className="text-[#7A1E24]">*</span>
            </label>
            <select
              id="art-category"
              value={categoryId}
              onChange={(e) => setCategoryId(Number(e.target.value))}
              className="w-full border border-[#D6CEBE] bg-white px-3.5 py-2.5 text-sm rounded-sm focus:border-[#7A1E24] focus:outline-none dark:border-[#3A332C] dark:bg-[#1D1A17]"
            >
              <option value={0}>Pilih kategori...</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {fieldErrors.categoryId && (
              <p className="mt-1 text-xs text-[#7A1E24]">{fieldErrors.categoryId}</p>
            )}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="art-excerpt" className="text-sm font-medium">
              Ringkasan Tulisan <span className="text-[#7A1E24]">*</span>
            </label>
            <span className="text-xs text-[#78716C] tabular-nums">{excerpt.length}/320</span>
          </div>
          <textarea
            id="art-excerpt"
            rows={2}
            maxLength={320}
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            placeholder="Ringkasan singkat 1–2 kalimat yang tampil pada kartu katalog..."
            className="w-full border border-[#D6CEBE] bg-white px-3.5 py-2.5 text-sm rounded-sm focus:border-[#7A1E24] focus:outline-none dark:border-[#3A332C] dark:bg-[#1D1A17]"
          />
          {fieldErrors.excerpt && (
            <p className="mt-1 text-xs text-[#7A1E24]">{fieldErrors.excerpt}</p>
          )}
        </div>

        {/* Cover Image Upload */}
        <div className="border border-[#E4DDD0] bg-[#F3EFE7]/50 p-5 space-y-3 dark:border-[#2E2924] dark:bg-[#1D1A17]">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Gambar Sampul (Opsional)</span>
            <span className="text-xs text-[#78716C]">JPG, PNG, atau WebP · Maks 2 MB</span>
          </div>

          {coverImageUrl ? (
            <div className="space-y-3">
              <img
                src={coverImageUrl}
                alt="Pratinjau gambar sampul"
                className="max-h-64 w-full object-cover bg-[#EBE6DF]"
              />
              <button
                type="button"
                onClick={() => setCoverImageUrl(null)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7A1E24] hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Hapus gambar sampul</span>
              </button>
            </div>
          ) : (
            <label className="flex cursor-pointer items-center justify-center gap-2 border border-dashed border-[#D6CEBE] bg-white py-6 text-sm text-[#57534E] hover:border-[#7A1E24] dark:border-[#3A332C] dark:bg-[#141210] dark:text-[#A8A29E]">
              <ImagePlus className="h-4 w-4" />
              <span>{uploadingImage ? 'Mengunggah gambar...' : 'Pilih berkas gambar sampul'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploadingImage}
                onChange={handleCoverUpload}
                className="sr-only"
              />
            </label>
          )}
          {fieldErrors.coverImageUrl && (
            <p className="text-xs text-[#7A1E24]">{fieldErrors.coverImageUrl}</p>
          )}
        </div>

        {/* Content Editor with Formatting Toolbar & Live Preview */}
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="art-content" className="text-sm font-medium">
              Isi Lengkap Tulisan <span className="text-[#7A1E24]">*</span>
            </label>
            <button
              type="button"
              onClick={() => setPreviewMode((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7A1E24] hover:underline dark:text-[#C45158]"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{previewMode ? 'Kembali ke Editor' : 'Pratinjau Tata Letak'}</span>
            </button>
          </div>

          {!previewMode && (
            <div className="flex flex-wrap items-center gap-1 border border-b-0 border-[#D6CEBE] bg-[#F3EFE7] px-2 py-1.5 dark:border-[#3A332C] dark:bg-[#24201C]">
              <button
                type="button"
                title="Subjudul H2"
                aria-label="Tambah Subjudul H2"
                onClick={() => applyFormat('\n## ', '\n', 'Subjudul Bagian')}
                className="p-2 hover:bg-white rounded-sm dark:hover:bg-[#1D1A17]"
              >
                <Heading2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Subjudul H3"
                aria-label="Tambah Subjudul H3"
                onClick={() => applyFormat('\n### ', '\n', 'Subbagian')}
                className="p-2 hover:bg-white rounded-sm dark:hover:bg-[#1D1A17]"
              >
                <Heading3 className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Cetak Tebal"
                aria-label="Cetak Tebal"
                onClick={() => applyFormat('**', '**', 'teks tebal')}
                className="p-2 hover:bg-white rounded-sm dark:hover:bg-[#1D1A17]"
              >
                <Bold className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Cetak Miring"
                aria-label="Cetak Miring"
                onClick={() => applyFormat('*', '*', 'teks miring')}
                className="p-2 hover:bg-white rounded-sm dark:hover:bg-[#1D1A17]"
              >
                <Italic className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Kutipan"
                aria-label="Tambah Kutipan"
                onClick={() => applyFormat('\n> ', '\n', 'Kutipan atau pernyataan penting...')}
                className="p-2 hover:bg-white rounded-sm dark:hover:bg-[#1D1A17]"
              >
                <Quote className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Daftar Berbutir"
                aria-label="Daftar Berbutir"
                onClick={() => applyFormat('\n- ', '\n', 'Butir daftar')}
                className="p-2 hover:bg-white rounded-sm dark:hover:bg-[#1D1A17]"
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Daftar Bernomor"
                aria-label="Daftar Bernomor"
                onClick={() => applyFormat('\n1. ', '\n', 'Butir bernomor')}
                className="p-2 hover:bg-white rounded-sm dark:hover:bg-[#1D1A17]"
              >
                <ListOrdered className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Pemisah Bagian"
                aria-label="Pemisah Bagian"
                onClick={() => applyFormat('\n---\n', '', '')}
                className="p-2 hover:bg-white rounded-sm dark:hover:bg-[#1D1A17]"
              >
                <Minus className="h-4 w-4" />
              </button>
            </div>
          )}

          {previewMode ? (
            <div className="min-h-[360px] border border-[#D6CEBE] bg-white p-6 sm:p-10 dark:border-[#3A332C] dark:bg-[#1D1A17]">
              {content.trim() ? (
                <MarkdownRenderer content={content} useDropCap />
              ) : (
                <p className="text-sm italic text-[#78716C]">
                  Belum ada isi tulisan untuk dipratinjau.
                </p>
              )}
            </div>
          ) : (
            <textarea
              id="art-content"
              ref={textareaRef}
              rows={16}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Tuliskan karya Anda di sini. Gunakan ## untuk subjudul, > untuk kutipan, dan **teks** untuk cetak tebal..."
              className="w-full border border-[#D6CEBE] bg-white p-4 text-base leading-relaxed text-[#1C1917] focus:border-[#7A1E24] focus:outline-none rounded-sm dark:border-[#3A332C] dark:bg-[#1D1A17] dark:text-[#F2EDE4]"
            />
          )}
          {fieldErrors.content && (
            <p className="mt-1 text-xs text-[#7A1E24]">{fieldErrors.content}</p>
          )}
        </div>

        {/* Declarations */}
        <div className="space-y-3 border-t border-[#E4DDD0] pt-6 dark:border-[#2E2924]">
          <label className="flex items-start gap-3 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={originalityConfirmed}
              onChange={(e) => setOriginalityConfirmed(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#7A1E24]"
            />
            <span>
              Saya menyatakan bahwa karya ini merupakan tulisan orisinal saya sendiri (bukan plagiarisme) dan sah untuk diajukan publikasi di ASKALA. Hak cipta tetap menjadi milik saya.
            </span>
          </label>
          {fieldErrors.originalityConfirmed && (
            <p className="text-xs text-[#7A1E24]">{fieldErrors.originalityConfirmed}</p>
          )}

          <label className="flex items-start gap-3 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={guidelinesAccepted}
              onChange={(e) => setGuidelinesAccepted(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#7A1E24]"
            />
            <span>
              Saya menyetujui pedoman penulisan dan kebijakan moderasi ASKALA, serta memahami bahwa naskah akan diperiksa admin sebelum tampil secara publik.
            </span>
          </label>
          {fieldErrors.guidelinesAccepted && (
            <p className="text-xs text-[#7A1E24]">{fieldErrors.guidelinesAccepted}</p>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-4 border-t border-[#E4DDD0] pt-6 dark:border-[#2E2924]">
          {existingStatus !== 'PUBLISHED' && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(false)}
              className="border border-[#D6CEBE] bg-transparent px-6 py-3 text-sm font-medium text-[#1C1917] hover:border-[#1C1917] disabled:opacity-50 rounded-sm dark:border-[#3A332C] dark:text-[#F2EDE4]"
            >
              {saving ? 'Menyimpan...' : 'Simpan sebagai Draf'}
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(true)}
            className="bg-[#7A1E24] px-7 py-3 text-sm font-medium text-white hover:bg-[#61161B] disabled:opacity-50 rounded-sm dark:bg-[#9E2A31]"
          >
            {saving
              ? 'Mengirim...'
              : existingStatus === 'REVISION_REQUESTED'
                ? 'Kirim Ulang Hasil Revisi'
                : existingStatus === 'PUBLISHED'
                  ? 'Ajukan Pembaruan untuk Ditinjau'
                  : 'Kirim untuk Ditinjau'}
          </button>
        </div>
      </div>
    </div>
  );
}
