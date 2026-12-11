import { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Eye,
  FileText,
  FolderKanban,
  LayoutDashboard,
  ListChecks,
  PenLine,
  Settings,
  ShieldCheck,
  Star,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { MarkdownRenderer } from '../components/MarkdownRenderer.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type {
  ArticleRevision,
  Category,
  EditorialReview,
  Profile,
  SiteSettings,
} from '../types/askala.ts';
import { formatIndonesianDate, STATUS_LABELS_ID, type ArticleStatus } from '../utils/editorial.ts';

interface AdminDashboardPageProps {
  onNavigate: (path: string) => void;
}

type AdminSection =
  | 'overview'
  | 'queue'
  | 'all'
  | 'published'
  | 'revisions'
  | 'rejected'
  | 'users'
  | 'categories'
  | 'settings';

interface AdminArticleRow {
  id: number;
  authorId: number;
  authorDisplayName: string;
  authorEmail: string;
  title: string;
  subtitle: string | null;
  slug: string;
  categoryId: number;
  categoryName: string;
  excerpt: string;
  content: string;
  coverImageUrl: string | null;
  status: ArticleStatus;
  isFeatured: boolean;
  isDemo: boolean;
  wordCount: number;
  readingTimeMinutes: number;
  hasPendingUpdate: boolean;
  submittedAt: string | null;
  updatedAt: string;
  publishedAt: string | null;
  authorBio?: string;
  pendingUpdate?: {
    title: string;
    subtitle: string | null;
    excerpt: string;
    content: string;
  } | null;
}

interface AdminUserRow {
  id: number;
  email: string;
  displayName: string;
  penName: string | null;
  role: 'AUTHOR' | 'ADMIN';
  isActive: boolean;
  articleCount: number;
  createdAt: string;
}

interface OverviewData {
  stats: {
    totalArticles: number;
    pending: number;
    inReview: number;
    revisionRequested: number;
    approved: number;
    published: number;
    rejected: number;
    archived: number;
    pendingUpdates: number;
    totalUsers: number;
  };
  recentActivity: Array<{
    id: number;
    articleId: number;
    articleTitle: string;
    action: string;
    feedback: string;
    reviewerName: string;
    createdAt: string;
  }>;
}

