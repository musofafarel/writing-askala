import { useCallback, useEffect, useState } from 'react';
import { Bell, Bookmark, FileEdit, LogOut, Plus, Trash2, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type { AuthorArticleRecord, NotificationItem } from '../types/askala.ts';
import { formatIndonesianDate, STATUS_LABELS_ID } from '../utils/editorial.ts';

interface AuthorDashboardPageProps {
  onNavigate: (path: string) => void;
}

interface SummaryCounts {
  total: number;
  draft: number;
  pending: number;
  inReview: number;
  revisionRequested: number;
  approved: number;
  published: number;
  rejected: number;
  archived: number;
}

interface BookmarkItem {
  bookmarkId: number;
  id: number;
  title: string;
  slug: string;
  authorDisplayName: string;
  categoryName: string;
  excerpt: string;
  readingTimeMinutes: number;
  publishedAt: string;
}

export function AuthorDashboardPage({ onNavigate }: AuthorDashboardPageProps) {
  const { profile, loading: authLoading, logout, refreshProfile } = useAuth();
  const [tab, setTab] = useState<'articles' | 'notifications' | 'bookmarks' | 'profile'>('articles');

  const [articles, setArticles] = useState<AuthorArticleRecord[]>([]);
  const [summary, setSummary] = useState<SummaryCounts | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [selectedFeedbackArticle, setSelectedFeedbackArticle] =
    useState<AuthorArticleRecord | null>(null);

  const [displayName, setDisplayName] = useState('');
  const [penName, setPenName] = useState('');
  const [bio, setBio] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const [artRes, notifRes, bmRes] = await Promise.all([
        apiFetch<{ articles: AuthorArticleRecord[]; summary: SummaryCounts }>(
          '/api/author/articles',
          { requireAuth: true },
        ),
        apiFetch<{ notifications: NotificationItem[] }>('/api/author/notifications', {
          requireAuth: true,
        }),
        apiFetch<{ bookmarks: BookmarkItem[] }>('/api/author/bookmarks', {
          requireAuth: true,
        }),
      ]);
      setArticles(artRes.articles);
      setSummary(artRes.summary);
      setNotifications(notifRes.notifications);
      setBookmarks(bmRes.bookmarks);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat dashboard penulis.');
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setPenName(profile.penName || '');
      setBio(profile.bio || '');
      loadData();
    }
  }, [profile, loadData]);

  const handleDeleteDraft = async (art: AuthorArticleRecord) => {
    try {
      await apiFetch(`/api/author/articles/${art.id}`, {
        method: 'DELETE',
        requireAuth: true,
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus draf.');
    }
  };

  const handleMarkRead = async (id: number) => {
    await apiFetch(`/api/author/notifications/${id}/read`, {
      method: 'PATCH',
      requireAuth: true,
    });
    await loadData();
    await refreshProfile();
  };

  const handleMarkAllRead = async () => {
    await apiFetch('/api/author/notifications/read-all', {
      method: 'POST',
      requireAuth: true,
    });
    await loadData();
    await refreshProfile();
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMessage(null);
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify({ displayName, penName, bio }),
      });
      await refreshProfile();
      setProfileMessage('Profil penulis berhasil diperbarui.');
    } catch (err) {
      setProfileMessage(err instanceof Error ? err.message : 'Gagal menyimpan profil.');
    } finally {
      setProfileSaving(false);
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16">
        <div className="h-10 w-64 animate-pulse bg-[#EBE6DF] dark:bg-[#24201C]" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-6">
        <h1 className="font-serif text-3xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
          Dashboard Penulis ASKALA
        </h1>
        <p className="text-sm text-[#57534E] dark:text-[#A8A29E]">
          Silakan masuk ke akun Anda untuk mengelola naskah, melihat catatan revisi, dan memantau status publikasi.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/masuk')}
          className="bg-[#7A1E24] px-6 py-3 text-sm font-medium text-white rounded-sm"
        >
          Masuk ke Akun
        </button>
      </div>
    );
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const actionAlerts = articles.filter(
    (a) => a.status === 'REVISION_REQUESTED' || a.status === 'REJECTED',
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-6 border-b border-[#E4DDD0] pb-8 sm:flex-row sm:items-end sm:justify-between dark:border-[#2E2924]">
        <div>
          <p className="text-xs font-semibold tracking-widest uppercase text-[#7A1E24] dark:text-[#C45158]">
            Meja Kerja Penulis
          </p>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
            Halo, {profile.penName || profile.displayName}
          </h1>
          <p className="mt-1 text-sm text-[#57534E] dark:text-[#A8A29E]">
            {profile.email} · Peran: {profile.role === 'ADMIN' ? 'Admin Redaksi & Penulis' : 'Penulis'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {profile.role === 'ADMIN' && (
            <button
              type="button"
              onClick={() => onNavigate('/admin')}
              className="border border-[#7A1E24] px-4 py-2 text-sm font-medium text-[#7A1E24] hover:bg-[#7A1E24] hover:text-white transition-colors rounded-sm dark:border-[#C45158] dark:text-[#C45158]"
            >
              Buka Dashboard Admin
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('/kirim-tulisan')}
            className="inline-flex items-center gap-2 bg-[#7A1E24] px-4 py-2 text-sm font-medium text-white hover:bg-[#61161B] rounded-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Tulis Naskah Baru</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              await logout();
              onNavigate('/');
            }}
            className="inline-flex items-center gap-1.5 border border-[#D6CEBE] px-3.5 py-2 text-sm text-[#57534E] hover:text-[#1C1917] rounded-sm dark:border-[#3A332C] dark:text-[#A8A29E]"
          >
            <LogOut className="h-4 w-4" />
            <span>Keluar</span>
          </button>
        </div>
      </div>

      {/* Revision / Rejection Alert */}
      {actionAlerts.length > 0 && (
        <div className="mt-6 border border-[#7A1E24]/40 bg-[#7A1E24]/5 p-4 text-sm">
          <p className="font-medium text-[#7A1E24] dark:text-[#E58D93]">
            Perhatian Redaksi: Terdapat {actionAlerts.length} naskah dengan permintaan revisi atau keputusan penolakan. Klik “Lihat Catatan” pada daftar di bawah untuk membacanya.
          </p>
        </div>
      )}

      {/* Summary Counts */}
      {summary && (
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7 border-b border-[#E4DDD0] pb-8 dark:border-[#2E2924]">
          {[
            { label: 'Total Tulisan', value: summary.total },
            { label: 'Draf', value: summary.draft },
            { label: 'Menunggu', value: summary.pending },
            { label: 'Ditinjau', value: summary.inReview },
            { label: 'Perlu Revisi', value: summary.revisionRequested },
            { label: 'Diterbitkan', value: summary.published },
            { label: 'Ditolak', value: summary.rejected },
          ].map((stat) => (
            <div key={stat.label} className="border border-[#E4DDD0] bg-white p-4 dark:border-[#2E2924] dark:bg-[#1D1A17]">
              <div className="font-mono text-2xl font-semibold text-[#1C1917] tabular-nums dark:text-[#F2EDE4]">
                {stat.value}
              </div>
              <div className="mt-1 text-xs text-[#57534E] dark:text-[#A8A29E]">{stat.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-[#E4DDD0] pb-4 dark:border-[#2E2924]">
        <button
          type="button"
          onClick={() => setTab('articles')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-sm ${
            tab === 'articles'
              ? 'bg-[#1C1917] text-white dark:bg-[#F2EDE4] dark:text-[#1C1917]'
              : 'text-[#57534E] hover:text-[#1C1917] dark:text-[#A8A29E]'
          }`}
        >
          <FileEdit className="h-4 w-4" />
          <span>Daftar Tulisan</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('notifications')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-sm ${
            tab === 'notifications'
              ? 'bg-[#1C1917] text-white dark:bg-[#F2EDE4] dark:text-[#1C1917]'
              : 'text-[#57534E] hover:text-[#1C1917] dark:text-[#A8A29E]'
          }`}
        >
          <Bell className="h-4 w-4" />
          <span>Notifikasi ({unreadCount})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('bookmarks')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-sm ${
            tab === 'bookmarks'
              ? 'bg-[#1C1917] text-white dark:bg-[#F2EDE4] dark:text-[#1C1917]'
              : 'text-[#57534E] hover:text-[#1C1917] dark:text-[#A8A29E]'
          }`}
        >
          <Bookmark className="h-4 w-4" />
          <span>Tersimpan ({bookmarks.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('profile')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-sm ${
            tab === 'profile'
              ? 'bg-[#1C1917] text-white dark:bg-[#F2EDE4] dark:text-[#1C1917]'
              : 'text-[#57534E] hover:text-[#1C1917] dark:text-[#A8A29E]'
          }`}
        >
          <User className="h-4 w-4" />
          <span>Profil Penulis</span>
        </button>
      </div>

      {error && (
        <div className="mt-6 border border-[#7A1E24]/30 bg-[#7A1E24]/5 p-4 text-sm text-[#7A1E24]">
          {error}
        </div>
      )}

      {/* TAB 1: ARTICLES TABLE */}
      {tab === 'articles' && (
        <div className="mt-8">
          {loading ? (
            <div className="h-40 animate-pulse bg-[#EBE6DF] dark:bg-[#24201C]" />
          ) : articles.length === 0 ? (
            <div className="border border-[#E4DDD0] bg-[#F3EFE7]/40 p-12 text-center space-y-3 dark:border-[#2E2924] dark:bg-[#1D1A17]">
              <h2 className="font-serif text-2xl text-[#1C1917] dark:text-[#F2EDE4]">
                Belum Ada Naskah
              </h2>
              <p className="text-sm text-[#57534E] dark:text-[#A8A29E]">
                Mulai tulis draf pertama Anda atau kirim naskah untuk ditinjau redaksi.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/kirim-tulisan')}
                className="bg-[#7A1E24] px-5 py-2.5 text-sm font-medium text-white rounded-sm"
              >
                Tulis Naskah Pertama
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto border border-[#E4DDD0] bg-white dark:border-[#2E2924] dark:bg-[#1D1A17]">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E4DDD0] bg-[#F3EFE7] text-xs font-semibold text-[#57534E] dark:border-[#2E2924] dark:bg-[#24201C] dark:text-[#A8A29E]">
                  <tr>
                    <th className="px-4 py-3">Judul</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3">Tanggal Kirim</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Pembaruan Terakhir</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4DDD0] dark:divide-[#2E2924]">
                  {articles.map((art) => (
                    <tr key={art.id} className="hover:bg-[#FBF9F5] dark:hover:bg-[#24201C]/50">
                      <td className="px-4 py-3.5 font-medium text-[#1C1917] dark:text-[#F2EDE4]">
                        <div>{art.title}</div>
                        {art.pendingUpdateJson && (
                          <div className="text-xs text-[#7A1E24] dark:text-[#C45158]">
                            Ada pembaruan menunggu tinjauan admin
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-[#57534E] dark:text-[#A8A29E]">
                        {art.categoryName}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                        {formatIndonesianDate(art.submittedAt)}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
                        {STATUS_LABELS_ID[art.status] || art.status}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                        {formatIndonesianDate(art.updatedAt)}
                      </td>
                      <td className="px-4 py-3.5 text-right space-x-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate(
                              art.status === 'PUBLISHED'
                                ? `/tulisan/${art.slug}`
                                : `/pratinjau/${art.slug}`,
                            )
                          }
                          className="text-xs font-medium text-[#1C1917] hover:text-[#7A1E24] dark:text-[#F2EDE4]"
                        >
                          {art.status === 'PUBLISHED' ? 'Lihat Terbit' : 'Pratinjau'}
                        </button>

                        {(art.status === 'DRAFT' ||
                          art.status === 'REVISION_REQUESTED' ||
                          art.status === 'PUBLISHED') && (
                          <button
                            type="button"
                            onClick={() => onNavigate(`/edit-tulisan/${art.id}`)}
                            className="text-xs font-medium text-[#7A1E24] hover:underline dark:text-[#C45158]"
                          >
                            {art.status === 'REVISION_REQUESTED'
                              ? 'Revisi Tulisan'
                              : art.status === 'PUBLISHED'
                                ? 'Ajukan Edit'
                                : 'Edit Draf'}
                          </button>
                        )}

                        {(art.status === 'REVISION_REQUESTED' || art.status === 'REJECTED') && (
                          <button
                            type="button"
                            onClick={() => setSelectedFeedbackArticle(art)}
                            className="text-xs font-medium text-[#7A1E24] underline"
                          >
                            {art.status === 'REJECTED' ? 'Alasan Penolakan' : 'Catatan Revisi'}
                          </button>
                        )}

                        {art.status === 'DRAFT' && (
                          <button
                            type="button"
                            onClick={() => handleDeleteDraft(art)}
                            aria-label={`Hapus draf ${art.title}`}
                            className="inline-flex items-center gap-1 text-xs text-[#78716C] hover:text-[#7A1E24]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Hapus</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Feedback Modal */}
          {selectedFeedbackArticle && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <div className="max-w-lg w-full border border-[#D6CEBE] bg-[#FBF9F5] p-6 space-y-4 dark:border-[#3A332C] dark:bg-[#1D1A17]">
                <h3 className="font-serif text-2xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
                  {selectedFeedbackArticle.status === 'REJECTED'
                    ? 'Alasan Penolakan Redaksi'
                    : 'Catatan Revisi Redaksi'}
                </h3>
                <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                  Naskah: {selectedFeedbackArticle.title}
                </p>
                <div className="space-y-3 border-y border-[#E4DDD0] py-4 dark:border-[#2E2924]">
                  {selectedFeedbackArticle.reviews && selectedFeedbackArticle.reviews.length > 0 ? (
                    selectedFeedbackArticle.reviews.map((rev) => (
                      <div key={rev.id} className="text-sm space-y-1">
                        <div className="text-xs text-[#78716C]">
                          {formatIndonesianDate(rev.createdAt)} · {rev.action}
                        </div>
                        <p className="text-[#1C1917] dark:text-[#F2EDE4]">{rev.feedback}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-[#57534E]">Belum ada catatan tambahan.</p>
                  )}
                </div>
                <div className="flex justify-end gap-3">
                  {selectedFeedbackArticle.status === 'REVISION_REQUESTED' && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = selectedFeedbackArticle.id;
                        setSelectedFeedbackArticle(null);
                        onNavigate(`/edit-tulisan/${targetId}`);
                      }}
                      className="bg-[#7A1E24] px-4 py-2 text-xs font-medium text-white rounded-sm"
                    >
                      Perbaiki Naskah Sekarang
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedFeedbackArticle(null)}
                    className="border border-[#D6CEBE] px-4 py-2 text-xs font-medium rounded-sm"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: NOTIFICATIONS */}
      {tab === 'notifications' && (
        <div className="mt-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl font-semibold">Notifikasi Redaksi</h2>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-xs font-medium text-[#7A1E24] hover:underline"
              >
                Tandai semua sudah dibaca
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="text-sm text-[#57534E]">Belum ada notifikasi.</p>
          ) : (
            <div className="divide-y divide-[#E4DDD0] border border-[#E4DDD0] bg-white dark:divide-[#2E2924] dark:border-[#2E2924] dark:bg-[#1D1A17]">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-4 flex items-start justify-between gap-4 ${
                    !n.isRead ? 'bg-[#7A1E24]/[0.03]' : ''
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-[#78716C]">
                      <span>{formatIndonesianDate(n.createdAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span className={!n.isRead ? 'font-semibold text-[#7A1E24]' : ''}>
                        {n.isRead ? 'Sudah dibaca' : 'Belum dibaca'}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
                      {n.title}
                    </h3>
                    <p className="text-sm text-[#57534E] dark:text-[#A8A29E]">{n.message}</p>
                  </div>
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(n.id)}
                      className="text-xs font-medium text-[#7A1E24] hover:underline whitespace-nowrap shrink-0"
                    >
                      Tandai dibaca
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: BOOKMARKS */}
      {tab === 'bookmarks' && (
        <div className="mt-8 space-y-4">
          <h2 className="font-serif text-2xl font-semibold">Tulisan Tersimpan</h2>
          {bookmarks.length === 0 ? (
            <p className="text-sm text-[#57534E]">
              Anda belum menyimpan tulisan apa pun. Klik tombol “Simpan” pada halaman tulisan yang ingin Anda simpan.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {bookmarks.map((bm) => (
                <div
                  key={bm.bookmarkId}
                  className="border border-[#E4DDD0] bg-white p-5 space-y-2 dark:border-[#2E2924] dark:bg-[#1D1A17]"
                >
                  <div className="text-xs text-[#7A1E24] font-medium">
                    {bm.categoryName} · {bm.readingTimeMinutes} menit baca
                  </div>
                  <h3 className="font-serif text-xl font-semibold">
                    <a
                      href={`/tulisan/${bm.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(`/tulisan/${bm.slug}`);
                      }}
                      className="hover:text-[#7A1E24]"
                    >
                      {bm.title}
                    </a>
                  </h3>
                  <p className="text-xs text-[#57534E]">{bm.excerpt}</p>
                  <div className="pt-2 text-xs text-[#78716C]">Oleh {bm.authorDisplayName}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PROFILE */}
      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="mt-8 max-w-xl space-y-5">
          <h2 className="font-serif text-2xl font-semibold">Pengaturan Profil Penulis</h2>
          {profileMessage && (
            <div className="border border-[#D6CEBE] bg-[#F3EFE7] p-3 text-sm text-[#1C1917] dark:border-[#3A332C] dark:bg-[#1D1A17] dark:text-[#F2EDE4]">
              {profileMessage}
            </div>
          )}
          <div>
            <label htmlFor="prof-name" className="block text-sm font-medium mb-1.5">
              Nama Tampilan
            </label>
            <input
              id="prof-name"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full border border-[#D6CEBE] bg-white px-3.5 py-2.5 text-sm rounded-sm dark:border-[#3A332C] dark:bg-[#1D1A17]"
            />
          </div>
          <div>
            <label htmlFor="prof-pen" className="block text-sm font-medium mb-1.5">
              Nama Pena
            </label>
            <input
              id="prof-pen"
              value={penName}
              onChange={(e) => setPenName(e.target.value)}
              className="w-full border border-[#D6CEBE] bg-white px-3.5 py-2.5 text-sm rounded-sm dark:border-[#3A332C] dark:bg-[#1D1A17]"
            />
          </div>
          <div>
            <label htmlFor="prof-bio" className="block text-sm font-medium mb-1.5">
              Biografi Singkat
            </label>
            <textarea
              id="prof-bio"
              rows={4}
              maxLength={600}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Ceritakan minat kepenulisan atau latar belakang singkat Anda..."
              className="w-full border border-[#D6CEBE] bg-white px-3.5 py-2.5 text-sm rounded-sm dark:border-[#3A332C] dark:bg-[#1D1A17]"
            />
          </div>
          <button
            type="submit"
            disabled={profileSaving}
            className="bg-[#7A1E24] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#61161B] disabled:opacity-50 rounded-sm"
          >
            {profileSaving ? 'Menyimpan...' : 'Simpan Profil'}
          </button>
        </form>
      )}
    </div>
  );
}
