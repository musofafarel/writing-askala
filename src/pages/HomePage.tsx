import { useEffect, useState } from 'react';
import { ArrowRight, Feather } from 'lucide-react';
import { ArticleCard } from '../components/ArticleCard.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type { ArticleSummary, Category } from '../types/askala.ts';

interface HomePageProps {
  onNavigate: (path: string) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const { settings } = useAuth();
  const [featured, setFeatured] = useState<ArticleSummary[]>([]);
  const [latest, setLatest] = useState<ArticleSummary[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [heroImgError, setHeroImgError] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      apiFetch<{ articles: ArticleSummary[] }>('/api/articles?featured=true&limit=3'),
      apiFetch<{ articles: ArticleSummary[] }>('/api/articles?limit=6&sort=newest'),
      apiFetch<{ categories: Category[] }>('/api/categories'),
    ])
      .then(([featRes, latRes, catRes]) => {
        if (!active) return;
        setFeatured(featRes.articles);
        setLatest(latRes.articles);
        setCategories(catRes.categories);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Gagal memuat konten beranda.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const leadStory = featured[0] ?? latest[0];
  const secondaryFeatured = featured.slice(1, 3);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
      {/* Hero Section */}
      <section className="grid grid-cols-1 gap-10 border-b border-[#E4DDD0] py-12 lg:grid-cols-12 lg:items-stretch lg:py-16 dark:border-[#2E2924]">
        <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
          <div className="space-y-6">
            <p className="text-xs font-semibold tracking-widest uppercase text-[#7A1E24] dark:text-[#C45158]">
              {settings.tagline || 'Setiap Kata Punya Ruang.'}
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.25rem] font-semibold leading-[1.12] tracking-tight text-[#1C1917] text-balance dark:text-[#F2EDE4]">
              Tidak Semua yang Dipikirkan Harus Diam.
            </h1>
            <p className="max-w-xl text-base sm:text-lg leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
              ASKALA adalah ruang untuk menuliskan kegelisahan, merawat pemikiran, merayakan imajinasi, dan membagikan gagasan kepada dunia.
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('/kirim-tulisan')}
                className="inline-flex items-center gap-2 bg-[#7A1E24] px-6 py-3 text-sm font-medium text-white hover:bg-[#61161B] transition-colors rounded-sm whitespace-nowrap shrink-0 dark:bg-[#9E2A31] dark:hover:bg-[#7A1E24]"
              >
                <Feather className="h-4 w-4" />
                <span>Mulai Menulis</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/jelajahi')}
                className="inline-flex items-center gap-2 border border-[#D6CEBE] bg-transparent px-6 py-3 text-sm font-medium text-[#1C1917] hover:border-[#1C1917] transition-colors rounded-sm whitespace-nowrap shrink-0 dark:border-[#3A332C] dark:text-[#F2EDE4] dark:hover:border-[#F2EDE4]"
              >
                <span>Jelajahi Tulisan</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[#78716C] dark:text-[#A8A29E]">
              {settings.editorial_notice ||
                'Setiap naskah yang masuk akan ditinjau redaksi secara saksama sebelum diterbitkan.'}
            </p>
          </div>
        </div>

        <div className="lg:col-span-6 flex flex-col">
          <div className="flex-1 overflow-hidden bg-[#F3EFE7] dark:bg-[#1D1A17]">
            {!heroImgError ? (
              <img
                src="/src/assets/images/askala_hero_desk_1797000554790.jpg"
                alt="Meja kerja penulis dengan buku catatan terbuka, pena tinta, dan jurnal sastra di bawah cahaya pagi"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgError(true)}
                className="aspect-[4/3] w-full object-cover lg:h-full"
              />
            ) : (
              <div className="flex aspect-[4/3] h-full w-full items-center justify-center bg-[#F3EFE7] p-10 text-center dark:bg-[#1D1A17]">
                <p className="font-serif italic text-2xl text-[#57534E] dark:text-[#A8A29E]">
                  “Merawat Kata, Menghidupkan Gagasan.”
                </p>
              </div>
            )}
          </div>
          <p className="mt-2.5 font-serif text-xs italic text-[#78716C] dark:text-[#A8A29E]">
            Ruang publikasi literasi digital independen · Terbuka bagi penulis pemula maupun berpengalaman.
          </p>
        </div>
      </section>

      {error && (
        <div className="my-8 border border-[#7A1E24]/30 bg-[#7A1E24]/5 p-4 text-sm text-[#7A1E24] dark:text-[#E58D93]">
          {error}
        </div>
      )}

      {/* Tulisan Pilihan Editor */}
      <section className="py-14 border-b border-[#E4DDD0] dark:border-[#2E2924]">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-widest uppercase text-[#7A1E24] dark:text-[#C45158]">
              Kurasi Redaksi
            </p>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
              Tulisan Pilihan Editor
            </h2>
          </div>
          <a
            href="/jelajahi"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/jelajahi');
            }}
            className="text-sm font-medium text-[#7A1E24] hover:underline underline-offset-4 whitespace-nowrap shrink-0 dark:text-[#C45158]"
          >
            Lihat semua
          </a>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <div className="aspect-[4/3] animate-pulse bg-[#EBE6DF] dark:bg-[#24201C]" />
            <div className="space-y-4 py-4">
              <div className="h-4 w-32 animate-pulse bg-[#EBE6DF] dark:bg-[#24201C]" />
              <div className="h-10 w-5/6 animate-pulse bg-[#EBE6DF] dark:bg-[#24201C]" />
              <div className="h-24 w-full animate-pulse bg-[#EBE6DF] dark:bg-[#24201C]" />
            </div>
          </div>
        ) : leadStory ? (
          <div className="space-y-10">
            <ArticleCard article={leadStory} onNavigate={onNavigate} variant="lead" />
            {secondaryFeatured.length > 0 && (
              <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
                {secondaryFeatured.map((art) => (
                  <ArticleCard key={art.id} article={art} onNavigate={onNavigate} />
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="border border-[#E4DDD0] bg-[#F3EFE7]/50 p-10 text-center dark:border-[#2E2924] dark:bg-[#1D1A17]">
            <p className="font-serif text-xl text-[#1C1917] dark:text-[#F2EDE4]">
              Belum ada tulisan diterbitkan.
            </p>
            <p className="mt-2 text-sm text-[#57534E] dark:text-[#A8A29E]">
              Jadilah penulis pertama yang mengirimkan karya untuk ditinjau redaksi.
            </p>
          </div>
        )}
      </section>

      {/* Kategori Tulisan */}
      <section className="py-14 border-b border-[#E4DDD0] dark:border-[#2E2924]">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-widest uppercase text-[#7A1E24] dark:text-[#C45158]">
              Rubrik & Ragam Karya
            </p>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
              Kategori Tulisan
            </h2>
          </div>
          <a
            href="/kategori"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/kategori');
            }}
            className="text-sm font-medium text-[#7A1E24] hover:underline underline-offset-4 whitespace-nowrap shrink-0 dark:text-[#C45158]"
          >
            Semua kategori
          </a>
        </div>

        <div className="grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onNavigate(`/kategori/${cat.slug}`)}
              className="group border-b border-[#E4DDD0] pb-4 text-left transition-colors hover:border-[#7A1E24] dark:border-[#2E2924] dark:hover:border-[#C45158]"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-serif text-lg font-medium text-[#1C1917] group-hover:text-[#7A1E24] transition-colors dark:text-[#F2EDE4] dark:group-hover:text-[#C45158]">
                  {cat.name}
                </span>
                <span className="font-mono text-xs text-[#78716C] tabular-nums dark:text-[#A8A29E]">
                  {cat.publishedCount ?? 0}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#57534E] line-clamp-2 dark:text-[#A8A29E]">
                {cat.description}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Tulisan Terbaru */}
      <section className="py-14 border-b border-[#E4DDD0] dark:border-[#2E2924]">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-widest uppercase text-[#7A1E24] dark:text-[#C45158]">
              Terbitan Mutakhir
            </p>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
              Tulisan Terbaru
            </h2>
          </div>
          <a
            href="/jelajahi"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/jelajahi');
            }}
            className="text-sm font-medium text-[#7A1E24] hover:underline underline-offset-4 whitespace-nowrap shrink-0 dark:text-[#C45158]"
          >
            Buka katalog lengkap
          </a>
        </div>

        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-3">
          {latest.map((art) => (
            <ArticleCard key={art.id} article={art} onNavigate={onNavigate} />
          ))}
        </div>
      </section>

      {/* Ajakan Berkontribusi */}
      <section className="py-16">
        <div className="border border-[#D6CEBE] bg-[#F3EFE7] p-8 sm:p-12 lg:p-14 dark:border-[#3A332C] dark:bg-[#1D1A17]">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-8 space-y-4">
              <p className="text-xs font-semibold tracking-widest uppercase text-[#7A1E24] dark:text-[#C45158]">
                Panggilan Naskah Terbuka
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1C1917] text-balance dark:text-[#F2EDE4]">
                Punya gagasan, cerita, atau kritik sosial yang perlu dibaca publik?
              </h2>
              <p className="text-base leading-relaxed text-[#57534E] max-w-2xl dark:text-[#A8A29E]">
                Di ASKALA, setiap naskah dibaca terlebih dahulu oleh admin redaksi untuk menjaga mutu penyajian, etika publikasi, dan orisinalitas—tanpa menghilangkan hak cipta Anda sebagai penulis.
              </p>
            </div>
            <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3 lg:items-end">
              <button
                type="button"
                onClick={() => onNavigate('/kirim-tulisan')}
                className="w-full sm:w-auto lg:w-64 bg-[#7A1E24] px-6 py-3.5 text-sm font-medium text-white hover:bg-[#61161B] transition-colors rounded-sm text-center dark:bg-[#9E2A31] dark:hover:bg-[#7A1E24]"
              >
                Kirim Tulisan Anda
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/panduan-penulis')}
                className="w-full sm:w-auto lg:w-64 border border-[#D6CEBE] px-6 py-3 text-sm font-medium text-[#1C1917] hover:border-[#1C1917] transition-colors rounded-sm text-center dark:border-[#3A332C] dark:text-[#F2EDE4]"
              >
                Baca Panduan Penulis
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
