import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function Navbar({ currentPath, onNavigate }: NavbarProps) {
  const { profile, unreadNotifications } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { label: 'Beranda', path: '/' },
    { label: 'Jelajahi Tulisan', path: '/jelajahi' },
    { label: 'Kategori', path: '/kategori' },
    { label: 'Tentang ASKALA', path: '/tentang' },
    { label: 'Kirim Tulisan', path: '/kirim-tulisan' },
  ];

  const handleNav = (path: string) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E4DDD0] bg-[#FBF9F5]/95 backdrop-blur-sm dark:border-[#2E2924] dark:bg-[#141210]/95">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleNav('/');
          }}
          className="font-serif text-2xl font-bold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 dark:text-[#F2EDE4]"
        >
          ASKALA
        </a>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Navigasi utama"
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#57534E] dark:text-[#A8A29E]"
        >
          {navItems.map((item) => {
            const active =
              item.path === '/'
                ? currentPath === '/'
                : currentPath.startsWith(item.path);
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.path);
                }}
                className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors border-b ${
                  active
                    ? 'border-[#7A1E24] text-[#1C1917] dark:border-[#C45158] dark:text-[#F2EDE4]'
                    : 'border-transparent hover:text-[#1C1917] dark:hover:text-[#F2EDE4]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Auth / Workspace Actions */}
        <div className="hidden lg:flex items-center gap-4 shrink-0">
          {profile ? (
            <>
              <a
                href="/dashboard"
                onClick={(e) => {
                  e.preventDefault();
                  handleNav('/dashboard');
                }}
                className="text-sm font-medium text-[#57534E] hover:text-[#1C1917] whitespace-nowrap shrink-0 dark:text-[#A8A29E] dark:hover:text-[#F2EDE4]"
              >
                Dashboard{unreadNotifications > 0 ? ` (${unreadNotifications})` : ''}
              </a>
              {profile.role === 'ADMIN' ? (
                <a
                  href="/admin"
                  onClick={(e) => {
                    e.preventDefault();
                    handleNav('/admin');
                  }}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#7A1E24] hover:bg-[#61161B] transition-colors whitespace-nowrap shrink-0 rounded-sm dark:bg-[#9E2A31] dark:hover:bg-[#7A1E24]"
                >
                  Ruang Admin
                </a>
              ) : (
                <a
                  href="/kirim-tulisan"
                  onClick={(e) => {
                    e.preventDefault();
                    handleNav('/kirim-tulisan');
                  }}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#7A1E24] hover:bg-[#61161B] transition-colors whitespace-nowrap shrink-0 rounded-sm dark:bg-[#9E2A31] dark:hover:bg-[#7A1E24]"
                >
                  Tulis Naskah
                </a>
              )}
            </>
          ) : (
            <>
              <a
                href="/masuk"
                onClick={(e) => {
                  e.preventDefault();
                  handleNav('/masuk');
                }}
                className="text-sm font-medium text-[#57534E] hover:text-[#1C1917] whitespace-nowrap shrink-0 dark:text-[#A8A29E] dark:hover:text-[#F2EDE4]"
              >
                Masuk
              </a>
              <a
                href="/daftar"
                onClick={(e) => {
                  e.preventDefault();
                  handleNav('/daftar');
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-[#7A1E24] hover:bg-[#61161B] transition-colors whitespace-nowrap shrink-0 rounded-sm dark:bg-[#9E2A31] dark:hover:bg-[#7A1E24]"
              >
                Daftar
              </a>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
          aria-expanded={mobileOpen}
          className="lg:hidden inline-flex items-center justify-center p-2 min-h-[44px] min-w-[44px] text-[#1C1917] dark:text-[#F2EDE4]"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#E4DDD0] bg-[#FBF9F5] px-4 py-4 dark:border-[#2E2924] dark:bg-[#141210]">
          <nav aria-label="Menu seluler" className="flex flex-col gap-1">
            {navItems.map((item) => (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.path);
                }}
                className="py-2.5 px-2 text-base font-medium text-[#1C1917] hover:text-[#7A1E24] dark:text-[#F2EDE4] dark:hover:text-[#C45158]"
              >
                {item.label}
              </a>
            ))}
            <div className="my-2 border-t border-[#E4DDD0] dark:border-[#2E2924]" />
            {profile ? (
              <>
                <a
                  href="/dashboard"
                  onClick={(e) => {
                    e.preventDefault();
                    handleNav('/dashboard');
                  }}
                  className="py-2.5 px-2 text-base font-medium text-[#1C1917] dark:text-[#F2EDE4]"
                >
                  Dashboard Penulis{unreadNotifications > 0 ? ` (${unreadNotifications})` : ''}
                </a>
                {profile.role === 'ADMIN' && (
                  <a
                    href="/admin"
                    onClick={(e) => {
                      e.preventDefault();
                      handleNav('/admin');
                    }}
                    className="py-2.5 px-2 text-base font-medium text-[#7A1E24] dark:text-[#C45158]"
                  >
                    Ruang Admin Redaksi
                  </a>
                )}
              </>
            ) : (
              <div className="flex items-center gap-3 pt-2">
                <a
                  href="/masuk"
                  onClick={(e) => {
                    e.preventDefault();
                    handleNav('/masuk');
                  }}
                  className="flex-1 text-center py-2.5 border border-[#D6CEBE] text-sm font-medium text-[#1C1917] rounded-sm dark:border-[#3A332C] dark:text-[#F2EDE4]"
                >
                  Masuk
                </a>
                <a
                  href="/daftar"
                  onClick={(e) => {
                    e.preventDefault();
                    handleNav('/daftar');
                  }}
                  className="flex-1 text-center py-2.5 bg-[#7A1E24] text-sm font-medium text-white rounded-sm"
                >
                  Daftar
                </a>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
