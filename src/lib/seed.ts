import { count } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  articleRevisions,
  articles,
  categories,
  editorialReviews,
  profiles,
  siteSettings,
} from '../db/schema.ts';
import { calculateReadingTimeMinutes, calculateWordCount } from '../utils/editorial.ts';

const DEFAULT_CATEGORIES = [
  { name: 'Opini', slug: 'opini', description: 'Pandangan kritis mengenai isu sosial, publik, dan gagasan mutakhir.', sortOrder: 1 },
  { name: 'Esai', slug: 'esai', description: 'Tulisan reflektif dan argumentatif yang mengurai realitas dengan kedalaman rasa.', sortOrder: 2 },
  { name: 'Cerpen', slug: 'cerpen', description: 'Kisah pendek yang memotret denyut manusia dan pergulatan batinnya.', sortOrder: 3 },
  { name: 'Puisi', slug: 'puisi', description: 'Sajak dan larik liris yang merawat kepekaan bunyi, jeda, dan imaji.', sortOrder: 4 },
  { name: 'Prosa', slug: 'prosa', description: 'Prosa liris, catatan perjalanan, dan bentuk-bentuk naratif bebas.', sortOrder: 5 },
  { name: 'Sastra', slug: 'sastra', description: 'Kajian, apresiasi, dan telaah kesusastraan Nusantara maupun dunia.', sortOrder: 6 },
  { name: 'Kritik Sosial', slug: 'kritik-sosial', description: 'Pembacaan jernih atas ketimpangan, kebijakan, dan dinamika warga.', sortOrder: 7 },
  { name: 'Sejarah dan Budaya', slug: 'sejarah-dan-budaya', description: 'Arsip ingatan kolektif, tradisi lisan, dan pembacaan ulang sejarah.', sortOrder: 8 },
  { name: 'Resensi Buku', slug: 'resensi-buku', description: 'Ulasan mendalam atas buku-buku fiksi, filsafat, sejarah, dan humaniora.', sortOrder: 9 },
  { name: 'Refleksi', slug: 'refleksi', description: 'Renungan personal tentang keseharian, waktu, kehilangan, dan harapan.', sortOrder: 10 },
  { name: 'Artikel', slug: 'artikel', description: 'Tulisan informatif dan analitis lintas disiplin yang ramah pembaca.', sortOrder: 11 },
  { name: 'Lainnya', slug: 'lainnya', description: 'Karya tulis eksperimental dan catatan di luar kategori konvensional.', sortOrder: 12 },
];

