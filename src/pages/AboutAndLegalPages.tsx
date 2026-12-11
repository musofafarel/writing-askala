import { useState } from 'react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';

interface StaticPageProps {
  onNavigate: (path: string) => void;
}

const CORE_VALUES = [
  {
    title: '01. Kebebasan Berpikir',
    desc: 'Memberi ruang yang wajar bagi gagasan kritis, sastra eksperimental, dan sudut pandang yang tidak populer selama tetap bertanggung jawab.',
  },
  {
    title: '02. Keberagaman Perspektif',
    desc: 'Menghimpun suara dari berbagai daerah, latar belakang pengalaman, dan tradisi literasi tanpa menutup diri pada satu selera tunggal.',
  },
  {
    title: '03. Tanggung Jawab Intelektual',
    desc: 'Mendorong argumen yang jernih, pengutipan yang jujur, dan kesadaran akan dampak sosial dari kata-kata yang dibagikan.',
  },
  {
    title: '04. Penghargaan terhadap Karya',
    desc: 'Pengiriman naskah ke ASKALA tidak mengalihkan hak cipta penulis. Penulis tetap memegang penuh hak atas karyanya.',
  },
  {
    title: '05. Kejujuran dan Orisinalitas',
    desc: 'Menolak plagiarisme, fabrikasi sumber, serta pelanggaran privasi atau doxing terhadap pihak mana pun.',
  },
  {
    title: '06. Dialog yang Sehat',
    desc: 'Merawat percakapan publik yang bermartabat melalui kritik yang menyerang gagasan, bukan merendahkan martabat manusia.',
  },
];

