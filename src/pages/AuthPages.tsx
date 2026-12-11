import { useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';

interface AuthPageProps {
  mode: 'login' | 'register' | 'forgot' | 'reset';
  onNavigate: (path: string) => void;
}

export function AuthPages({ mode, onNavigate }: AuthPageProps) {
  const { loginWithEmail, registerWithEmail, loginWithGoogle } = useAuth();

  const [displayName, setDisplayName] = useState('');
  const [penName, setPenName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const prof = await loginWithEmail(email, password);
        onNavigate(prof.role === 'ADMIN' ? '/admin' : '/dashboard');
      } else if (mode === 'register') {
        await registerWithEmail({ displayName, penName, email, password });
        onNavigate('/dashboard');
      } else if (mode === 'forgot') {
        const res = await apiFetch<{ message: string }>('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setInfoMessage(res.message);
      } else if (mode === 'reset') {
        const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ token: resetToken, newPassword }),
        });
        setInfoMessage(res.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const prof = await loginWithGoogle();
      onNavigate(prof.role === 'ADMIN' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal masuk dengan Google. Pastikan jendela pop-up tidak diblokir.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="border border-[#E4DDD0] bg-white p-8 dark:border-[#2E2924] dark:bg-[#1D1A17]">
        <p className="text-xs font-semibold tracking-widest uppercase text-[#7A1E24] dark:text-[#C45158]">
          Akun Penulis ASKALA
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
          {mode === 'login' && 'Masuk ke Ruang Tulis'}
          {mode === 'register' && 'Daftar sebagai Penulis'}
          {mode === 'forgot' && 'Lupa Kata Sandi'}
          {mode === 'reset' && 'Atur Ulang Kata Sandi'}
        </h1>

        {error && (
          <div
            role="alert"
            className="mt-5 border border-[#7A1E24]/40 bg-[#7A1E24]/5 p-3.5 text-sm text-[#7A1E24] dark:text-[#E58D93]"
          >
            {error}
          </div>
        )}

        {infoMessage && (
          <div className="mt-5 border border-emerald-700/30 bg-emerald-700/5 p-3.5 text-sm text-emerald-800 dark:text-emerald-300">
            {infoMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label htmlFor="auth-name" className="block text-sm font-medium mb-1.5">
                  Nama Lengkap
                </label>
                <input
                  id="auth-name"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Contoh: Raka Pradipta"
                  className="w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm rounded-sm focus:border-[#7A1E24] focus:outline-none dark:border-[#3A332C] dark:bg-[#141210]"
                />
              </div>
              <div>
                <label htmlFor="auth-penname" className="block text-sm font-medium mb-1.5">
                  Nama Pena (Opsional)
                </label>
                <input
                  id="auth-penname"
                  value={penName}
                  onChange={(e) => setPenName(e.target.value)}
                  placeholder="Ditampilkan pada tulisan terbit"
                  className="w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm rounded-sm focus:border-[#7A1E24] focus:outline-none dark:border-[#3A332C] dark:bg-[#141210]"
                />
              </div>
            </>
          )}

          {(mode === 'login' || mode === 'register' || mode === 'forgot') && (
            <div>
              <label htmlFor="auth-email" className="block text-sm font-medium mb-1.5">
                Alamat Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@domain.id"
                className="w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm rounded-sm focus:border-[#7A1E24] focus:outline-none dark:border-[#3A332C] dark:bg-[#141210]"
              />
            </div>
          )}

          {(mode === 'login' || mode === 'register') && (
            <div>
              <label htmlFor="auth-password" className="block text-sm font-medium mb-1.5">
                Kata Sandi
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm rounded-sm focus:border-[#7A1E24] focus:outline-none dark:border-[#3A332C] dark:bg-[#141210]"
              />
            </div>
          )}

          {mode === 'reset' && (
            <>
              <div>
                <label htmlFor="reset-token" className="block text-sm font-medium mb-1.5">
                  Token Reset Kata Sandi
                </label>
                <input
                  id="reset-token"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="Tempel token dari admin redaksi"
                  className="w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm font-mono rounded-sm focus:border-[#7A1E24] focus:outline-none dark:border-[#3A332C] dark:bg-[#141210]"
                />
              </div>
              <div>
                <label htmlFor="new-password" className="block text-sm font-medium mb-1.5">
                  Kata Sandi Baru
                </label>
                <input
                  id="new-password"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm rounded-sm focus:border-[#7A1E24] focus:outline-none dark:border-[#3A332C] dark:bg-[#141210]"
                />
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#7A1E24] py-2.5 text-sm font-medium text-white hover:bg-[#61161B] disabled:opacity-50 transition-colors rounded-sm"
          >
            {submitting
              ? 'Memproses...'
              : mode === 'login'
                ? 'Masuk'
                : mode === 'register'
                  ? 'Daftar Sekarang'
                  : mode === 'forgot'
                    ? 'Ajukan Reset Kata Sandi'
                    : 'Simpan Kata Sandi Baru'}
          </button>
        </form>

        {(mode === 'login' || mode === 'register') && (
          <>
            <div className="my-5 flex items-center gap-3 text-xs text-[#78716C]">
              <span className="h-px flex-1 bg-[#E4DDD0] dark:bg-[#2E2924]" />
              <span>atau</span>
              <span className="h-px flex-1 bg-[#E4DDD0] dark:bg-[#2E2924]" />
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogle}
              className="w-full border border-[#D6CEBE] bg-[#FBF9F5] py-2.5 text-sm font-medium text-[#1C1917] hover:border-[#1C1917] disabled:opacity-50 transition-colors rounded-sm dark:border-[#3A332C] dark:bg-[#141210] dark:text-[#F2EDE4]"
            >
              Masuk dengan Akun Google
            </button>
          </>
        )}

        <div className="mt-6 space-y-2 border-t border-[#E4DDD0] pt-4 text-xs text-[#57534E] dark:border-[#2E2924] dark:text-[#A8A29E]">
          {mode === 'login' && (
            <>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onNavigate('/lupa-kata-sandi')}
                  className="hover:text-[#7A1E24] dark:hover:text-[#C45158]"
                >
                  Lupa kata sandi?
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/daftar')}
                  className="font-medium text-[#7A1E24] hover:underline dark:text-[#C45158]"
                >
                  Buat akun baru
                </button>
              </div>
            </>
          )}
          {mode === 'register' && (
            <p>
              Sudah memiliki akun?{' '}
              <button
                type="button"
                onClick={() => onNavigate('/masuk')}
                className="font-medium text-[#7A1E24] hover:underline dark:text-[#C45158]"
              >
                Masuk di sini
              </button>
            </p>
          )}
          {mode === 'forgot' && (
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => onNavigate('/masuk')}
                className="hover:text-[#7A1E24]"
              >
                Kembali ke Masuk
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/reset-kata-sandi')}
                className="font-medium text-[#7A1E24] hover:underline"
              >
                Sudah punya token reset?
              </button>
            </div>
          )}
          {mode === 'reset' && (
            <button
              type="button"
              onClick={() => onNavigate('/masuk')}
              className="hover:text-[#7A1E24]"
            >
              Kembali ke Masuk
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
