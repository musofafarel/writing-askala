import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import type { ArticleSummary } from '../types/askala.ts';
import { formatIndonesianDate } from '../utils/editorial.ts';

interface ArticleCardProps {
  article: ArticleSummary;
  onNavigate: (path: string) => void;
  variant?: 'default' | 'lead';
}

export function ArticleCard({
  article,
  onNavigate,
  variant = 'default',
}: ArticleCardProps) {
  const [imgError, setImgError] = useState(false);

  const handleOpen = (e: React.MouseEvent) => {
    e.preventDefault();
    onNavigate(`/tulisan/${article.slug}`);
  };

  if (variant === 'lead') {
    return (
      <article className="group grid grid-cols-1 gap-8 border-b border-[#E4DDD0] pb-12 lg:grid-cols-12 lg:items-stretch dark:border-[#2E2924]">
        <div className="lg:col-span-6 overflow-hidden bg-[#F3EFE7] dark:bg-[#1D1A17]">
          <a href={`/tulisan/${article.slug}`} onClick={handleOpen} className="block h-full">
            {article.coverImageUrl && !imgError ? (
              <img
                src={article.coverImageUrl}
                alt={article.title}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02] lg:h-full"
              />
            ) : (
              <div className="flex aspect-[4/3] h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#F3EFE7] to-[#E6DEC8] p-8 text-center dark:from-[#24201C] dark:to-[#1A1714]">
                <BookOpen className="h-8 w-8 text-[#7A1E24] mb-3 dark:text-[#C45158]" />
                <span className="font-serif text-lg text-[#1C1917] dark:text-[#F2EDE4]">
                  {article.categoryName}
                </span>
              </div>
            )}
          </a>
        </div>

        <div className="lg:col-span-6 flex flex-col justify-between py-1">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] dark:text-[#A8A29E]">
              <span className="font-semibold text-[#7A1E24] dark:text-[#C45158]">
                {article.categoryName}
              </span>
              <span aria-hidden="true">·</span>
              <span>{formatIndonesianDate(article.publishedAt)}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{article.readingTimeMinutes} menit baca</span>
              {article.isDemo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Contoh Demonstrasi</span>
                </>
              )}
            </div>

            <h3 className="font-serif text-3xl sm:text-4xl font-semibold leading-tight text-[#1C1917] text-balance group-hover:text-[#7A1E24] transition-colors dark:text-[#F2EDE4] dark:group-hover:text-[#C45158]">
              <a href={`/tulisan/${article.slug}`} onClick={handleOpen}>
                {article.title}
              </a>
            </h3>

            {article.subtitle && (
              <p className="font-serif italic text-lg text-[#57534E] dark:text-[#A8A29E]">
                {article.subtitle}
              </p>
            )}

            <p className="text-base leading-relaxed text-[#44403C] dark:text-[#D6D3CD]">
              {article.excerpt}
            </p>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-[#E4DDD0] pt-4 text-sm dark:border-[#2E2924]">
            <a
              href={`/penulis/${article.authorId}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(`/penulis/${article.authorId}`);
              }}
              className="font-medium text-[#1C1917] hover:text-[#7A1E24] dark:text-[#F2EDE4] dark:hover:text-[#C45158]"
            >
              Oleh {article.authorDisplayName}
            </a>
            <a
              href={`/tulisan/${article.slug}`}
              onClick={handleOpen}
              className="font-medium text-[#7A1E24] hover:underline underline-offset-4 dark:text-[#C45158]"
            >
              Baca selengkapnya
            </a>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex flex-col justify-between border-b border-[#E4DDD0] pb-8 dark:border-[#2E2924]">
      <div className="space-y-4">
        <a
          href={`/tulisan/${article.slug}`}
          onClick={handleOpen}
          className="block overflow-hidden bg-[#F3EFE7] dark:bg-[#1D1A17]"
        >
          {article.coverImageUrl && !imgError ? (
            <img
              src={article.coverImageUrl}
              alt={article.title}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="flex aspect-[4/3] w-full flex-col items-center justify-center bg-gradient-to-br from-[#F3EFE7] to-[#E6DEC8] p-6 text-center dark:from-[#24201C] dark:to-[#1A1714]">
              <BookOpen className="h-6 w-6 text-[#7A1E24] mb-2 dark:text-[#C45158]" />
              <span className="font-serif text-sm text-[#57534E] dark:text-[#A8A29E]">
                {article.categoryName}
              </span>
            </div>
          )}
        </a>

        <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] dark:text-[#A8A29E]">
          <span className="font-semibold text-[#7A1E24] dark:text-[#C45158]">
            {article.categoryName}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{article.readingTimeMinutes} menit baca</span>
          {article.isDemo && (
            <>
              <span aria-hidden="true">·</span>
              <span>Contoh Demonstrasi</span>
            </>
          )}
        </div>

        <h3 className="font-serif text-xl sm:text-2xl font-semibold leading-snug text-[#1C1917] text-balance group-hover:text-[#7A1E24] transition-colors dark:text-[#F2EDE4] dark:group-hover:text-[#C45158]">
          <a href={`/tulisan/${article.slug}`} onClick={handleOpen}>
            {article.title}
          </a>
        </h3>

        <p className="text-sm leading-relaxed text-[#57534E] line-clamp-3 dark:text-[#A8A29E]">
          {article.excerpt}
        </p>
      </div>

      <div className="mt-5 flex items-center justify-between text-xs text-[#57534E] dark:text-[#A8A29E]">
        <a
          href={`/penulis/${article.authorId}`}
          onClick={(e) => {
            e.preventDefault();
            onNavigate(`/penulis/${article.authorId}`);
          }}
          className="font-medium text-[#1C1917] hover:text-[#7A1E24] dark:text-[#F2EDE4] dark:hover:text-[#C45158]"
        >
          {article.authorDisplayName}
        </a>
        <span>{formatIndonesianDate(article.publishedAt)}</span>
      </div>
    </article>
  );
}