export function AdminDashboardPage({ onNavigate }: AdminDashboardPageProps) {
  const { profile, loading: authLoading, refreshProfile, setDirectSession } = useAuth();
  const [hasAdmin, setHasAdmin] = useState<boolean | null>(null);
  const [section, setSection] = useState<AdminSection>('overview');

  // First-run admin claim state (no hardcoded admin credentials)
  const [claimName, setClaimName] = useState('');
  const [claimEmail, setClaimEmail] = useState('');
  const [claimPassword, setClaimPassword] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [articles, setArticles] = useState<AdminArticleRow[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>({});
  const [searchQuery, setSearchQuery] = useState('');

  // Selected article inspection modal
  const [inspectId, setInspectId] = useState<number | null>(null);
  const [inspectData, setInspectData] = useState<{
    article: AdminArticleRow;
    reviews: EditorialReview[];
    revisions: ArticleRevision[];
  } | null>(null);
  const [feedbackInput, setFeedbackInput] = useState('');
  const [adminNoteInput, setAdminNoteInput] = useState('');
  const [techEditOpen, setTechEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editExcerpt, setEditExcerpt] = useState('');
  const [editContent, setEditContent] = useState('');
  const [confirmPublishDialog, setConfirmPublishDialog] = useState(false);

  // Category creation / editing
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  // Reset token modal for admin-assisted reset
  const [issuedResetInfo, setIssuedResetInfo] = useState<{
    email: string;
    token: string;
  } | null>(null);

  const [busy, setBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ hasAdmin: boolean }>('/api/auth/admin-bootstrap-status')
      .then((res) => setHasAdmin(res.hasAdmin))
      .catch(() => setHasAdmin(true));
  }, []);

  const loadSectionData = useCallback(async () => {
    if (!profile || profile.role !== 'ADMIN') return;
    setError(null);
    try {
      if (section === 'overview') {
        const res = await apiFetch<OverviewData>('/api/admin/overview', { requireAuth: true });
        setOverview(res);
      } else if (
        section === 'queue' ||
        section === 'all' ||
        section === 'published' ||
        section === 'revisions' ||
        section === 'rejected'
      ) {
        const params = new URLSearchParams();
        if (section === 'queue') params.set('queue', '1');
        else if (section === 'published') params.set('status', 'PUBLISHED');
        else if (section === 'revisions') params.set('status', 'REVISION_REQUESTED');
        else if (section === 'rejected') params.set('status', 'REJECTED');
        else params.set('status', 'ALL');
        if (searchQuery.trim()) params.set('search', searchQuery.trim());

        const res = await apiFetch<{ articles: AdminArticleRow[] }>(
          `/api/admin/articles?${params.toString()}`,
          { requireAuth: true },
        );
        setArticles(res.articles);
      } else if (section === 'users') {
        const res = await apiFetch<{ users: AdminUserRow[] }>('/api/admin/users', {
          requireAuth: true,
        });
        setUsers(res.users);
      } else if (section === 'categories') {
        const res = await apiFetch<{ categories: Category[] }>('/api/admin/categories', {
          requireAuth: true,
        });
        setCategories(res.categories);
      } else if (section === 'settings') {
        const res = await apiFetch<{ settings: SiteSettings }>('/api/settings');
        setSiteSettings(res.settings);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data admin.');
    }
  }, [profile, section, searchQuery]);

  useEffect(() => {
    loadSectionData();
  }, [loadSectionData]);

  const openInspector = async (id: number) => {
    setInspectId(id);
    setTechEditOpen(false);
    setFeedbackInput('');
    setAdminNoteInput('');
    setActionMessage(null);
    try {
      const res = await apiFetch<{
        article: AdminArticleRow;
        reviews: EditorialReview[];
        revisions: ArticleRevision[];
      }>(`/api/admin/articles/${id}`, { requireAuth: true });
      setInspectData(res);
      setEditTitle(res.article.title);
      setEditExcerpt(res.article.excerpt);
      setEditContent(res.article.content);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuka detail naskah.');
      setInspectId(null);
    }
  };

  const handleModerate = async (action: string) => {
    if (!inspectData) return;
    setBusy(true);
    setError(null);
    setActionMessage(null);
    try {
      await apiFetch(`/api/admin/articles/${inspectData.article.id}/moderate`, {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({
          action,
          feedback: feedbackInput,
          adminNote: adminNoteInput,
          editedTitle: editTitle,
          editedExcerpt: editExcerpt,
          editedContent: editContent,
        }),
      });
      setConfirmPublishDialog(false);
      setTechEditOpen(false);
      setFeedbackInput('');
      setAdminNoteInput('');
      await openInspector(inspectData.article.id);
      await loadSectionData();
      setActionMessage(`Tindakan "${action}" berhasil diterapkan.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses moderasi.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteArticle = async (id: number) => {
    setBusy(true);
    try {
      await apiFetch(`/api/admin/articles/${id}`, {
        method: 'DELETE',
        requireAuth: true,
      });
      setInspectId(null);
      setInspectData(null);
      await loadSectionData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus naskah.');
    } finally {
      setBusy(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaiming(true);
    setClaimError(null);
    try {
      const res = await apiFetch<{ token?: string; profile: Profile }>('/api/auth/claim-admin', {
        method: 'POST',
        body: profile
          ? undefined
          : JSON.stringify({
              displayName: claimName,
              email: claimEmail,
              password: claimPassword,
            }),
      });
      if (res.token) {
        setDirectSession(res.token, res.profile);
      } else {
        await refreshProfile();
      }
      setHasAdmin(true);
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Gagal menetapkan admin.');
    } finally {
      setClaiming(false);
    }
  };

  if (authLoading || hasAdmin === null) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16">
        <div className="h-10 w-64 animate-pulse bg-[#EBE6DF] dark:bg-[#24201C]" />
      </div>
    );
  }

  // First-run Admin Setup when zero admins exist in DB
  if (hasAdmin === false && (!profile || profile.role !== 'ADMIN')) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="border border-[#D6CEBE] bg-white p-8 space-y-5 dark:border-[#2E2924] dark:bg-[#1D1A17]">
          <div className="flex items-center gap-2 text-[#7A1E24] dark:text-[#C45158]">
            <ShieldCheck className="h-5 w-5" />
            <span className="text-xs font-semibold tracking-widest uppercase">
              Pengaturan Awal Redaksi
            </span>
          </div>
          <h1 className="font-serif text-3xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
            Tetapkan Akun Admin Pertama
          </h1>
          <p className="text-sm text-[#57534E] dark:text-[#A8A29E]">
            Belum ada akun Admin Redaksi di database ASKALA. Formulir satu kali ini menetapkan pengelola utama secara aman dan otomatis terkunci setelah admin pertama terdaftar.
          </p>

          {claimError && (
            <div className="border border-[#7A1E24]/40 bg-[#7A1E24]/5 p-3 text-sm text-[#7A1E24]">
              {claimError}
            </div>
          )}

          <form onSubmit={handleClaimAdmin} className="space-y-4">
            {profile ? (
              <div className="border border-[#E4DDD0] bg-[#F3EFE7] p-4 text-sm dark:border-[#2E2924] dark:bg-[#24201C]">
                Anda sedang masuk sebagai <strong>{profile.displayName}</strong> ({profile.email}). Klik tombol di bawah untuk menetapkan akun ini sebagai Admin Redaksi ASKALA.
              </div>
            ) : (
              <>
                <div>
                  <label htmlFor="claim-name" className="block text-sm font-medium mb-1">
                    Nama Lengkap Admin
                  </label>
                  <input
                    id="claim-name"
                    required
                    value={claimName}
                    onChange={(e) => setClaimName(e.target.value)}
                    className="w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2 text-sm rounded-sm dark:border-[#3A332C] dark:bg-[#141210]"
                  />
                </div>
                <div>
                  <label htmlFor="claim-email" className="block text-sm font-medium mb-1">
                    Email Admin
                  </label>
                  <input
                    id="claim-email"
                    type="email"
                    required
                    value={claimEmail}
                    onChange={(e) => setClaimEmail(e.target.value)}
                    className="w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2 text-sm rounded-sm dark:border-[#3A332C] dark:bg-[#141210]"
                  />
                </div>
                <div>
                  <label htmlFor="claim-pass" className="block text-sm font-medium mb-1">
                    Kata Sandi Admin (min 8 karakter)
                  </label>
                  <input
                    id="claim-pass"
                    type="password"
                    required
                    minLength={8}
                    value={claimPassword}
                    onChange={(e) => setClaimPassword(e.target.value)}
                    className="w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2 text-sm rounded-sm dark:border-[#3A332C] dark:bg-[#141210]"
                  />
                </div>
              </>
            )}
            <button
              type="submit"
              disabled={claiming}
              className="w-full bg-[#7A1E24] py-2.5 text-sm font-medium text-white rounded-sm disabled:opacity-50"
            >
              {claiming ? 'Memproses...' : 'Aktifkan Akses Admin Pertama'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!profile || profile.role !== 'ADMIN') {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-5">
        <h1 className="font-serif text-3xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
          Akses Terbatas untuk Admin Redaksi
        </h1>
        <p className="text-sm text-[#57534E] dark:text-[#A8A29E]">
          {profile
            ? 'Akun Anda berstatus Penulis dan tidak memiliki izin moderasi admin.'
            : 'Silakan masuk menggunakan akun Admin Redaksi ASKALA.'}
        </p>
        <div className="flex justify-center gap-3">
          {!profile ? (
            <button
              type="button"
              onClick={() => onNavigate('/masuk')}
              className="bg-[#7A1E24] px-6 py-2.5 text-sm font-medium text-white rounded-sm"
            >
              Masuk
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('/dashboard')}
              className="bg-[#7A1E24] px-6 py-2.5 text-sm font-medium text-white rounded-sm"
            >
              Ke Dashboard Penulis
            </button>
          )}
        </div>
      </div>
    );
  }

  const sidebarItems: Array<{ id: AdminSection; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Ringkasan', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'queue', label: 'Antrean Tulisan', icon: <ListChecks className="h-4 w-4" /> },
    { id: 'all', label: 'Semua Tulisan', icon: <FileText className="h-4 w-4" /> },
    { id: 'published', label: 'Tulisan Diterbitkan', icon: <CheckCircle2 className="h-4 w-4" /> },
    { id: 'revisions', label: 'Revisi', icon: <PenLine className="h-4 w-4" /> },
    { id: 'rejected', label: 'Tulisan Ditolak', icon: <XCircle className="h-4 w-4" /> },
    { id: 'users', label: 'Pengguna', icon: <Users className="h-4 w-4" /> },
    { id: 'categories', label: 'Kategori', icon: <FolderKanban className="h-4 w-4" /> },
    { id: 'settings', label: 'Pengaturan Website', icon: <Settings className="h-4 w-4" /> },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Sidebar */}
        <aside className="lg:col-span-3 space-y-6">
          <div className="border-b border-[#E4DDD0] pb-4 dark:border-[#2E2924]">
            <p className="text-xs font-semibold tracking-widest uppercase text-[#7A1E24] dark:text-[#C45158]">
              Panel Moderasi
            </p>
            <h1 className="mt-1 font-serif text-2xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
              Redaksi ASKALA
            </h1>
            <p className="mt-1 text-xs text-[#57534E] dark:text-[#A8A29E]">{profile.displayName}</p>
          </div>

          <nav aria-label="Menu Admin" className="flex flex-col gap-1">
            {sidebarItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-sm text-left transition-colors ${
                  section === item.id
                    ? 'bg-[#7A1E24] text-white dark:bg-[#9E2A31]'
                    : 'text-[#57534E] hover:bg-[#F3EFE7] hover:text-[#1C1917] dark:text-[#A8A29E] dark:hover:bg-[#1D1A17] dark:hover:text-[#F2EDE4]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </aside>

        {/* Main Panel */}
        <div className="lg:col-span-9 space-y-6">
          {error && (
            <div className="border border-[#7A1E24]/40 bg-[#7A1E24]/5 p-4 text-sm text-[#7A1E24] dark:text-[#E58D93]">
              {error}
            </div>
          )}
          {actionMessage && (
            <div className="border border-emerald-700/30 bg-emerald-700/5 p-4 text-sm text-emerald-800 dark:text-emerald-300">
              {actionMessage}
            </div>
          )}

          {/* OVERVIEW */}
          {section === 'overview' && overview && (
            <div className="space-y-8">
              <h2 className="font-serif text-3xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
                Ringkasan Redaksi
              </h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  { label: 'Total Naskah', value: overview.stats.totalArticles },
                  { label: 'Menunggu', value: overview.stats.pending },
                  { label: 'Ditinjau', value: overview.stats.inReview },
                  { label: 'Perlu Revisi', value: overview.stats.revisionRequested },
                  { label: 'Diterbitkan', value: overview.stats.published },
                  { label: 'Total Pengguna', value: overview.stats.totalUsers },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="border border-[#E4DDD0] bg-white p-4 dark:border-[#2E2924] dark:bg-[#1D1A17]"
                  >
                    <div className="font-mono text-2xl font-semibold tabular-nums text-[#1C1917] dark:text-[#F2EDE4]">
                      {kpi.value}
                    </div>
                    <div className="mt-1 text-xs text-[#57534E] dark:text-[#A8A29E]">
                      {kpi.label}
                    </div>
                  </div>
                ))}
              </div>

              <div className="border border-[#E4DDD0] bg-white p-6 space-y-4 dark:border-[#2E2924] dark:bg-[#1D1A17]">
                <h3 className="font-serif text-xl font-semibold">Aktivitas Publikasi Terbaru</h3>
                <div className="divide-y divide-[#E4DDD0] dark:divide-[#2E2924]">
                  {overview.recentActivity.map((act) => (
                    <div key={act.id} className="py-3 flex items-start justify-between gap-4 text-sm">
                      <div>
                        <span className="font-medium text-[#1C1917] dark:text-[#F2EDE4]">
                          {act.articleTitle}
                        </span>
                        <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                          {act.action} oleh {act.reviewerName}
                          {act.feedback ? ` — ${act.feedback}` : ''}
                        </p>
                      </div>
                      <span className="text-xs text-[#78716C] tabular-nums whitespace-nowrap">
                        {formatIndonesianDate(act.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ARTICLES QUEUE / LISTS */}
          {(section === 'queue' ||
            section === 'all' ||
            section === 'published' ||
            section === 'revisions' ||
            section === 'rejected') && (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="font-serif text-3xl font-semibold">
                  {sidebarItems.find((s) => s.id === section)?.label}
                </h2>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari judul atau penulis..."
                  className="border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm rounded-sm focus:border-[#7A1E24] focus:outline-none dark:border-[#3A332C] dark:bg-[#1D1A17]"
                />
              </div>

              {articles.length === 0 ? (
                <div className="border border-[#E4DDD0] bg-[#F3EFE7]/40 p-10 text-center text-sm text-[#57534E] dark:border-[#2E2924] dark:bg-[#1D1A17]">
                  Tidak ada naskah dalam daftar ini.
                </div>
              ) : (
                <div className="overflow-x-auto border border-[#E4DDD0] bg-white dark:border-[#2E2924] dark:bg-[#1D1A17]">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E4DDD0] bg-[#F3EFE7] text-xs font-semibold text-[#57534E] dark:border-[#2E2924] dark:bg-[#24201C] dark:text-[#A8A29E]">
                      <tr>
                        <th className="px-4 py-3">Judul & Penulis</th>
                        <th className="px-4 py-3">Kategori</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Tanggal Kirim</th>
                        <th className="px-4 py-3 text-right">Tindakan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4DDD0] dark:divide-[#2E2924]">
                      {articles.map((art) => (
                        <tr key={art.id} className="hover:bg-[#FBF9F5] dark:hover:bg-[#24201C]/50">
                          <td className="px-4 py-3.5">
                            <div className="font-medium text-[#1C1917] dark:text-[#F2EDE4]">
                              {art.title}
                            </div>
                            <div className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                              {art.authorDisplayName} ({art.authorEmail})
                              {art.isFeatured ? ' · Pilihan Editor' : ''}
                              {art.hasPendingUpdate ? ' · Ada Usulan Pembaruan' : ''}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-xs text-[#57534E] dark:text-[#A8A29E]">
                            {art.categoryName}
                          </td>
                          <td className="px-4 py-3.5 text-xs font-semibold">
                            {STATUS_LABELS_ID[art.status] || art.status}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                            {formatIndonesianDate(art.submittedAt)}
                          </td>
                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openInspector(art.id)}
                              className="inline-flex items-center gap-1.5 bg-[#1C1917] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#7A1E24] rounded-sm dark:bg-[#F2EDE4] dark:text-[#1C1917]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Periksa</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* USERS */}
          {section === 'users' && (
            <div className="space-y-5">
              <h2 className="font-serif text-3xl font-semibold">Pengguna Terdaftar</h2>
              {issuedResetInfo && (
                <div className="border border-[#7A1E24]/40 bg-[#7A1E24]/5 p-4 text-sm space-y-1">
                  <div className="font-semibold">
                    Token Reset Kata Sandi untuk {issuedResetInfo.email}:
                  </div>
                  <div className="font-mono text-xs break-all bg-white p-2 border border-[#D6CEBE] dark:bg-[#141210]">
                    {issuedResetInfo.token}
                  </div>
                  <p className="text-xs text-[#57534E]">
                    Berikan token ini kepada pengguna bersangkutan untuk dimasukkan pada halaman Atur Ulang Kata Sandi.
                  </p>
                </div>
              )}
              <div className="overflow-x-auto border border-[#E4DDD0] bg-white dark:border-[#2E2924] dark:bg-[#1D1A17]">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E4DDD0] bg-[#F3EFE7] text-xs font-semibold text-[#57534E] dark:border-[#2E2924] dark:bg-[#24201C] dark:text-[#A8A29E]">
                    <tr>
                      <th className="px-4 py-3">Nama & Email</th>
                      <th className="px-4 py-3">Peran</th>
                      <th className="px-4 py-3">Naskah</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4DDD0] dark:divide-[#2E2924]">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="px-4 py-3">
                          <div className="font-medium">{u.displayName}</div>
                          <div className="text-xs text-[#57534E]">{u.email}</div>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold">{u.role}</td>
                        <td className="px-4 py-3 text-xs tabular-nums">{u.articleCount}</td>
                        <td className="px-4 py-3 text-xs">
                          {u.isActive ? 'Aktif' : 'Dinonaktifkan'}
                        </td>
                        <td className="px-4 py-3 text-right space-x-3 whitespace-nowrap">
                          {u.id !== profile.id && (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/api/admin/users/${u.id}`, {
                                    method: 'PATCH',
                                    requireAuth: true,
                                    body: JSON.stringify({
                                      role: u.role === 'ADMIN' ? 'AUTHOR' : 'ADMIN',
                                    }),
                                  });
                                  loadSectionData();
                                }}
                                className="text-xs font-medium text-[#7A1E24] hover:underline"
                              >
                                {u.role === 'ADMIN' ? 'Jadikan Penulis' : 'Angkat Admin'}
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/api/admin/users/${u.id}`, {
                                    method: 'PATCH',
                                    requireAuth: true,
                                    body: JSON.stringify({ isActive: !u.isActive }),
                                  });
                                  loadSectionData();
                                }}
                                className="text-xs text-[#57534E] hover:underline"
                              >
                                {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await apiFetch<{ token: string }>(
                                `/api/admin/users/${u.id}/reset-token`,
                                { method: 'POST', requireAuth: true },
                              );
                              setIssuedResetInfo({ email: u.email, token: res.token });
                            }}
                            className="text-xs text-[#1C1917] hover:underline dark:text-[#F2EDE4]"
                          >
                            Buat Token Reset
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CATEGORIES */}
          {section === 'categories' && (
            <div className="space-y-6">
              <h2 className="font-serif text-3xl font-semibold">Manajemen Kategori Tulisan</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newCatName.trim()) return;
                  await apiFetch('/api/admin/categories', {
                    method: 'POST',
                    requireAuth: true,
                    body: JSON.stringify({ name: newCatName, description: newCatDesc }),
                  });
                  setNewCatName('');
                  setNewCatDesc('');
                  loadSectionData();
                }}
                className="border border-[#E4DDD0] bg-white p-5 grid grid-cols-1 gap-4 sm:grid-cols-12 items-end dark:border-[#2E2924] dark:bg-[#1D1A17]"
              >
                <div className="sm:col-span-4">
                  <label htmlFor="new-cat-name" className="block text-xs font-medium mb-1">
                    Nama Kategori Baru
                  </label>
                  <input
                    id="new-cat-name"
                    required
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="Contoh: Jurnalisme Warga"
                    className="w-full border border-[#D6CEBE] px-3 py-2 text-sm rounded-sm dark:border-[#3A332C] dark:bg-[#141210]"
                  />
                </div>
                <div className="sm:col-span-6">
                  <label htmlFor="new-cat-desc" className="block text-xs font-medium mb-1">
                    Deskripsi Singkat
                  </label>
                  <input
                    id="new-cat-desc"
                    value={newCatDesc}
                    onChange={(e) => setNewCatDesc(e.target.value)}
                    placeholder="Keterangan singkat rubrik..."
                    className="w-full border border-[#D6CEBE] px-3 py-2 text-sm rounded-sm dark:border-[#3A332C] dark:bg-[#141210]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="w-full bg-[#7A1E24] py-2 text-sm font-medium text-white rounded-sm"
                  >
                    Tambah
                  </button>
                </div>
              </form>

              <div className="divide-y divide-[#E4DDD0] border border-[#E4DDD0] bg-white dark:divide-[#2E2924] dark:border-[#2E2924] dark:bg-[#1D1A17]">
                {categories.map((cat) => (
                  <div key={cat.id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-medium">
                        {cat.name}{' '}
                        <span className="text-xs text-[#78716C]">
                          ({cat.isActive ? 'Aktif' : 'Nonaktif'})
                        </span>
                      </div>
                      <div className="text-xs text-[#57534E]">{cat.description}</div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/categories/${cat.id}`, {
                          method: 'PATCH',
                          requireAuth: true,
                          body: JSON.stringify({ isActive: !cat.isActive }),
                        });
                        loadSectionData();
                      }}
                      className="text-xs font-medium text-[#7A1E24] hover:underline"
                    >
                      {cat.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* WEBSITE SETTINGS & EDITORIAL MODERATION GUIDELINES */}
          {section === 'settings' && (
            <div className="space-y-8">
              <h2 className="font-serif text-3xl font-semibold">
                Pengaturan Website & Pedoman Moderasi
              </h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/admin/settings', {
                    method: 'PATCH',
                    requireAuth: true,
                    body: JSON.stringify(siteSettings),
                  });
                  setActionMessage('Pengaturan website berhasil disimpan.');
                }}
                className="border border-[#E4DDD0] bg-white p-6 space-y-4 dark:border-[#2E2924] dark:bg-[#1D1A17]"
              >
                <div>
                  <label htmlFor="set-tagline" className="block text-sm font-medium mb-1">
                    Tagline Utama
                  </label>
                  <input
                    id="set-tagline"
                    value={siteSettings.tagline || ''}
                    onChange={(e) =>
                      setSiteSettings((s) => ({ ...s, tagline: e.target.value }))
                    }
                    className="w-full border border-[#D6CEBE] px-3.5 py-2 text-sm rounded-sm dark:border-[#3A332C] dark:bg-[#141210]"
                  />
                </div>
                <div>
                  <label htmlFor="set-notice" className="block text-sm font-medium mb-1">
                    Pemberitahuan Redaksi di Beranda
                  </label>
                  <textarea
                    id="set-notice"
                    rows={2}
                    value={siteSettings.editorial_notice || ''}
                    onChange={(e) =>
                      setSiteSettings((s) => ({ ...s, editorial_notice: e.target.value }))
                    }
                    className="w-full border border-[#D6CEBE] px-3.5 py-2 text-sm rounded-sm dark:border-[#3A332C] dark:bg-[#141210]"
                  />
                </div>
                <div>
                  <label htmlFor="set-email" className="block text-sm font-medium mb-1">
                    Email Kontak Redaksi
                  </label>
                  <input
                    id="set-email"
                    value={siteSettings.contact_email || ''}
                    onChange={(e) =>
                      setSiteSettings((s) => ({ ...s, contact_email: e.target.value }))
                    }
                    className="w-full border border-[#D6CEBE] px-3.5 py-2 text-sm rounded-sm dark:border-[#3A332C] dark:bg-[#141210]"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-[#7A1E24] px-5 py-2.5 text-sm font-medium text-white rounded-sm"
                >
                  Simpan Pengaturan
                </button>
              </form>

              <div className="border border-[#D6CEBE] bg-[#F3EFE7] p-6 space-y-3 dark:border-[#3A332C] dark:bg-[#1D1A17]">
                <h3 className="font-serif text-xl font-semibold">Pedoman Moderasi Admin</h3>
                <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#44403C] dark:text-[#D6D3CD]">
                  <li>Periksa orisinalitas, kejelasan gagasan, kualitas penyajian, dan relevansi kategori.</li>
                  <li>Pastikan bebas dari plagiarisme yang diketahui, doxing, atau pelanggaran privasi dan hak cipta.</li>
                  <li>Jangan menolak tulisan semata-mata karena perbedaan pendapat atau kritik sosial yang tajam.</li>
                  <li>Selalu tuliskan catatan perbaikan saat meminta revisi dan alasan jelas saat menolak naskah.</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ARTICLE MODERATION INSPECTOR MODAL */}
      {inspectId && inspectData && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 p-4 sm:p-6">
          <div className="mx-auto max-w-5xl border border-[#D6CEBE] bg-[#FBF9F5] p-6 sm:p-8 space-y-6 dark:border-[#3A332C] dark:bg-[#141210]">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4DDD0] pb-4 dark:border-[#2E2924]">
              <div>
                <div className="text-xs font-semibold text-[#7A1E24] dark:text-[#C45158]">
                  Pemeriksaan Naskah · {STATUS_LABELS_ID[inspectData.article.status]}
                </div>
                <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
                  {inspectData.article.title}
                </h2>
                <p className="mt-1 text-xs text-[#57534E] dark:text-[#A8A29E]">
                  Penulis: {inspectData.article.authorDisplayName} ({inspectData.article.authorEmail}) · Kategori:{' '}
                  {inspectData.article.categoryName} · Dikirim:{' '}
                  {formatIndonesianDate(inspectData.article.submittedAt)} ·{' '}
                  {inspectData.article.wordCount} kata
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setInspectId(null);
                  setInspectData(null);
                }}
                className="border border-[#D6CEBE] px-3 py-1.5 text-xs font-medium rounded-sm dark:border-[#3A332C]"
              >
                Tutup Pemeriksaan
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="border border-[#7A1E24]/40 bg-[#7A1E24]/5 p-3.5 text-sm text-[#7A1E24] dark:text-[#E58D93]"
              >
                {error}
              </div>
            )}
            {actionMessage && (
              <div className="border border-emerald-700/30 bg-emerald-700/5 p-3.5 text-sm text-emerald-800 dark:text-emerald-300">
                {actionMessage}
              </div>
            )}

            {/* Pending Update Notice for already-published article */}
            {inspectData.article.pendingUpdate && (
              <div className="border border-[#7A1E24]/40 bg-[#7A1E24]/5 p-5 space-y-3">
                <div className="font-semibold text-sm text-[#7A1E24]">
                  Penulis Mengajukan Pembaruan pada Tulisan Terbit
                </div>
                <div className="text-sm space-y-1">
                  <div>
                    <strong>Judul Usulan:</strong> {inspectData.article.pendingUpdate.title}
                  </div>
                  <div>
                    <strong>Ringkasan Usulan:</strong> {inspectData.article.pendingUpdate.excerpt}
                  </div>
                </div>
                <div className="max-h-60 overflow-y-auto border border-[#E4DDD0] bg-white p-4 dark:bg-[#1D1A17]">
                  <MarkdownRenderer
                    content={inspectData.article.pendingUpdate.content}
                    useDropCap={false}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleModerate('APPROVE_PENDING_UPDATE')}
                    className="bg-emerald-800 px-4 py-2 text-xs font-medium text-white rounded-sm"
                  >
                    Terapkan Pembaruan ke Publik
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleModerate('REJECT_PENDING_UPDATE')}
                    className="border border-[#7A1E24] px-4 py-2 text-xs font-medium text-[#7A1E24] rounded-sm"
                  >
                    Tolak Pembaruan
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              {/* Reading Pane / Technical Edit */}
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold tracking-wider uppercase text-[#57534E]">
                    Mode Baca Naskah
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTechEditOpen((prev) => !prev)}
                    className="text-xs font-medium text-[#7A1E24] hover:underline"
                  >
                    {techEditOpen ? 'Batal Sunting Teknis' : 'Sunting Kesalahan Teknis / Format'}
                  </button>
                </div>

                {techEditOpen ? (
                  <div className="space-y-3 border border-[#D6CEBE] bg-white p-4 dark:border-[#3A332C] dark:bg-[#1D1A17]">
                    <input
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full border border-[#D6CEBE] px-3 py-2 text-sm font-serif dark:bg-[#141210]"
                    />
                    <textarea
                      rows={2}
                      value={editExcerpt}
                      onChange={(e) => setEditExcerpt(e.target.value)}
                      className="w-full border border-[#D6CEBE] px-3 py-2 text-xs dark:bg-[#141210]"
                    />
                    <textarea
                      rows={12}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full border border-[#D6CEBE] px-3 py-2 text-sm dark:bg-[#141210]"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleModerate('ADMIN_EDITED')}
                      className="bg-[#1C1917] px-4 py-2 text-xs font-medium text-white rounded-sm"
                    >
                      Simpan Suntingan Teknis (Catat Revisi)
                    </button>
                  </div>
                ) : (
                  <div className="max-h-[520px] overflow-y-auto border border-[#E4DDD0] bg-white p-6 space-y-4 dark:border-[#2E2924] dark:bg-[#1D1A17]">
                    <p className="text-xs italic text-[#57534E] border-b border-[#E4DDD0] pb-3 dark:border-[#2E2924]">
                      Ringkasan: {inspectData.article.excerpt}
                    </p>
                    <MarkdownRenderer content={inspectData.article.content} useDropCap={false} />
                  </div>
                )}
              </div>

              {/* Moderation Controls & History */}
              <div className="lg:col-span-5 space-y-5">
                <div className="border border-[#E4DDD0] bg-white p-5 space-y-4 dark:border-[#2E2924] dark:bg-[#1D1A17]">
                  <h3 className="font-serif text-lg font-semibold">Keputusan & Catatan Redaksi</h3>

                  <div>
                    <label htmlFor="mod-feedback" className="block text-xs font-medium mb-1">
                      Catatan untuk Penulis (Wajib diisi untuk permintaan revisi atau penolakan)
                    </label>
                    <textarea
                      id="mod-feedback"
                      rows={3}
                      value={feedbackInput}
                      onChange={(e) => setFeedbackInput(e.target.value)}
                      placeholder="Tuliskan saran perbaikan atau alasan penolakan yang konstruktif..."
                      className="w-full border border-[#D6CEBE] bg-[#FBF9F5] p-2.5 text-xs rounded-sm dark:border-[#3A332C] dark:bg-[#141210]"
                    />
                  </div>

                  <div>
                    <label htmlFor="mod-internal" className="block text-xs font-medium mb-1">
                      Catatan Internal Admin (Tidak terlihat publik maupun penulis)
                    </label>
                    <textarea
                      id="mod-internal"
                      rows={2}
                      value={adminNoteInput}
                      onChange={(e) => setAdminNoteInput(e.target.value)}
                      placeholder="Catatan internal redaksi..."
                      className="w-full border border-[#D6CEBE] bg-[#FBF9F5] p-2.5 text-xs rounded-sm dark:border-[#3A332C] dark:bg-[#141210]"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2">
                    {(inspectData.article.status === 'PENDING' ||
                      inspectData.article.status === 'REJECTED' ||
                      inspectData.article.status === 'REVISION_REQUESTED') && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleModerate('IN_REVIEW')}
                        className="border border-[#1C1917] px-3 py-2 text-xs font-medium rounded-sm"
                      >
                        Mulai Tinjau
                      </button>
                    )}

                    {(inspectData.article.status === 'PENDING' ||
                      inspectData.article.status === 'IN_REVIEW' ||
                      inspectData.article.status === 'APPROVED' ||
                      inspectData.article.status === 'PUBLISHED') && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleModerate('REVISION_REQUESTED')}
                        className="border border-amber-700 px-3 py-2 text-xs font-medium text-amber-800 rounded-sm dark:text-amber-300"
                      >
                        Minta Revisi
                      </button>
                    )}

                    {(inspectData.article.status === 'PENDING' ||
                      inspectData.article.status === 'IN_REVIEW' ||
                      inspectData.article.status === 'REVISION_REQUESTED') && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleModerate('APPROVED')}
                        className="bg-[#1C1917] px-3 py-2 text-xs font-medium text-white rounded-sm dark:bg-[#F2EDE4] dark:text-[#1C1917]"
                      >
                        Setujui Naskah
                      </button>
                    )}

                    {(inspectData.article.status === 'APPROVED' ||
                      inspectData.article.status === 'ARCHIVED') && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmPublishDialog(true)}
                        className="bg-[#7A1E24] px-4 py-2 text-xs font-medium text-white rounded-sm"
                      >
                        Terbitkan ke Publik
                      </button>
                    )}

                    {(inspectData.article.status === 'PENDING' ||
                      inspectData.article.status === 'IN_REVIEW' ||
                      inspectData.article.status === 'REVISION_REQUESTED' ||
                      inspectData.article.status === 'APPROVED') && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleModerate('REJECTED')}
                        className="border border-[#7A1E24] px-3 py-2 text-xs font-medium text-[#7A1E24] rounded-sm"
                      >
                        Tolak Naskah
                      </button>
                    )}

                    {(inspectData.article.status === 'PUBLISHED' ||
                      inspectData.article.status === 'APPROVED') && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleModerate('ARCHIVED')}
                        className="inline-flex items-center gap-1 border border-[#D6CEBE] px-3 py-2 text-xs rounded-sm"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        <span>Arsipkan</span>
                      </button>
                    )}

                    {inspectData.article.status === 'PUBLISHED' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleModerate('TOGGLE_FEATURED')}
                        className="inline-flex items-center gap-1 border border-[#D6CEBE] px-3 py-2 text-xs rounded-sm"
                      >
                        <Star className="h-3.5 w-3.5" />
                        <span>
                          {inspectData.article.isFeatured
                            ? 'Hapus Pilihan Editor'
                            : 'Jadikan Pilihan Editor'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDeleteArticle(inspectData.article.id)}
                      className="inline-flex items-center gap-1 border border-[#D6CEBE] px-3 py-2 text-xs text-[#78716C] hover:text-[#7A1E24] rounded-sm"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>

                {/* History */}
                <div className="border border-[#E4DDD0] bg-white p-5 space-y-3 max-h-64 overflow-y-auto dark:border-[#2E2924] dark:bg-[#1D1A17]">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                    Riwayat Status & Revisi
                  </h3>
                  <div className="space-y-2 text-xs">
                    {inspectData.reviews.map((rev) => (
                      <div key={rev.id} className="border-b border-[#E4DDD0] pb-2 dark:border-[#2E2924]">
                        <div className="font-semibold">
                          {rev.action} · {rev.reviewerName} · {formatIndonesianDate(rev.createdAt)}
                        </div>
                        {rev.feedback && <div className="text-[#57534E]">{rev.feedback}</div>}
                        {rev.adminNote && (
                          <div className="italic text-[#7A1E24]">Catatan internal: {rev.adminNote}</div>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="pt-2 space-y-1 text-xs text-[#57534E]">
                    {inspectData.revisions.map((r) => (
                      <div key={r.id}>
                        Versi {r.versionNumber} · {r.changeSummary} ({r.changedByName})
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PUBLISH CONFIRMATION DIALOG */}
      {confirmPublishDialog && inspectData && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4">
          <div className="max-w-md w-full border border-[#D6CEBE] bg-[#FBF9F5] p-6 space-y-4 dark:border-[#3A332C] dark:bg-[#1D1A17]">
            <h3 className="font-serif text-2xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
              Konfirmasi Penerbitan
            </h3>
            <p className="text-sm text-[#57534E] dark:text-[#A8A29E]">
              Anda akan menerbitkan tulisan berjudul{' '}
              <strong className="text-[#1C1917] dark:text-[#F2EDE4]">
                “{inspectData.article.title}”
              </strong>{' '}
              oleh {inspectData.article.authorDisplayName} ke halaman publik ASKALA. Lanjutkan?
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmPublishDialog(false)}
                className="border border-[#D6CEBE] px-4 py-2 text-xs font-medium rounded-sm"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleModerate('PUBLISHED')}
                className="bg-[#7A1E24] px-5 py-2 text-xs font-medium text-white rounded-sm"
              >
                {busy ? 'Menerbitkan...' : 'Ya, Terbitkan Sekarang'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
