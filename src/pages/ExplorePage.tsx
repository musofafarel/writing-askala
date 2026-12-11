import { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { ArticleCard } from '../components/ArticleCard.tsx';
import { apiFetch } from '../lib/api.ts';
import type { ArticleSummary, Category } from '../types/askala.ts';

interface ExplorePageProps {
  onNavigate: (path: string) => void;
  initialCategorySlug?: string;
}

export function ExplorePage({ onNavigate, initialCategorySlug = 'semua' }: ExplorePageProps) {
  const [articles, setArticles] = useState<ArticleSummary[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [categorySlug, setCategorySlug] = useState(initialCategorySlug);
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCategorySlug(initialCategorySlug);
  }, [initialCategorySlug]);

  useEffect(() => {
    apiFetch<{ categories: Category[] }>('/api/categories')
      .then((res) => setCategories(res.categories))
      .catch(() => {});
  }, []);

  const loadArticles = useCallback(
    async (pageNum: number, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      try {
        const params = new URLSearchParams();
        if (submittedSearch) params.set('search', submittedSearch);
        if (categorySlug && categorySlug !== 'semua') params.set('category', categorySlug);
        params.set('sort', sort);
        params.set('page', String(pageNum));
        params.set('limit', '9');

        const res = await apiFetch<{
          articles: ArticleSummary[];
          total: number;
          hasMore: boolean;
        }>(`/api/articles?${params.toString()}`);

        setArticles((prev) => (append ? [...prev, ...res.articles] : res.articles));
        setTotal(res.total);
        setHasMore(res.hasMore);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal memuat katalog tulisan.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [submittedSearch, categorySlug, sort],
  );

  useEffect(() => {
    setPage(1);
    loadArticles(1, false);
  }, [loadArticles]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedSearch(search.trim());
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-b border-[#E4DDD0] pb-8 dark:border-[#2E2924]">
        <p className="text-xs font-semibold tracking-widest uppercase text-[#7A1E24] dark:text-[#C45158]">
          Katalog Publikasi
        </p>
        <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
          Jelajahi Tulisan
        </h1>
        <p className="mt-3 max-w-2xl text-base text-[#57534E] dark:text-[#A8A29E]">
          Kumpulan karya tulis yang telah melalui pemeriksaan redaksi dan diterbitkan untuk pembaca umum.
        </p>

        {/* Search & Sort Bar */}
        <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <form onSubmit={handleSearchSubmit} className="flex flex-1 max-w-xl gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
              <label htmlFor="explore-search" className="sr-only">
                Cari judul, isi, atau nama penulis
              </label>
              <input
                id="explore-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari judul, isi tulisan, atau nama penulis..."
                className="w-full border border-[#D6CEBE] bg-white py-2.5 pl-10 pr-4 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#7A1E24] focus:outline-none rounded-sm dark:border-[#3A332C] dark:bg-[#1D1A17] dark:text-[#F2EDE4]"
              />
            </div>
            <button
              type="submit"
              className="bg-[#1C1917] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#7A1E24] transition-colors rounded-sm whitespace-nowrap shrink-0 dark:bg-[#F2EDE4] dark:text-[#1C1917] dark:hover:bg-[#C45158] dark:hover:text-white"
            >
              Cari
            </button>
          </form>

          <div className="flex items-center gap-3">
            <label htmlFor="sort-select" className="text-xs font-medium text-[#57534E] dark:text-[#A8A29E]">
              Urutkan:
            </label>
            <select
              id="sort-select"
              value={sort}
              onChange={(e) => setSort(e.target.value as 'newest' | 'oldest')}
              className="border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#7A1E24] focus:outline-none rounded-sm dark:border-[#3A332C] dark:bg-[#1D1A17] dark:text-[#F2EDE4]"
            >
              <option value="newest">Terbaru diterbitkan</option>
              <option value="oldest">Terlama diterbitkan</option>
            </select>
          </div>
        </div>

        {/* Interactive Category Filter Buttons */}
        <div className="mt-6 flex flex-wrap items-center gap-2" role="group" aria-label="Filter kategori">
          <button
            type="button"
            onClick={() => setCategorySlug('semua')}
            className={`px-3.5 py-1.5 text-xs font-medium transition-colors rounded-sm whitespace-nowrap shrink-0 ${
              categorySlug === 'semua'
                ? 'bg-[#7A1E24] text-white dark:bg-[#9E2A31]'
                : 'bg-[#F3EFE7] text-[#57534E] hover:text-[#1C1917] dark:bg-[#1D1A17] dark:text-[#A8A29E] dark:hover:text-[#F2EDE4]'
            }`}
          >
            Semua Kategori
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategorySlug(cat.slug)}
              className={`px-3.5 py-1.5 text-xs font-medium transition-colors rounded-sm whitespace-nowrap shrink-0 ${
                categorySlug === cat.slug
                  ? 'bg-[#7A1E24] text-white dark:bg-[#9E2A31]'
                  : 'bg-[#F3EFE7] text-[#57534E] hover:text-[#1C1917] dark:bg-[#1D1A17] dark:text-[#A8A29E] dark:hover:text-[#F2EDE4]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between text-xs text-[#57534E] dark:text-[#A8A29E]">
        <span className="tabular-nums">Menampilkan {articles.length} dari {total} tulisan diterbitkan</span>
        {submittedSearch && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setSubmittedSearch('');
            }}
            className="text-[#7A1E24] hover:underline dark:text-[#C45158]"
          >
            Hapus pencarian “{submittedSearch}”
          </button>
        )}
      </div>

      {error && (
        <div className="mt-6 border border-[#7A1E24]/30 bg-[#7A1E24]/5 p-4 text-sm text-[#7A1E24] dark:text-[#E58D93]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="space-y-3">
              <div className="aspect-[4/3] animate-pulse bg-[#EBE6DF] dark:bg-[#24201C]" />
              <div className="h-5 w-3/4 animate-pulse bg-[#EBE6DF] dark:bg-[#24201C]" />
              <div className="h-14 w-full animate-pulse bg-[#EBE6DF] dark:bg-[#24201C]" />
            </div>
          ))}
        </div>
      ) : articles.length === 0 ? (
        <div className="mt-10 border border-[#E4DDD0] bg-[#F3EFE7]/50 p-12 text-center dark:border-[#2E2924] dark:bg-[#1D1A17]">
          <h2 className="font-serif text-2xl text-[#1C1917] dark:text-[#F2EDE4]">
            Tidak ada tulisan yang sesuai
          </h2>
          <p className="mt-2 text-sm text-[#57534E] dark:text-[#A8A29E]">
            Coba ubah kata kunci pencarian atau pilih kategori tulisan lainnya.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-8 grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-3">
            {articles.map((art) => (
              <ArticleCard key={art.id} article={art} onNavigate={onNavigate} />
            ))}
          </div>

          {hasMore && (
            <div className="mt-12 text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => {
                  const next = page + 1;
                  setPage(next);
                  loadArticles(next, true);
                }}
                className="border border-[#D6CEBE] px-8 py-3 text-sm font-medium text-[#1C1917] hover:border-[#7A1E24] hover:text-[#7A1E24] disabled:opacity-50 transition-colors rounded-sm dark:border-[#3A332C] dark:text-[#F2EDE4]"
              >
                {loadingMore ? 'Memuat tulisan...' : 'Muat Lebih Banyak'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