const DEFAULT_SETTINGS: Record<string, string> = {
  site_name: 'ASKALA',
  tagline: 'Setiap Kata Punya Ruang.',
  alt_tagline: 'Merawat Kata, Menghidupkan Gagasan.',
  submissions_open: 'true',
  editorial_notice:
    'Setiap naskah yang masuk akan ditinjau redaksi secara saksama sebelum diterbitkan.',
  contact_email: 'redaksi@askala.id',
};

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      console.error('Seed initialization warning:', err);
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const [{ value: catCount }] = await db.select({ value: count() }).from(categories);
  if (catCount === 0) {
    await db.insert(categories).values(DEFAULT_CATEGORIES).onConflictDoNothing();
  }

  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await db.insert(siteSettings).values({ key, value }).onConflictDoNothing();
  }

  const [{ value: artCount }] = await db.select({ value: count() }).from(articles);
  if (artCount > 0) return;

  const allCategories = await db.select().from(categories);
  const bySlug = new Map(allCategories.map((c) => [c.slug, c.id]));

  const demoAuthors = await db
    .insert(profiles)
    .values([
      {
        email: 'demo.naraswari@askala.example',
        displayName: 'Naraswari Sekar',
        penName: 'Naraswari Sekar',
        bio: 'Penulis esai kota dan pemerhati arsitektur ruang publik di Yogyakarta. Menulis tentang ingatan warga dan trotoar yang menyusut.',
        role: 'AUTHOR',
      },
      {
        email: 'demo.bima@askala.example',
        displayName: 'Bima Pratama',
        penName: 'Bima P. Wiratama',
        bio: 'Pengarang cerita pendek dan pekerja arsip budaya. Gemar merekam percakapan di gerbong kereta kelas ekonomi.',
        role: 'AUTHOR',
      },
      {
        email: 'demo.kirana@askala.example',
        displayName: 'Kirana Dewi',
        penName: 'Kirana D.',
        bio: 'Penyair dan pengelola klub baca independen di pesisir utara Jawa.',
        role: 'AUTHOR',
      },
      {
        email: 'demo.suryo@askala.example',
        displayName: 'Suryo Adiwidjojo',
        penName: 'Suryo Adiwidjojo',
        bio: 'Peneliti sejarah lokal dan kurator manuskrip tua.',
        role: 'AUTHOR',
      },
    ])
    .onConflictDoNothing()
    .returning();

  const authorList =
    demoAuthors.length > 0 ? demoAuthors : await db.select().from(profiles).limit(4);
  if (authorList.length === 0) return;

  const a1 = authorList[0];
  const a2 = authorList[1] ?? a1;
  const a3 = authorList[2] ?? a1;
  const a4 = authorList[3] ?? a1;

  const now = Date.now();
  const day = 86400000;

  const demoContents = [
    {
      authorId: a1.id,
      authorDisplayName: a1.penName || a1.displayName,
      title: 'Trotoar yang Menyempit dan Ingatan yang Kehilangan Tempat Duduk',
      subtitle: 'Catatan tentang kota yang tergesa-gesa membangun jalan, tetapi lupa menyediakan ruang bagi langkah kaki dan percakapan.',
      slug: 'trotoar-yang-menyempit-dan-ingatan-yang-kehilangan-tempat-duduk',
      categoryId: bySlug.get('esai') ?? allCategories[0].id,
      excerpt:
        'Setiap kali sebuah bangku taman dicabut demi pelebaran aspal, kota tidak sekadar kehilangan perabot—ia kehilangan tempat warga saling menyapa tanpa tujuan komersial.',
      coverImageUrl: '/src/assets/images/cover_esai_kota_1797000556135.jpg',
      status: 'PUBLISHED',
      isFeatured: true,
      isDemo: true,
      publishedAt: new Date(now - 2 * day),
      submittedAt: new Date(now - 4 * day),
      content: `Menjelang magrib di penggalan jalan tua itu, lampu jalan mulai menyala satu per satu seperti kalimat yang ragu-ragu diucapkan. Di bawah pohon beringin yang akarnya memeluk pagar tembok, dulu selalu ada tiga bangku kayu panjang tempat para penjahit, mahasiswa pulang kuliah, dan penjual koran bertukar kabar tentang harga beras maupun cuaca.

Kini bangku itu tinggal bekas baut di atas konblok. Jalan diperlebar dua meter untuk melancarkan arus kendaraan yang justru semakin padat setiap akhir pekan. Kita menyebutnya kemajuan, tetapi ada sesuatu yang diam-diam hilang dari cara kita menghuni ruang bersama.

## Kota yang Mengukur Segalanya dengan Kecepatan

Dalam perencanaan kota kontemporer, waktu tempuh kerap dianggap satu-satunya ukuran keberhasilan. Ruang yang tidak menghasilkan perputaran modal atau mempercepat arus lalu lintas sering dicurigai sebagai ruang menganggur.

> Kota yang sehat bukan hanya kota yang mudah dilintasi, melainkan kota yang memberi alasan bagi warganya untuk berhenti sejenak tanpa harus membayar karcis.

Ketika ruang duduk publik semakin menyusut, percakapan lintas generasi kehilangan panggungnya. Orang-orang kini lebih sering bertemu di ruang-ruang berpendingin udara yang mensyaratkan transaksi, atau terkurung di linimasa digital yang penuh gema.

### Apa yang Tertinggal Ketika Kita Berjalan Kaki?

Berjalan kaki adalah cara paling jujur untuk membaca wajah sebuah kota. Dengan kecepatan empat kilometer per jam, kita masih sempat melihat cat tembok yang mengelupas, mencium aroma gorengan sore, dan mendengar anak-anak berlatih membaca di teras rumah.

- Bangku publik memungkinkan lansia dan pekerja beristirahat tanpa rasa canggung.
- Trotoar yang teduh menjaga agar ruang sosial tidak terfragmentasi oleh kelas kendaraan.
- Lampu jalan yang hangat menciptakan rasa aman bagi pejalan kaki perempuan pada malam hari.

Merawat trotoar dan bangku taman sesungguhnya adalah pekerjaan kebudayaan. Sebab dari perjumpaan-perjumpaan kecil yang tak direncanakan itulah empati warga tumbuh—pelan, keras kepala, dan tak bisa digantikan oleh aplikasi apa pun.`,
    },
    {
      authorId: a2.id,
      authorDisplayName: a2.penName || a2.displayName,
      title: 'Kereta Pagi Menuju Stasiun Tanpa Nama',
      subtitle: 'Hujan tipis membekas di kaca jendela gerbong ketiga, sementara seorang penumpang menyimpan surat yang tak pernah ia kirimkan.',
      slug: 'kereta-pagi-menuju-stasiun-tanpa-nama',
      categoryId: bySlug.get('cerpen') ?? allCategories[0].id,
      excerpt:
        'Di antara kabut sawah dan bunyi rel yang berulang, Darmo akhirnya mengerti mengapa ibunya selalu memilih kursi dekat jendela yang bergetar.',
      coverImageUrl: '/src/assets/images/cover_cerpen_hujan_1797000554430.jpg',
      status: 'PUBLISHED',
      isFeatured: true,
      isDemo: true,
      publishedAt: new Date(now - 5 * day),
      submittedAt: new Date(now - 7 * day),
      content: `Gerbong itu selalu berbau kayu basah dan kopi tubruk yang diseduh terlalu terburu-buru. Pukul lima empat puluh, kereta mulai meninggalkan peron selatan ketika langit masih berwarna abu-abu timah.

Darmo meletakkan tas kanvasnya di rak atas, lalu duduk menghadap arah laju kereta. Di luar kaca yang berbintik air hujan, petak-petak sawah berundak mulai menampakkan warna hijau pucatnya di sela kabut pagi.

## Sepucuk Amplop di Saku Kemeja

Sudah tiga tahun sejak terakhir kali ia menempuh jalur rel ini. Di saku dalam kemejanya terdapat amplop putih tanpa perangko, sudutnya sedikit terlipat karena terlalu sering dikeluarkan lalu dimasukkan kembali.

> Ada pesan-pesan yang sengaja kita tulis bukan untuk segera dibaca penerima, melainkan agar kita sendiri tidak lupa cara mengakui rasa bersalah.

Di kursi seberang, seorang ibu tua mengupas jeruk dengan tenang. Aromanya langsung mengisi ruang sempit di antara mereka berdua, mengalahkan bau lembap karpet gerbong.

"Turun di mana, Mas?" tanya ibu itu tanpa menoleh.

"Di stasiun kecil setelah terowongan, Bu," jawab Darmo pelan. "Rumah paman saya tidak jauh dari pasar lama."

Ibu itu mengangguk, menyerahkan dua siung jeruk yang sudah bersih seratnya. "Jangan lupa turun sebelum belokan sungai. Kadang kondektur lupa menyebut namanya kalau hujan sedang deras."

Ketika terowongan gelap menelan gerbong selama empat puluh detik, Darmo memejamkan mata. Bunyi besi beradu dengan rel terasa seperti detak jam tua di ruang tamu ayahnya. Begitu cahaya pagi kembali menyentuh kaca jendela, ia tahu dirinya tidak lagi sedang melarikan diri.`,
    },
    {
      authorId: a3.id,
      authorDisplayName: a3.penName || a3.displayName,
      title: 'Perihal Kertas Kapas dan Bayang Jendela Sore',
      subtitle: 'Tiga sajak tentang jeda, tinta yang mengering perlahan, dan kata-kata yang tidak sempat menjadi percakapan.',
      slug: 'perihal-kertas-kapas-dan-bayang-jendela-sore',
      categoryId: bySlug.get('puisi') ?? allCategories[0].id,
      excerpt:
        'Pada kertas yang tepinya tak rata, beberapa kalimat memilih tinggal sebagai bayangan panjang di ambang senja.',
      coverImageUrl: '/src/assets/images/cover_puisi_senja_1797000553441.jpg',
      status: 'PUBLISHED',
      isFeatured: false,
      isDemo: true,
      publishedAt: new Date(now - 8 * day),
      submittedAt: new Date(now - 10 * day),
      content: `## I. Meja Batu

Di atas batu kapur yang dingin oleh angin sore,
selembar kertas kapas menampung sisa cahaya.
Tinta hitam di mangkuk keramik tidak tergesa-gesa;
ia tahu tidak semua resah perlu segera dinamai.

## II. Ranting Kering

Ada musim ketika pohon menanggalkan daunnya bukan karena kalah,
melainkan agar dahan belajar mengukur ringan tubuhnya sendiri.
Begitulah kalimat-kalimat tua gugur dari ingatan,
menyisakan tulang makna yang lebih jujur.

> Jangan takut pada halaman yang masih kosong; barangkali di sanalah napasmu sedang belajar tenang.

## III. Sebelum Lampu Dinyalakan

Bayang kusen jendela memanjang di lantai rumah,
memisahkan bagian hari yang telah selesai
dan bagian malam yang baru akan kita eja
dengan suara paling pelan.`,
    },
    {
      authorId: a4.id,
      authorDisplayName: a4.penName || a4.displayName,
      title: 'Mengapa Arsip Kecil di Daerah Layak Dibaca Ulang',
      subtitle: 'Di balik rak kayu jati perpustakaan tua, catatan harian warga sering menyimpan sejarah yang luput dari buku teks nasional.',
      slug: 'mengapa-arsip-kecil-di-daerah-layak-dibaca-ulang',
      categoryId: bySlug.get('sejarah-dan-budaya') ?? allCategories[0].id,
      excerpt:
        'Sejarah besar kerap ditulis dari pusat kekuasaan, tetapi denyut keseharian masyarakat justru tersimpan rapi di majalah stensil dan bundel surat daerah.',
      coverImageUrl: '/src/assets/images/cover_budaya_arsip_1797000554942.jpg',
      status: 'PUBLISHED',
      isFeatured: true,
      isDemo: true,
      publishedAt: new Date(now - 11 * day),
      submittedAt: new Date(now - 14 * day),
      content: `Di ruang baca sebuah perpustakaan daerah yang langit-langitnya tinggi, debu menari di sela berkas sinar matahari pagi. Di meja kayu jati paling ujung, bundel majalah kebudayaan terbitan awal tahun tujuh puluhan masih dijilid dengan benang katun yang mulai kecokelatan.

Banyak orang mengira sejarah hanya lahir dari pidato kenegaraan, perjanjian diplomatik, atau peristiwa politik besar. Padahal, cara masyarakat menghadapi paceklik, mendirikan taman bacaan kampung, dan memperdebatkan kurikulum sekolah sering kali terekam lebih jujur di terbitan-terbitan kecil yang oplahnya tak sampai seribu eksemplar.

## Membaca Suara Pinggiran sebagai Sumber Primer

Ketika kita membuka kembali surat pembaca di buletin lokal atau catatan rapat komunitas seni daerah, kita menemukan bahasa yang tidak dipoles oleh protokol resmi. Ada kegelisahan yang langsung, humor yang getir, dan solidaritas yang konkret.

- Digitalisasi arsip daerah membantu menyelamatkan kertas rapuh sebelum tinta memudar.
- Pengarsipan partisipatif mengajak warga merawat album foto, pamflet teater, dan zine lama.
- Pembacaan ulang arsip membuka ruang dialog antara peneliti muda dan penutur sejarah lokal.

Menghidupkan arsip berarti menolak anggapan bahwa ingatan kolektif hanya dimiliki kota-kota besar. Setiap desa, pelabuhan kecil, dan ruang baca sederhana punya hak untuk masuk ke dalam ingatan zaman.`,
    },
    {
      authorId: a2.id,
      authorDisplayName: a2.penName || a2.displayName,
      title: 'Catatan Redaksi: Menakar Etika Kritik di Era Komentar Cepat',
      subtitle: 'Mengapa kritik sosial tetap membutuhkan ketelitian argumen dan kesabaran membaca konteks.',
      slug: 'catatan-redaksi-menakar-etika-kritik-di-era-komentar-cepat',
      categoryId: bySlug.get('kritik-sosial') ?? allCategories[0].id,
      excerpt:
        'Kecepatan merespons sering membuat kita mencampuradukkan kemarahan sesaat dengan kritik yang terstruktur.',
      coverImageUrl: null,
      status: 'PENDING',
      isFeatured: false,
      isDemo: true,
      submittedAt: new Date(now - 1 * day),
      publishedAt: null,
      content: `Naskah contoh demonstrasi ini berada dalam status menunggu persetujuan admin untuk menunjukkan alur antrean moderasi dan tidak boleh tampil di halaman publik sebelum diterbitkan.`,
    },
  ];

  for (const item of demoContents) {
    const wordCount = calculateWordCount(item.content);
    const readingTimeMinutes = calculateReadingTimeMinutes(item.content);
    const [inserted] = await db
      .insert(articles)
      .values({
        authorId: item.authorId,
        authorDisplayName: item.authorDisplayName,
        title: item.title,
        subtitle: item.subtitle,
        slug: item.slug,
        categoryId: item.categoryId,
        excerpt: item.excerpt,
        content: item.content,
        coverImageUrl: item.coverImageUrl,
        status: item.status,
        isFeatured: item.isFeatured,
        isDemo: item.isDemo,
        originalityConfirmed: true,
        guidelinesAccepted: true,
        wordCount,
        readingTimeMinutes,
        submittedAt: item.submittedAt,
        publishedAt: item.publishedAt,
      })
      .onConflictDoNothing()
      .returning();

    if (inserted) {
      await db.insert(articleRevisions).values({
        articleId: inserted.id,
        versionNumber: 1,
        title: inserted.title,
        content: inserted.content,
        changeSummary: 'Naskah awal demonstrasi',
        changedBy: item.authorId,
      });

      await db.insert(editorialReviews).values({
        articleId: inserted.id,
        reviewerId: item.authorId,
        action: item.status === 'PUBLISHED' ? 'PUBLISHED' : 'SUBMITTED',
        feedback:
          item.status === 'PUBLISHED'
            ? 'Naskah demonstrasi awal yang telah diterbitkan.'
            : 'Naskah dikirim ke antrean moderasi.',
        adminNote: 'Data demonstrasi awal platform ASKALA.',
      });
    }
  }
}
