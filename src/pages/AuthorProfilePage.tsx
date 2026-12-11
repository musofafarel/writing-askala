import { useEffect, useState } from 'react';
import { ArrowLeft, User } from 'lucide-react';
import { ArticleCard } from '../components/ArticleCard.tsx';
import { apiFetch } from '../lib/api.ts';
import type { ArticleSummary } from '../types/askala.ts';
import { formatIndonesianDate } from '../utils/editorial.ts';

interface AuthorProfilePageProps {
  authorId: number;
  onNavigate: (path: string) => void;
}

interface PublicAuthor {
  id: number;
  displayName: string;
  penName: string | null;
  bio: string;
  avatarUrl: string | null;
  createdAt: string;
}

export function AuthorProfilePage({ authorId, onNavigate }: AuthorProfilePageProps) {
  const [author, setAuthor] = useState<PublicAuthor | null>(null);
  const [articles, setArticles] = useState<ArticleSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    apiFetch<{ author: PublicAuthor; articles: ArticleSummary[] }>(`/api/authors/${authorId}`)
      .then((res) => {
        setAuthor(res.author);
        setArticles(res.articles);
        setError(null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Profil penulis tidak ditemukan.');
      })
      .finally(() => setLoading(false));
  }, [authorId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 space-y-6">
        <div className="h-24 w-24 animate-pulse rounded-full bg-[#EBE6DF] dark:bg-[#24201C]" />
        <div className="h-10 w-64 animate-pulse bg-[#EBE6DF] dark:bg-[#24201C]" />
      </div>
    );
  }

  if (error || !author) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center space-y-4">
        <h1 className="font-serif text-3xl text-[#1C1917] dark:text-[#F2EDE4]">
          Profil Penulis Tidak Ditemukan
        </h1>
        <p className="text-sm text-[#57534E] dark:text-[#A8A29E]">{error}</p>
        <button
          type="button"
          onClick={() => onNavigate('/jelajahi')}
          className="bg-[#7A1E24] px-5 py-2.5 text-sm font-medium text-white rounded-sm"
        >
          Kembali ke Katalog
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={() => onNavigate('/jelajahi')}
        className="mb-8 inline-flex items-center gap-2 text-xs font-medium text-[#57534E] hover:text-[#1C1917] dark:text-[#A8A29E] dark:hover:text-[#F2EDE4]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Kembali ke Katalog</span>
      </button>

      <header className="flex flex-col gap-6 border-b border-[#E4DDD0] pb-10 sm:flex-row sm:items-start dark:border-[#2E2924]">
        <div className="h-20 w-20 shrink-0 overflow-hidden bg-[#F3EFE7] border border-[#D6CEBE] flex items-center justify-center dark:bg-[#1D1A17] dark:border-[#3A332C]">
          {author.avatarUrl ? (
            <img
              src={author.avatarUrl}
              alt={author.penName || author.displayName}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <User className="h-8 w-8 text-[#78716C]" />
          )}
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C] dark:text-[#A8A29E]">
            <span>Penulis ASKALA</span>
            <span aria-hidden="true">·</span>
            <span>Bergabung {formatIndonesianDate(author.createdAt)}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{articles.length} karya terbit</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
            {author.penName || author.displayName}
          </h1>
          {author.penName && author.penName !== author.displayName && (
            <p className="text-xs text-[#78716C] dark:text-[#A8A29E]">
              Nama terdaftar: {author.displayName}
            </p>
          )}
          <p className="max-w-2xl text-base leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
            {author.bio || 'Penulis ini belum menambahkan biografi singkat.'}
          </p>
        </div>
      </header>

      <section className="pt-10">
        <h2 className="mb-8 font-serif text-2xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
          Karya yang Telah Diterbitkan
        </h2>
        {articles.length === 0 ? (
          <p className="text-sm text-[#57534E] dark:text-[#A8A29E]">
            Belum ada tulisan yang diterbitkan oleh penulis ini.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-3">
            {articles.map((art) => (
              <ArticleCard key={art.id} article={art} onNavigate={onNavigate} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
