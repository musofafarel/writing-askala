import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { Category } from '../types/askala.ts';
import { ExplorePage } from './ExplorePage.tsx';

interface CategoryPageProps {
  slug?: string;
  onNavigate: (path: string) => void;
}

export function CategoryPage({ slug, onNavigate }: CategoryPageProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ categories: Category[] }>('/api/categories')
      .then((res) => setCategories(res.categories))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (slug) {
    return <ExplorePage initialCategorySlug={slug} onNavigate={onNavigate} />;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-b border-[#E4DDD0] pb-8 dark:border-[#2E2924]">
        <p className="text-xs font-semibold tracking-widest uppercase text-[#7A1E24] dark:text-[#C45158]">
          Indeks Rubrik
        </p>
        <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
          Kategori Tulisan ASKALA
        </h1>
        <p className="mt-3 max-w-2xl text-base text-[#57534E] dark:text-[#A8A29E]">
          Pilih rubrik yang ingin Anda telusuri atau jadikan rumah bagi naskah berikutnya.
        </p>
      </div>

      {loading ? (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-32 animate-pulse bg-[#EBE6DF] dark:bg-[#24201C]" />
          ))}
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat, idx) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onNavigate(`/kategori/${cat.slug}`)}
              className="group flex flex-col justify-between border border-[#E4DDD0] bg-white/60 p-6 text-left hover:border-[#7A1E24] transition-colors rounded-sm dark:border-[#2E2924] dark:bg-[#1D1A17] dark:hover:border-[#C45158]"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#78716C] dark:text-[#A8A29E]">
                  <span className="font-mono tabular-nums">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <span className="tabular-nums">{cat.publishedCount ?? 0} tulisan</span>
                </div>
                <h2 className="font-serif text-2xl font-semibold text-[#1C1917] group-hover:text-[#7A1E24] transition-colors dark:text-[#F2EDE4] dark:group-hover:text-[#C45158]">
                  {cat.name}
                </h2>
                <p className="text-sm leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
                  {cat.description}
                </p>
              </div>
              <div className="mt-6 flex items-center gap-1.5 text-xs font-medium text-[#7A1E24] dark:text-[#C45158]">
                <span>Telusuri rubrik</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