export function AboutPage({ onNavigate }: StaticPageProps) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold tracking-widest uppercase text-[#7A1E24] dark:text-[#C45158]">
        Tentang Platform
      </p>
      <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-semibold leading-tight text-[#1C1917] text-balance dark:text-[#F2EDE4]">
        Ruang Literasi Independen untuk Merawat Kata dan Gagasan.
      </h1>
      <div className="mt-8 space-y-5 text-base leading-relaxed text-[#44403C] dark:text-[#D6D3CD]">
        <p>
          ASKALA hadir sebagai platform publikasi tulisan terbuka yang dikelola secara independen—bukan sebagai penerbit komersial yang berjarak, melainkan ruang temu bagi siapa saja yang ingin menuliskan kegelisahan, refleksi personal, kritik sosial, esai budaya, hingga karya fiksi dan puisi.
        </p>
        <p>
          Untuk menjaga mutu bacaan dan keamanan ruang bersama, setiap naskah yang dikirimkan masyarakat tidak langsung tayang secara otomatis. Seluruh tulisan melewati pemeriksaan redaksi admin terlebih dahulu—baik untuk memastikan orisinalitas, kesesuaian kategori, maupun kepatuhan pada pedoman publikasi.
        </p>
      </div>

      <section className="mt-14 border-t border-[#E4DDD0] pt-10 dark:border-[#2E2924]">
        <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
          Nilai-Nilai Utama ASKALA
        </h2>
        <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2">
          {CORE_VALUES.map((val) => (
            <div key={val.title} className="border-b border-[#E4DDD0] pb-6 dark:border-[#2E2924]">
              <h3 className="font-serif text-xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
                {val.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
                {val.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-14 border border-[#D6CEBE] bg-[#F3EFE7] p-8 dark:border-[#3A332C] dark:bg-[#1D1A17]">
        <h2 className="font-serif text-2xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
          Siap Mengirimkan Tulisan?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
          Baca pedoman penulisan dan kebijakan moderasi kami sebelum mengirimkan naskah pertama Anda.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/kirim-tulisan')}
            className="bg-[#7A1E24] px-5 py-2.5 text-sm font-medium text-white rounded-sm"
          >
            Mulai Menulis
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/panduan-penulis')}
            className="border border-[#D6CEBE] px-5 py-2.5 text-sm font-medium text-[#1C1917] rounded-sm dark:border-[#3A332C] dark:text-[#F2EDE4]"
          >
            Panduan Penulis & Moderasi
          </button>
        </div>
      </section>
    </div>
  );
}

export function GuidelinesPage({ onNavigate }: StaticPageProps) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 space-y-10">
      <header className="border-b border-[#E4DDD0] pb-6 dark:border-[#2E2924]">
        <p className="text-xs font-semibold tracking-widest uppercase text-[#7A1E24] dark:text-[#C45158]">
          Pedoman Redaksi
        </p>
        <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
          Panduan Penulis & Alur Moderasi ASKALA
        </h1>
      </header>

      <section className="space-y-4 text-base leading-relaxed text-[#44403C] dark:text-[#D6D3CD]">
        <h2 className="font-serif text-2xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
          1. Prinsip Pemeriksaan Naskah
        </h2>
        <p>Redaksi memeriksa setiap kiriman tulisan berdasarkan kriteria berikut:</p>
        <ul className="list-disc pl-6 space-y-2">
          <li>Orisinalitas gagasan dan karya (bukan hasil plagiarisme).</li>
          <li>Kejelasan gagasan, alur penyajian, dan ketepatan kategori.</li>
          <li>Kepatuhan terhadap hukum yang berlaku serta penghormatan terhadap privasi (tidak mengandung doxing atau ujaran kebencian).</li>
          <li>ASKALA tidak pernah menolak tulisan semata-mata karena perbedaan pendapat politik, kritik sosial yang tajam, atau bentuk sastra eksperimental.</li>
        </ul>
      </section>

      <section className="space-y-4 text-base leading-relaxed text-[#44403C] dark:text-[#D6D3CD]">
        <h2 className="font-serif text-2xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
          2. Alur Status Naskah
        </h2>
        <ol className="list-decimal pl-6 space-y-2">
          <li><strong>Draf</strong>: Tersimpan secara pribadi di akun Anda dan belum masuk antrean redaksi.</li>
          <li><strong>Menunggu Persetujuan</strong>: Naskah telah dikirim dan menunggu giliran pemeriksaan admin.</li>
          <li><strong>Sedang Ditinjau</strong>: Admin redaksi sedang membaca dan mengevaluasi naskah Anda.</li>
          <li><strong>Perlu Revisi</strong>: Admin meminta perbaikan dengan catatan spesifik. Setelah diperbaiki, Anda dapat mengirim ulang ke antrean.</li>
          <li><strong>Disetujui</strong>: Naskah lolos kurasi editorial dan siap dijadwalkan terbit.</li>
          <li><strong>Diterbitkan</strong>: Tulisan tampil resmi di halaman publik ASKALA.</li>
        </ol>
      </section>

      <section className="space-y-4 text-base leading-relaxed text-[#44403C] dark:text-[#D6D3CD]">
        <h2 className="font-serif text-2xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
          3. Hak Cipta Penulis
        </h2>
        <p>
          Mengirimkan dan menerbitkan tulisan di ASKALA <strong>tidak mengalihkan hak cipta</strong> kepada pengelola platform. Hak cipta sepenuhnya tetap milik penulis; ASKALA hanya memperoleh izin non-eksklusif untuk menayangkan karya tersebut di platform ASKALA.
        </p>
      </section>

      <div className="pt-4">
        <button
          type="button"
          onClick={() => onNavigate('/kirim-tulisan')}
          className="bg-[#7A1E24] px-6 py-3 text-sm font-medium text-white rounded-sm"
        >
          Tulis & Kirim Naskah Sekarang
        </button>
      </div>
    </div>
  );
}

export function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 space-y-6 text-base leading-relaxed text-[#44403C] dark:text-[#D6D3CD]">
      <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
        Kebijakan Privasi
      </h1>
      <p>
        ASKALA hanya mengumpulkan data yang diperlukan untuk operasional platform publikasi: nama tampilan, nama pena, alamat email akun, biografi penulis, serta naskah dan riwayat moderasi yang Anda kirimkan.
      </p>
      <p>
        Naskah berstatus draf, menunggu persetujuan, revisi, atau ditolak tidak pernah ditampilkan ke publik. Alasan penolakan dan catatan revisi hanya dapat dilihat oleh penulis bersangkutan dan admin redaksi yang berwenang.
      </p>
      <p>
        Kata sandi akun di-hash menggunakan algoritma kriptografi aman di server, dan ASKALA tidak menjual maupun membagikan data pribadi pengguna kepada pihak ketiga.
      </p>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 space-y-6 text-base leading-relaxed text-[#44403C] dark:text-[#D6D3CD]">
      <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
        Syarat Penggunaan
      </h1>
      <p>
        Dengan mendaftar dan mengirimkan tulisan ke ASKALA, Anda menyatakan bahwa karya tersebut merupakan tulisan asli Anda atau karya yang secara sah berhak Anda ajukan untuk publikasi.
      </p>
      <p>
        Penulis dilarang mengirimkan konten plagiat, pencemaran nama baik tanpa dasar, penyebaran data pribadi orang lain (doxing), atau ajakan kekerasan. Admin berhak mengarsipkan atau menolak naskah yang melanggar ketentuan ini.
      </p>
      <p>
        Untuk tulisan yang sudah diterbitkan, setiap pengajuan perubahan oleh penulis akan masuk kembali ke peninjauan admin sebelum menggantikan versi publik.
      </p>
    </div>
  );
}

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await apiFetch('/api/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, subject, message }),
      });
      setSent(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim pesan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold tracking-widest uppercase text-[#7A1E24] dark:text-[#C45158]">
        Hubungi Redaksi
      </p>
      <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
        Kontak ASKALA
      </h1>
      <p className="mt-3 text-base text-[#57534E] dark:text-[#A8A29E]">
        Sampaikan pertanyaan mengenai pengiriman naskah, koreksi tulisan, atau kolaborasi literasi melalui formulir di bawah ini.
      </p>

      {sent ? (
        <div className="mt-8 border border-emerald-700/30 bg-emerald-700/5 p-6 space-y-3">
          <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-medium">
            <CheckCircle2 className="h-5 w-5" />
            <span>Pesan Anda berhasil dicatat</span>
          </div>
          <p className="text-sm text-[#57534E] dark:text-[#A8A29E]">
            Terima kasih telah menghubungi ASKALA. Redaksi akan meninjau pesan Anda sesegera mungkin.
          </p>
          <button
            type="button"
            onClick={() => setSent(false)}
            className="text-xs font-medium text-[#7A1E24] hover:underline dark:text-[#C45158]"
          >
            Kirim pesan lain
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          {error && (
            <div className="border border-[#7A1E24]/30 bg-[#7A1E24]/5 p-3 text-sm text-[#7A1E24] dark:text-[#E58D93]">
              {error}
            </div>
          )}
          <div>
            <label htmlFor="contact-name" className="block text-sm font-medium mb-1.5">
              Nama Lengkap
            </label>
            <input
              id="contact-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border border-[#D6CEBE] bg-white px-3.5 py-2.5 text-sm rounded-sm focus:border-[#7A1E24] focus:outline-none dark:border-[#3A332C] dark:bg-[#1D1A17]"
            />
          </div>
          <div>
            <label htmlFor="contact-email" className="block text-sm font-medium mb-1.5">
              Alamat Email
            </label>
            <input
              id="contact-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-[#D6CEBE] bg-white px-3.5 py-2.5 text-sm rounded-sm focus:border-[#7A1E24] focus:outline-none dark:border-[#3A332C] dark:bg-[#1D1A17]"
            />
          </div>
          <div>
            <label htmlFor="contact-subject" className="block text-sm font-medium mb-1.5">
              Subjek
            </label>
            <input
              id="contact-subject"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full border border-[#D6CEBE] bg-white px-3.5 py-2.5 text-sm rounded-sm focus:border-[#7A1E24] focus:outline-none dark:border-[#3A332C] dark:bg-[#1D1A17]"
            />
          </div>
          <div>
            <label htmlFor="contact-message" className="block text-sm font-medium mb-1.5">
              Pesan
            </label>
            <textarea
              id="contact-message"
              rows={5}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full border border-[#D6CEBE] bg-white px-3.5 py-2.5 text-sm rounded-sm focus:border-[#7A1E24] focus:outline-none dark:border-[#3A332C] dark:bg-[#1D1A17]"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="bg-[#7A1E24] px-6 py-3 text-sm font-medium text-white hover:bg-[#61161B] disabled:opacity-50 rounded-sm"
          >
            {submitting ? 'Mengirim...' : 'Kirim Pesan'}
          </button>
        </form>
      )}
    </div>
  );
}

export function NotFoundPage({ onNavigate }: StaticPageProps) {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center space-y-6">
      <p className="font-mono text-xs tracking-widest uppercase text-[#7A1E24] dark:text-[#C45158]">
        Halaman 404
      </p>
      <h1 className="font-serif text-4xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
        Halaman Tidak Ditemukan
      </h1>
      <p className="text-base text-[#57534E] dark:text-[#A8A29E]">
        Tautan yang Anda tuju mungkin telah dipindahkan atau tulisan tersebut belum diterbitkan.
      </p>
      <button
        type="button"
        onClick={() => onNavigate('/')}
        className="inline-flex items-center gap-2 bg-[#7A1E24] px-6 py-3 text-sm font-medium text-white rounded-sm"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Kembali ke Beranda</span>
      </button>
    </div>
  );
}
