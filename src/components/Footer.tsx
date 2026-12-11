import { Moon, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

interface FooterProps {
  onNavigate: (path: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const { settings, darkMode, toggleDarkMode } = useAuth();

  return (
    <footer className="mt-20 border-t border-[#E4DDD0] bg-[#F3EFE7] text-[#57534E] dark:border-[#2E2924] dark:bg-[#1D1A17] dark:text-[#A8A29E]">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5 space-y-4">
            <div className="font-serif text-2xl font-bold text-[#1C1917] dark:text-[#F2EDE4]">
              {settings.site_name || 'ASKALA'}
            </div>
            <p className="text-sm font-medium text-[#7A1E24] dark:text-[#C45158]">
              {settings.tagline || 'Setiap Kata Punya Ruang.'}
            </p>
            <p className="text-sm leading-relaxed max-w-md">
              Platform literasi digital independen untuk membaca, menulis, dan merawat gagasan—dari opini, esai, cerpen, puisi, hingga kritik sosial dan kajian budaya.
            </p>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="font-sans text-xs font-semibold tracking-wider text-[#1C1917] dark:text-[#F2EDE4]">
              Jelajahi Ruang
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <a
                  href="/jelajahi"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/jelajahi');
                  }}
                  className="hover:text-[#1C1917] dark:hover:text-[#F2EDE4]"
                >
                  Jelajahi Tulisan
                </a>
              </li>
              <li>
                <a
                  href="/kategori"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/kategori');
                  }}
                  className="hover:text-[#1C1917] dark:hover:text-[#F2EDE4]"
                >
                  Kategori Tulisan
                </a>
              </li>
              <li>
                <a
                  href="/tentang"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/tentang');
                  }}
                  className="hover:text-[#1C1917] dark:hover:text-[#F2EDE4]"
                >
                  Tentang ASKALA
                </a>
              </li>
              <li>
                <a
                  href="/kirim-tulisan"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/kirim-tulisan');
                  }}
                  className="hover:text-[#1C1917] dark:hover:text-[#F2EDE4]"
                >
                  Kirim Tulisan
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h3 className="font-sans text-xs font-semibold tracking-wider text-[#1C1917] dark:text-[#F2EDE4]">
              Pedoman & Kebijakan
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <a
                  href="/panduan-penulis"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/panduan-penulis');
                  }}
                  className="hover:text-[#1C1917] dark:hover:text-[#F2EDE4]"
                >
                  Panduan Penulis & Moderasi
                </a>
              </li>
              <li>
                <a
                  href="/kebijakan-privasi"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/kebijakan-privasi');
                  }}
                  className="hover:text-[#1C1917] dark:hover:text-[#F2EDE4]"
                >
                  Kebijakan Privasi
                </a>
              </li>
              <li>
                <a
                  href="/syarat-penggunaan"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/syarat-penggunaan');
                  }}
                  className="hover:text-[#1C1917] dark:hover:text-[#F2EDE4]"
                >
                  Syarat Penggunaan
                </a>
              </li>
              <li>
                <a
                  href="/kontak"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/kontak');
                  }}
                  className="hover:text-[#1C1917] dark:hover:text-[#F2EDE4]"
                >
                  Kontak Redaksi
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-[#E4DDD0] pt-6 sm:flex-row sm:items-center sm:justify-between dark:border-[#2E2924]">
          <p className="text-xs">
            © {new Date().getFullYear()} ASKALA — {settings.alt_tagline || 'Merawat Kata, Menghidupkan Gagasan.'} Hak cipta setiap karya tetap berada pada penulisnya.
          </p>
          <button
            type="button"
            onClick={toggleDarkMode}
            className="inline-flex items-center gap-2 self-start text-xs font-medium text-[#1C1917] hover:text-[#7A1E24] transition-colors dark:text-[#F2EDE4] dark:hover:text-[#C45158]"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span>{darkMode ? 'Mode Terang' : 'Mode Gelap'}</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
