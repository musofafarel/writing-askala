import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  ne,
  or,
  sql,
} from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  articleRevisions,
  articles,
  bookmarks,
  categories,
  contactMessages,
  editorialReviews,
  mediaAssets,
  notifications,
  passwordResets,
  profiles,
  siteSettings,
} from './src/db/schema.ts';
import {
  createSessionToken,
  hashPassword,
  isConfiguredAdminEmail,
  optionalAuth,
  requireAdmin,
  requireAuth,
  serializeSafeProfile,
  verifyPassword,
  type AuthRequest,
} from './src/lib/auth.ts';
import { ensureSeeded } from './src/lib/seed.ts';
import {
  calculateReadingTimeMinutes,
  calculateWordCount,
  canTransitionStatus,
  sanitizeSafeImageUrl,
  slugifyTitle,
  STATUS_LABELS_ID,
  validateArticleInput,
  type ArticleStatus,
} from './src/utils/editorial.ts';

const PORT = Number(process.env['PORT'] || 3000);

function detectImageMagicBytes(buf: Buffer, declaredMime: string): boolean {
  if (buf.length < 12) return false;
  if (declaredMime === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (declaredMime === 'image/png') {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
  }
  if (declaredMime === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

async function generateUniqueSlug(title: string, excludeArticleId?: number): Promise<string> {
  const base = slugifyTitle(title);
  let candidate = base;
  let suffix = 1;
  while (true) {
    const existing = await db
      .select({ id: articles.id })
      .from(articles)
      .where(
        excludeArticleId
          ? and(eq(articles.slug, candidate), ne(articles.id, excludeArticleId))
          : eq(articles.slug, candidate),
      )
      .limit(1);
    if (existing.length === 0) return candidate;
    suffix++;
    candidate = `${base}-${suffix}`;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '4mb' }));

  app.use('/api', async (_req, _res, next) => {
    await ensureSeeded();
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'askala' });
  });

  // ---------------------------------------------------------------------------
  // PUBLIC ROUTES
  // ---------------------------------------------------------------------------

  app.get('/api/settings', async (_req, res) => {
    try {
      const rows = await db.select().from(siteSettings);
      const map: Record<string, string> = {};
      for (const row of rows) map[row.key] = row.value;
      res.json({ settings: map });
    } catch (error) {
      console.error('Failed to load settings:', error);
      res.status(500).json({ error: 'Gagal memuat pengaturan situs.' });
    }
  });

  app.get('/api/categories', async (_req, res) => {
    try {
      const catRows = await db
        .select()
        .from(categories)
        .where(eq(categories.isActive, true))
        .orderBy(asc(categories.sortOrder), asc(categories.name));

      const counts = await db
        .select({
          categoryId: articles.categoryId,
          total: count(),
        })
        .from(articles)
        .where(eq(articles.status, 'PUBLISHED'))
        .groupBy(articles.categoryId);

      const countMap = new Map(counts.map((c) => [c.categoryId, Number(c.total)]));
      res.json({
        categories: catRows.map((c) => ({
          ...c,
          publishedCount: countMap.get(c.id) ?? 0,
        })),
      });
    } catch (error) {
      console.error('Failed to load categories:', error);
      res.status(500).json({ error: 'Gagal memuat daftar kategori.' });
    }
  });

  app.get('/api/articles', async (req, res) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const categorySlug =
        typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const sort = req.query.sort === 'oldest' ? 'oldest' : 'newest';
      const featuredOnly = req.query.featured === 'true';
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(30, Math.max(1, Number(req.query.limit || 9)));
      const offset = (page - 1) * limit;

      const conditions = [eq(articles.status, 'PUBLISHED')];

      if (featuredOnly) {
        conditions.push(eq(articles.isFeatured, true));
      }

      if (categorySlug && categorySlug !== 'semua') {
        const cat = await db
          .select()
          .from(categories)
          .where(and(eq(categories.slug, categorySlug), eq(categories.isActive, true)))
          .limit(1);
        if (cat[0]) {
          conditions.push(eq(articles.categoryId, cat[0].id));
        } else {
          res.json({ articles: [], total: 0, hasMore: false });
          return;
        }
      }

      if (search) {
        const pattern = `%${search}%`;
        const searchCond = or(
          ilike(articles.title, pattern),
          ilike(articles.content, pattern),
          ilike(articles.excerpt, pattern),
          ilike(articles.authorDisplayName, pattern),
        );
        if (searchCond) conditions.push(searchCond);
      }

      const whereClause = and(...conditions);

      const [{ value: total }] = await db
        .select({ value: count() })
        .from(articles)
        .where(whereClause);

      const rows = await db
        .select({
          id: articles.id,
          authorId: articles.authorId,
          authorDisplayName: articles.authorDisplayName,
          title: articles.title,
          subtitle: articles.subtitle,
          slug: articles.slug,
          categoryId: articles.categoryId,
          categoryName: categories.name,
          categorySlug: categories.slug,
          excerpt: articles.excerpt,
          coverImageUrl: articles.coverImageUrl,
          isFeatured: articles.isFeatured,
          isDemo: articles.isDemo,
          wordCount: articles.wordCount,
          readingTimeMinutes: articles.readingTimeMinutes,
          readCount: articles.readCount,
          publishedAt: articles.publishedAt,
        })
        .from(articles)
        .innerJoin(categories, eq(articles.categoryId, categories.id))
        .where(whereClause)
        .orderBy(
          sort === 'oldest' ? asc(articles.publishedAt) : desc(articles.publishedAt),
          desc(articles.id),
        )
        .limit(limit)
        .offset(offset);

      res.json({
        articles: rows,
        total: Number(total),
        hasMore: offset + rows.length < Number(total),
      });
    } catch (error) {
      console.error('Failed to load published articles:', error);
      res.status(500).json({ error: 'Gagal memuat katalog tulisan.' });
    }
  });

  app.get('/api/articles/:slug', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const slug = String(req.params.slug || '').trim();
      const preview = req.query.preview === '1';

      const rows = await db
        .select({
          article: articles,
          categoryName: categories.name,
          categorySlug: categories.slug,
          authorBio: profiles.bio,
          authorAvatarUrl: profiles.avatarUrl,
          authorDisplayNameProfile: profiles.displayName,
          authorPenName: profiles.penName,
        })
        .from(articles)
        .innerJoin(categories, eq(articles.categoryId, categories.id))
        .innerJoin(profiles, eq(articles.authorId, profiles.id))
        .where(eq(articles.slug, slug))
        .limit(1);

      const row = rows[0];
      if (!row) {
        res.status(404).json({ error: 'Tulisan tidak ditemukan.' });
        return;
      }

      const isPublished = row.article.status === 'PUBLISHED';
      const isAuthorizedPreview =
        preview &&
        req.profile &&
        (req.profile.role === 'ADMIN' || req.profile.id === row.article.authorId);

      if (!isPublished && !isAuthorizedPreview) {
        res.status(404).json({ error: 'Tulisan tidak ditemukan atau belum diterbitkan.' });
        return;
      }

      let currentReadCount = row.article.readCount;
      if (isPublished && !preview) {
        await db
          .update(articles)
          .set({ readCount: sql`${articles.readCount} + 1` })
          .where(eq(articles.id, row.article.id));
        currentReadCount += 1;
      }

      let isBookmarked = false;
      if (req.profile) {
        const bm = await db
          .select({ id: bookmarks.id })
          .from(bookmarks)
          .where(
            and(
              eq(bookmarks.userId, req.profile.id),
              eq(bookmarks.articleId, row.article.id),
            ),
          )
          .limit(1);
        isBookmarked = bm.length > 0;
      }

      const related = await db
        .select({
          id: articles.id,
          authorId: articles.authorId,
          authorDisplayName: articles.authorDisplayName,
          title: articles.title,
          subtitle: articles.subtitle,
          slug: articles.slug,
          categoryId: articles.categoryId,
          categoryName: categories.name,
          categorySlug: categories.slug,
          excerpt: articles.excerpt,
          coverImageUrl: articles.coverImageUrl,
          isFeatured: articles.isFeatured,
          isDemo: articles.isDemo,
          wordCount: articles.wordCount,
          readingTimeMinutes: articles.readingTimeMinutes,
          readCount: articles.readCount,
          publishedAt: articles.publishedAt,
        })
        .from(articles)
        .innerJoin(categories, eq(articles.categoryId, categories.id))
        .where(and(eq(articles.status, 'PUBLISHED'), ne(articles.id, row.article.id)))
        .orderBy(desc(articles.publishedAt))
        .limit(3);

      res.json({
        article: {
          id: row.article.id,
          authorId: row.article.authorId,
          authorDisplayName: row.article.authorDisplayName,
          title: row.article.title,
          subtitle: row.article.subtitle,
          slug: row.article.slug,
          categoryId: row.article.categoryId,
          categoryName: row.categoryName,
          categorySlug: row.categorySlug,
          excerpt: row.article.excerpt,
          content: row.article.content,
          coverImageUrl: row.article.coverImageUrl,
          status: row.article.status,
          isFeatured: row.article.isFeatured,
          isDemo: row.article.isDemo,
          wordCount: row.article.wordCount,
          readingTimeMinutes: row.article.readingTimeMinutes,
          readCount: currentReadCount,
          publishedAt: row.article.publishedAt,
          authorBio: row.authorBio,
          authorAvatarUrl: row.authorAvatarUrl,
        },
        isBookmarked,
        related,
      });
    } catch (error) {
      console.error('Failed to load article detail:', error);
      res.status(500).json({ error: 'Gagal memuat detail tulisan.' });
    }
  });

  app.get('/api/authors/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (Number.isNaN(id) || id <= 0) {
        res.status(404).json({ error: 'Profil penulis tidak ditemukan.' });
        return;
      }
      const authorRows = await db
        .select({
          id: profiles.id,
          displayName: profiles.displayName,
          penName: profiles.penName,
          bio: profiles.bio,
          avatarUrl: profiles.avatarUrl,
          createdAt: profiles.createdAt,
        })
        .from(profiles)
        .where(and(eq(profiles.id, id), eq(profiles.isActive, true)))
        .limit(1);

      const author = authorRows[0];
      if (!author) {
        res.status(404).json({ error: 'Profil penulis tidak ditemukan.' });
        return;
      }

      const publishedArticles = await db
        .select({
          id: articles.id,
          title: articles.title,
          subtitle: articles.subtitle,
          slug: articles.slug,
          authorDisplayName: articles.authorDisplayName,
          categoryName: categories.name,
          categorySlug: categories.slug,
          excerpt: articles.excerpt,
          coverImageUrl: articles.coverImageUrl,
          readingTimeMinutes: articles.readingTimeMinutes,
          publishedAt: articles.publishedAt,
          isDemo: articles.isDemo,
        })
        .from(articles)
        .innerJoin(categories, eq(articles.categoryId, categories.id))
        .where(and(eq(articles.authorId, id), eq(articles.status, 'PUBLISHED')))
        .orderBy(desc(articles.publishedAt));

      res.json({ author, articles: publishedArticles });
    } catch (error) {
      console.error('Failed to load public author profile:', error);
      res.status(500).json({ error: 'Gagal memuat profil penulis.' });
    }
  });

  app.get('/api/media/:id', async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const rows = await db
        .select()
        .from(mediaAssets)
        .where(eq(mediaAssets.id, id))
        .limit(1);
      const asset = rows[0];
      if (!asset) {
        res.status(404).send('Media not found');
        return;
      }
      const buf = Buffer.from(asset.dataBase64, 'base64');
      res.setHeader('Content-Type', asset.mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.send(buf);
    } catch (error) {
      console.error('Failed to serve media:', error);
      res.status(500).send('Error loading media');
    }
  });

  app.post('/api/contact', async (req, res) => {
    try {
      const name = String(req.body?.name ?? '').trim();
      const email = String(req.body?.email ?? '').trim();
      const subject = String(req.body?.subject ?? '').trim();
      const message = String(req.body?.message ?? '').trim();
      if (!name || !email || !subject || !message) {
        res.status(400).json({ error: 'Seluruh kolom formulir kontak wajib diisi.' });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Format alamat email tidak valid.' });
        return;
      }
      await db.insert(contactMessages).values({
        name: name.slice(0, 120),
        email: email.slice(0, 160),
        subject: subject.slice(0, 180),
        message: message.slice(0, 4000),
      });
      res.status(201).json({
        ok: true,
        message: 'Pesan Anda telah diterima dan tercatat untuk ditindaklanjuti redaksi ASKALA.',
      });
    } catch (error) {
      console.error('Failed to save contact message:', error);
      res.status(500).json({ error: 'Gagal mengirim pesan kontak.' });
    }
  });

  // ---------------------------------------------------------------------------
  // AUTH ROUTES
  // ---------------------------------------------------------------------------

  app.post('/api/auth/register', async (req, res) => {
    try {
      const displayName = String(req.body?.displayName ?? '').trim();
      const penName = String(req.body?.penName ?? '').trim();
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const password = String(req.body?.password ?? '');

      if (!displayName || displayName.length < 2 || displayName.length > 80) {
        res.status(400).json({ error: 'Nama lengkap minimal 2 dan maksimal 80 karakter.' });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Alamat email tidak valid.' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'Kata sandi minimal 8 karakter.' });
        return;
      }

      const existing = await db
        .select({ id: profiles.id })
        .from(profiles)
        .where(eq(profiles.email, email))
        .limit(1);

      if (existing.length > 0) {
        res.status(409).json({ error: 'Email tersebut sudah terdaftar. Silakan masuk.' });
        return;
      }

      const passwordHash = await hashPassword(password);
      const role = isConfiguredAdminEmail(email) ? 'ADMIN' : 'AUTHOR';
      const [created] = await db
        .insert(profiles)
        .values({
          email,
          passwordHash,
          displayName,
          penName: penName || displayName,
          role,
        })
        .returning();

      const token = createSessionToken(created.id);
      res.status(201).json({
        token,
        profile: serializeSafeProfile(created),
      });
    } catch (error) {
      console.error('Registration failed:', error);
      res.status(500).json({ error: 'Gagal mendaftarkan akun baru.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const password = String(req.body?.password ?? '');

      if (!email || !password) {
        res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
        return;
      }

      const rows = await db
        .select()
        .from(profiles)
        .where(eq(profiles.email, email))
        .limit(1);

      const user = rows[0];
      if (!user || !user.passwordHash) {
        res.status(401).json({ error: 'Email atau kata sandi tidak sesuai.' });
        return;
      }
      if (!user.isActive) {
        res.status(403).json({ error: 'Akun Anda sedang dinonaktifkan.' });
        return;
      }

      const valid = await verifyPassword(password, user.passwordHash);
      if (!valid) {
        res.status(401).json({ error: 'Email atau kata sandi tidak sesuai.' });
        return;
      }

      const token = createSessionToken(user.id);
      res.json({
        token,
        profile: serializeSafeProfile(user),
      });
    } catch (error) {
      console.error('Login failed:', error);
      res.status(500).json({ error: 'Gagal memproses permintaan masuk.' });
    }
  });

  app.post('/api/auth/google-sync', requireAuth, async (req: AuthRequest, res) => {
    res.json({ profile: serializeSafeProfile(req.profile!) });
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const [{ value: unreadNotifications }] = await db
        .select({ value: count() })
        .from(notifications)
        .where(
          and(eq(notifications.userId, req.profile!.id), eq(notifications.isRead, false)),
        );

      res.json({
        profile: serializeSafeProfile(req.profile!),
        unreadNotifications: Number(unreadNotifications),
      });
    } catch (error) {
      console.error('Failed to fetch current profile:', error);
      res.status(500).json({ error: 'Gagal memuat profil pengguna.' });
    }
  });

  app.patch('/api/auth/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const displayName = String(req.body?.displayName ?? req.profile!.displayName).trim();
      const penName = String(req.body?.penName ?? '').trim();
      const bio = String(req.body?.bio ?? '').trim();
      const avatarUrl = sanitizeSafeImageUrl(req.body?.avatarUrl);

      if (!displayName || displayName.length < 2 || displayName.length > 80) {
        res.status(400).json({ error: 'Nama tampilan harus antara 2 hingga 80 karakter.' });
        return;
      }
      if (penName.length > 80) {
        res.status(400).json({ error: 'Nama pena maksimal 80 karakter.' });
        return;
      }
      if (bio.length > 600) {
        res.status(400).json({ error: 'Biografi singkat maksimal 600 karakter.' });
        return;
      }

      const [updated] = await db
        .update(profiles)
        .set({
          displayName,
          penName: penName || null,
          bio,
          avatarUrl: req.body?.avatarUrl === null ? null : avatarUrl ?? req.profile!.avatarUrl,
        })
        .where(eq(profiles.id, req.profile!.id))
        .returning();

      res.json({ profile: serializeSafeProfile(updated) });
    } catch (error) {
      console.error('Failed to update profile:', error);
      res.status(500).json({ error: 'Gagal memperbarui profil penulis.' });
    }
  });

  app.post('/api/auth/forgot-password', async (req, res) => {
    try {
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Masukkan alamat email yang valid.' });
        return;
      }

      const rows = await db
        .select()
        .from(profiles)
        .where(eq(profiles.email, email))
        .limit(1);

      if (rows[0]) {
        const rawToken = crypto.randomBytes(32).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
        const expiresAt = new Date(Date.now() + 1000 * 60 * 30);
        await db.insert(passwordResets).values({
          userId: rows[0].id,
          tokenHash,
          expiresAt,
        });
      }

      res.json({
        ok: true,
        emailConfigured: false,
        message:
          'Permintaan reset kata sandi telah dicatat. Layanan pengiriman email otomatis (SMTP) belum dikonfigurasi pada server ini; silakan hubungi Admin Redaksi ASKALA untuk mendapatkan token reset atau masuk menggunakan Google.',
      });
    } catch (error) {
      console.error('Forgot password error:', error);
      res.status(500).json({ error: 'Gagal memproses permintaan reset kata sandi.' });
    }
  });

  app.post('/api/auth/reset-password', async (req, res) => {
    try {
      const token = String(req.body?.token ?? '').trim();
      const newPassword = String(req.body?.newPassword ?? '');
      if (!token) {
        res.status(400).json({ error: 'Token reset wajib diisi.' });
        return;
      }
      if (newPassword.length < 8) {
        res.status(400).json({ error: 'Kata sandi baru minimal 8 karakter.' });
        return;
      }

      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      const rows = await db
        .select()
        .from(passwordResets)
        .where(eq(passwordResets.tokenHash, tokenHash))
        .limit(1);

      const resetRecord = rows[0];
      if (!resetRecord || resetRecord.usedAt || resetRecord.expiresAt.getTime() < Date.now()) {
        res.status(400).json({ error: 'Token reset tidak valid atau telah kedaluwarsa.' });
        return;
      }

      const passwordHash = await hashPassword(newPassword);
      await db
        .update(profiles)
        .set({ passwordHash })
        .where(eq(profiles.id, resetRecord.userId));

      await db
        .update(passwordResets)
        .set({ usedAt: new Date() })
        .where(eq(passwordResets.id, resetRecord.id));

      res.json({ ok: true, message: 'Kata sandi berhasil diperbarui. Silakan masuk kembali.' });
    } catch (error) {
      console.error('Reset password error:', error);
      res.status(500).json({ error: 'Gagal mengatur ulang kata sandi.' });
    }
  });

  app.get('/api/auth/admin-bootstrap-status', async (_req, res) => {
    try {
      const [{ value: adminCount }] = await db
        .select({ value: count() })
        .from(profiles)
        .where(eq(profiles.role, 'ADMIN'));
      res.json({ hasAdmin: Number(adminCount) > 0 });
    } catch (error) {
      console.error('Admin bootstrap status failed:', error);
      res.status(500).json({ error: 'Gagal memeriksa status admin.' });
    }
  });

  app.post('/api/auth/claim-admin', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const [{ value: adminCount }] = await db
        .select({ value: count() })
        .from(profiles)
        .where(eq(profiles.role, 'ADMIN'));

      if (Number(adminCount) > 0) {
        res.status(403).json({
          error:
            'Akun admin sudah ditetapkan sebelumnya. Hubungi admin yang ada untuk perubahan peran.',
        });
        return;
      }

      if (req.profile) {
        const [promoted] = await db
          .update(profiles)
          .set({ role: 'ADMIN' })
          .where(eq(profiles.id, req.profile.id))
          .returning();
        res.json({ profile: serializeSafeProfile(promoted) });
        return;
      }

      const displayName = String(req.body?.displayName ?? '').trim();
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const password = String(req.body?.password ?? '');
      if (!displayName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
        res.status(400).json({
          error: 'Nama, email valid, dan kata sandi minimal 8 karakter wajib diisi untuk admin pertama.',
        });
        return;
      }

      const existing = await db
        .select()
        .from(profiles)
        .where(eq(profiles.email, email))
        .limit(1);

      if (existing[0]) {
        res.status(409).json({
          error: 'Email tersebut sudah terdaftar. Masuk terlebih dahulu lalu klaim akses admin.',
        });
        return;
      }

      const passwordHash = await hashPassword(password);
      const [created] = await db
        .insert(profiles)
        .values({
          email,
          passwordHash,
          displayName,
          penName: displayName,
          role: 'ADMIN',
        })
        .returning();

      const token = createSessionToken(created.id);
      res.status(201).json({ token, profile: serializeSafeProfile(created) });
    } catch (error) {
      console.error('Claim admin error:', error);
      res.status(500).json({ error: 'Gagal menetapkan akun admin pertama.' });
    }
  });

  // ---------------------------------------------------------------------------
  // MEDIA UPLOAD (VALIDATED TYPE & SIZE)
  // ---------------------------------------------------------------------------

  app.post('/api/upload', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dataUrl = String(req.body?.dataUrl ?? '');
      const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (!match) {
        res.status(400).json({
          error: 'Format gambar tidak didukung. Gunakan file JPG, PNG, atau WebP.',
        });
        return;
      }

      const mimeType = match[1];
      const base64Body = match[2];
      const buf = Buffer.from(base64Body, 'base64');
      const maxBytes = 2 * 1024 * 1024; // 2 MB

      if (buf.length === 0 || buf.length > maxBytes) {
        res.status(400).json({
          error: 'Ukuran gambar maksimal 2 MB.',
        });
        return;
      }

      if (!detectImageMagicBytes(buf, mimeType)) {
        res.status(400).json({
          error: 'Isi berkas tidak sesuai dengan format gambar yang dipilih.',
        });
        return;
      }

      const id = crypto.randomUUID();
      await db.insert(mediaAssets).values({
        id,
        ownerId: req.profile!.id,
        mimeType,
        sizeBytes: buf.length,
        dataBase64: base64Body,
      });

      res.status(201).json({ url: `/api/media/${id}`, sizeBytes: buf.length, mimeType });
    } catch (error) {
      console.error('Upload error:', error);
      res.status(500).json({ error: 'Gagal mengunggah gambar.' });
    }
  });

  // ---------------------------------------------------------------------------
  // AUTHOR DASHBOARD & MANUSCRIPT ROUTES
  // ---------------------------------------------------------------------------

  app.get('/api/author/articles', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await db
        .select({
          article: articles,
          categoryName: categories.name,
          categorySlug: categories.slug,
        })
        .from(articles)
        .innerJoin(categories, eq(articles.categoryId, categories.id))
        .where(eq(articles.authorId, req.profile!.id))
        .orderBy(desc(articles.updatedAt), desc(articles.id));

      const summary = {
        total: rows.length,
        draft: 0,
        pending: 0,
        inReview: 0,
        revisionRequested: 0,
        approved: 0,
        published: 0,
        rejected: 0,
        archived: 0,
      };

      const enriched = await Promise.all(
        rows.map(async (r) => {
          const st = r.article.status as ArticleStatus;
          if (st === 'DRAFT') summary.draft++;
          else if (st === 'PENDING') summary.pending++;
          else if (st === 'IN_REVIEW') summary.inReview++;
          else if (st === 'REVISION_REQUESTED') summary.revisionRequested++;
          else if (st === 'APPROVED') summary.approved++;
          else if (st === 'PUBLISHED') summary.published++;
          else if (st === 'REJECTED') summary.rejected++;
          else if (st === 'ARCHIVED') summary.archived++;

          const latestReviews = await db
            .select({
              id: editorialReviews.id,
              action: editorialReviews.action,
              feedback: editorialReviews.feedback,
              createdAt: editorialReviews.createdAt,
            })
            .from(editorialReviews)
            .where(eq(editorialReviews.articleId, r.article.id))
            .orderBy(desc(editorialReviews.createdAt))
            .limit(3);

          return {
            ...r.article,
            categoryName: r.categoryName,
            categorySlug: r.categorySlug,
            reviews: latestReviews,
          };
        }),
      );

      res.json({ articles: enriched, summary });
    } catch (error) {
      console.error('Failed to load author articles:', error);
      res.status(500).json({ error: 'Gagal memuat daftar tulisan Anda.' });
    }
  });

  app.get('/api/author/articles/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (Number.isNaN(id) || id <= 0) {
        res.status(404).json({ error: 'Naskah tidak ditemukan.' });
        return;
      }

      const rows = await db
        .select({
          article: articles,
          categoryName: categories.name,
        })
        .from(articles)
        .innerJoin(categories, eq(articles.categoryId, categories.id))
        .where(eq(articles.id, id))
        .limit(1);

      const row = rows[0];
      if (!row) {
        res.status(404).json({ error: 'Naskah tidak ditemukan.' });
        return;
      }

      if (row.article.authorId !== req.profile!.id && req.profile!.role !== 'ADMIN') {
        res.status(403).json({ error: 'Anda tidak memiliki akses ke naskah ini.' });
        return;
      }

      const reviews = await db
        .select({
          id: editorialReviews.id,
          action: editorialReviews.action,
          feedback: editorialReviews.feedback,
          createdAt: editorialReviews.createdAt,
        })
        .from(editorialReviews)
        .where(eq(editorialReviews.articleId, id))
        .orderBy(desc(editorialReviews.createdAt));

      const revisions = await db
        .select({
          id: articleRevisions.id,
          versionNumber: articleRevisions.versionNumber,
          title: articleRevisions.title,
          changeSummary: articleRevisions.changeSummary,
          createdAt: articleRevisions.createdAt,
        })
        .from(articleRevisions)
        .where(eq(articleRevisions.articleId, id))
        .orderBy(desc(articleRevisions.versionNumber));

      res.json({
        article: {
          ...row.article,
          categoryName: row.categoryName,
        },
        reviews,
        revisions,
      });
    } catch (error) {
      console.error('Failed to load author article detail:', error);
      res.status(500).json({ error: 'Gagal memuat detail naskah.' });
    }
  });

  app.post('/api/author/articles', requireAuth, async (req: AuthRequest, res) => {
    try {
      const isSubmit = Boolean(req.body?.submit);
      const title = String(req.body?.title ?? '').trim();
      const subtitle = String(req.body?.subtitle ?? '').trim() || null;
      const authorDisplayName = String(
        req.body?.authorDisplayName ?? (req.profile!.penName || req.profile!.displayName),
      ).trim();
      const categoryId = Number(req.body?.categoryId || 0);
      const excerpt = String(req.body?.excerpt ?? '').trim();
      const content = String(req.body?.content ?? '').trim();
      const coverImageUrl = sanitizeSafeImageUrl(req.body?.coverImageUrl);
      const originalityConfirmed = Boolean(req.body?.originalityConfirmed);
      const guidelinesAccepted = Boolean(req.body?.guidelinesAccepted);

      const validation = validateArticleInput({
        title,
        subtitle,
        authorDisplayName,
        categoryId,
        excerpt,
        content,
        coverImageUrl,
        originalityConfirmed,
        guidelinesAccepted,
        isSubmit,
      });

      if (!validation.valid) {
        res.status(400).json({
          error: 'Periksa kembali data naskah yang Anda kirimkan.',
          fieldErrors: validation.errors,
        });
        return;
      }

      const catRows = await db
        .select()
        .from(categories)
        .where(and(eq(categories.id, categoryId), eq(categories.isActive, true)))
        .limit(1);
      if (!catRows[0]) {
        res.status(400).json({ error: 'Kategori yang dipilih tidak tersedia atau nonaktif.' });
        return;
      }

      const slug = await generateUniqueSlug(title);
      const wordCount = calculateWordCount(content);
      const readingTimeMinutes = calculateReadingTimeMinutes(content);
      const status: ArticleStatus = isSubmit ? 'PENDING' : 'DRAFT';
      const now = new Date();

      const [created] = await db
        .insert(articles)
        .values({
          authorId: req.profile!.id,
          authorDisplayName,
          title,
          subtitle,
          slug,
          categoryId,
          excerpt: excerpt || content.slice(0, 180),
          content,
          coverImageUrl,
          status,
          originalityConfirmed,
          guidelinesAccepted,
          wordCount,
          readingTimeMinutes,
          submittedAt: isSubmit ? now : null,
          updatedAt: now,
        })
        .returning();

      await db.insert(articleRevisions).values({
        articleId: created.id,
        versionNumber: 1,
        title: created.title,
        content: created.content,
        changeSummary: isSubmit ? 'Dikirim untuk ditinjau redaksi' : 'Disimpan sebagai draf awal',
        changedBy: req.profile!.id,
      });

      if (isSubmit) {
        await db.insert(editorialReviews).values({
          articleId: created.id,
          reviewerId: req.profile!.id,
          action: 'SUBMITTED',
          feedback: 'Naskah diajukan penulis dan masuk antrean pemeriksaan admin.',
          adminNote: '',
        });

        await db.insert(notifications).values({
          userId: req.profile!.id,
          articleId: created.id,
          title: 'Naskah berhasil dikirim',
          message: `Tulisan "${created.title}" telah masuk antrean peninjauan admin dan belum tampil di halaman publik.`,
        });
      }

      res.status(201).json({ article: created });
    } catch (error) {
      console.error('Failed to create article:', error);
      res.status(500).json({ error: 'Gagal menyimpan tulisan.' });
    }
  });

  app.patch('/api/author/articles/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const existingRows = await db
        .select()
        .from(articles)
        .where(eq(articles.id, id))
        .limit(1);

      const existing = existingRows[0];
      if (!existing) {
        res.status(404).json({ error: 'Tulisan tidak ditemukan.' });
        return;
      }
      if (existing.authorId !== req.profile!.id) {
        res.status(403).json({ error: 'Anda hanya dapat mengubah naskah milik Anda sendiri.' });
        return;
      }

      const isSubmit = Boolean(req.body?.submit);
      const title = String(req.body?.title ?? existing.title).trim();
      const subtitle =
        req.body?.subtitle !== undefined
          ? String(req.body.subtitle ?? '').trim() || null
          : existing.subtitle;
      const authorDisplayName = String(
        req.body?.authorDisplayName ?? existing.authorDisplayName,
      ).trim();
      const categoryId = Number(req.body?.categoryId ?? existing.categoryId);
      const excerpt = String(req.body?.excerpt ?? existing.excerpt).trim();
      const content = String(req.body?.content ?? existing.content).trim();
      const coverImageUrl =
        req.body?.coverImageUrl !== undefined
          ? sanitizeSafeImageUrl(req.body.coverImageUrl)
          : existing.coverImageUrl;
      const originalityConfirmed =
        req.body?.originalityConfirmed !== undefined
          ? Boolean(req.body.originalityConfirmed)
          : existing.originalityConfirmed;
      const guidelinesAccepted =
        req.body?.guidelinesAccepted !== undefined
          ? Boolean(req.body.guidelinesAccepted)
          : existing.guidelinesAccepted;

      const validation = validateArticleInput({
        title,
        subtitle,
        authorDisplayName,
        categoryId,
        excerpt,
        content,
        coverImageUrl,
        originalityConfirmed,
        guidelinesAccepted,
        isSubmit: isSubmit || existing.status === 'PUBLISHED',
      });

      if (!validation.valid) {
        res.status(400).json({
          error: 'Periksa kembali data naskah Anda.',
          fieldErrors: validation.errors,
        });
        return;
      }

      // If article is already PUBLISHED, queue proposed edit in pendingUpdateJson so live public version stays intact until Admin approves!
      if (existing.status === 'PUBLISHED') {
        const pendingPayload = {
          title,
          subtitle,
          authorDisplayName,
          categoryId,
          excerpt,
          content,
          coverImageUrl,
          submittedAt: new Date().toISOString(),
        };

        const [updated] = await db
          .update(articles)
          .set({
            pendingUpdateJson: JSON.stringify(pendingPayload),
            updatedAt: new Date(),
          })
          .where(eq(articles.id, id))
          .returning();

        await db.insert(editorialReviews).values({
          articleId: id,
          reviewerId: req.profile!.id,
          action: 'UPDATE_SUBMITTED',
          feedback:
            'Penulis mengajukan pembaruan pada tulisan yang sudah terbit. Menunggu peninjauan admin sebelum menggantikan versi publik.',
          adminNote: '',
        });

        await db.insert(notifications).values({
          userId: req.profile!.id,
          articleId: id,
          title: 'Pembaruan naskah menunggu peninjauan',
          message: `Usulan perubahan pada tulisan "${existing.title}" menunggu persetujuan admin sebelum menggantikan versi publik.`,
        });

        res.json({ article: updated, queuedPublishedUpdate: true });
        return;
      }

      if (existing.status !== 'DRAFT' && existing.status !== 'REVISION_REQUESTED') {
        res.status(400).json({
          error: `Naskah dengan status "${STATUS_LABELS_ID[existing.status as ArticleStatus] ?? existing.status}" tidak dapat diubah langsung oleh penulis.`,
        });
        return;
      }

      const targetStatus: ArticleStatus = isSubmit ? 'PENDING' : (existing.status as ArticleStatus);
      const slug =
        title !== existing.title
          ? await generateUniqueSlug(title, existing.id)
          : existing.slug;
      const wordCount = calculateWordCount(content);
      const readingTimeMinutes = calculateReadingTimeMinutes(content);
      const now = new Date();

      const [updated] = await db
        .update(articles)
        .set({
          title,
          subtitle,
          slug,
          authorDisplayName,
          categoryId,
          excerpt: excerpt || content.slice(0, 180),
          content,
          coverImageUrl,
          status: targetStatus,
          originalityConfirmed,
          guidelinesAccepted,
          wordCount,
          readingTimeMinutes,
          submittedAt: isSubmit ? now : existing.submittedAt,
          updatedAt: now,
        })
        .where(eq(articles.id, id))
        .returning();

      const [{ value: maxVer }] = await db
        .select({ value: count() })
        .from(articleRevisions)
        .where(eq(articleRevisions.articleId, id));

      await db.insert(articleRevisions).values({
        articleId: id,
        versionNumber: Number(maxVer) + 1,
        title: updated.title,
        content: updated.content,
        changeSummary: isSubmit
          ? existing.status === 'REVISION_REQUESTED'
            ? 'Mengirim ulang hasil revisi ke antrean moderasi'
            : 'Mengirim draf ke antrean moderasi'
          : 'Memperbarui draf tulisan',
        changedBy: req.profile!.id,
      });

      if (isSubmit) {
        await db.insert(editorialReviews).values({
          articleId: id,
          reviewerId: req.profile!.id,
          action: 'SUBMITTED',
          feedback:
            existing.status === 'REVISION_REQUESTED'
              ? 'Penulis mengirim ulang naskah hasil revisi.'
              : 'Penulis mengirim naskah untuk ditinjau.',
          adminNote: '',
        });

        await db.insert(notifications).values({
          userId: req.profile!.id,
          articleId: id,
          title:
            existing.status === 'REVISION_REQUESTED'
              ? 'Revisi berhasil dikirim ulang'
              : 'Naskah berhasil dikirim',
          message: `Tulisan "${updated.title}" telah masuk antrean pemeriksaan admin.`,
        });
      }

      res.json({ article: updated });
    } catch (error) {
      console.error('Failed to update article:', error);
      res.status(500).json({ error: 'Gagal memperbarui naskah.' });
    }
  });

  app.delete('/api/author/articles/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const rows = await db.select().from(articles).where(eq(articles.id, id)).limit(1);
      const article = rows[0];
      if (!article) {
        res.status(404).json({ error: 'Naskah tidak ditemukan.' });
        return;
      }
      if (article.authorId !== req.profile!.id) {
        res.status(403).json({ error: 'Anda tidak berwenang menghapus naskah ini.' });
        return;
      }
      if (article.status !== 'DRAFT') {
        res.status(400).json({
          error: 'Hanya naskah berstatus Draf yang dapat dihapus oleh penulis.',
        });
        return;
      }
      await db.delete(articles).where(eq(articles.id, id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to delete draft:', error);
      res.status(500).json({ error: 'Gagal menghapus draf.' });
    }
  });

  app.get('/api/author/notifications', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await db
        .select()
        .from(notifications)
        .where(eq(notifications.userId, req.profile!.id))
        .orderBy(desc(notifications.createdAt))
        .limit(50);
      res.json({ notifications: rows });
    } catch (error) {
      console.error('Failed to load notifications:', error);
      res.status(500).json({ error: 'Gagal memuat notifikasi.' });
    }
  });

  app.patch('/api/author/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(and(eq(notifications.id, id), eq(notifications.userId, req.profile!.id)));
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to mark notification read:', error);
      res.status(500).json({ error: 'Gagal menandai notifikasi.' });
    }
  });

  app.post('/api/author/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
    try {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(eq(notifications.userId, req.profile!.id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to mark all notifications read:', error);
      res.status(500).json({ error: 'Gagal menandai semua notifikasi.' });
    }
  });

  app.get('/api/author/bookmarks', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await db
        .select({
          bookmarkId: bookmarks.id,
          savedAt: bookmarks.createdAt,
          id: articles.id,
          title: articles.title,
          slug: articles.slug,
          authorDisplayName: articles.authorDisplayName,
          categoryName: categories.name,
          excerpt: articles.excerpt,
          readingTimeMinutes: articles.readingTimeMinutes,
          publishedAt: articles.publishedAt,
        })
        .from(bookmarks)
        .innerJoin(articles, eq(bookmarks.articleId, articles.id))
        .innerJoin(categories, eq(articles.categoryId, categories.id))
        .where(
          and(eq(bookmarks.userId, req.profile!.id), eq(articles.status, 'PUBLISHED')),
        )
        .orderBy(desc(bookmarks.createdAt));
      res.json({ bookmarks: rows });
    } catch (error) {
      console.error('Failed to fetch bookmarks:', error);
      res.status(500).json({ error: 'Gagal memuat daftar simpanan.' });
    }
  });

  app.post('/api/bookmarks/:articleId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const articleId = Number(req.params.articleId);
      const art = await db
        .select({ id: articles.id, status: articles.status })
        .from(articles)
        .where(eq(articles.id, articleId))
        .limit(1);
      if (!art[0] || art[0].status !== 'PUBLISHED') {
        res.status(404).json({ error: 'Tulisan publik tidak ditemukan.' });
        return;
      }

      const existing = await db
        .select()
        .from(bookmarks)
        .where(
          and(eq(bookmarks.userId, req.profile!.id), eq(bookmarks.articleId, articleId)),
        )
        .limit(1);

      if (existing[0]) {
        await db.delete(bookmarks).where(eq(bookmarks.id, existing[0].id));
        res.json({ bookmarked: false });
        return;
      }

      await db.insert(bookmarks).values({
        userId: req.profile!.id,
        articleId,
      });
      res.json({ bookmarked: true });
    } catch (error) {
      console.error('Failed to toggle bookmark:', error);
      res.status(500).json({ error: 'Gagal memperbarui bookmark.' });
    }
  });

  // ---------------------------------------------------------------------------
  // ADMIN MODERATION & MANAGEMENT ROUTES
  // ---------------------------------------------------------------------------

  app.get('/api/admin/overview', requireAdmin, async (_req: AuthRequest, res) => {
    try {
      const statusCounts = await db
        .select({
          status: articles.status,
          total: count(),
        })
        .from(articles)
        .groupBy(articles.status);

      const countMap = new Map(statusCounts.map((s) => [s.status, Number(s.total)]));
      const totalArticles = statusCounts.reduce((acc, s) => acc + Number(s.total), 0);

      const [{ value: totalUsers }] = await db.select({ value: count() }).from(profiles);
      const [{ value: pendingUpdateCount }] = await db
        .select({ value: count() })
        .from(articles)
        .where(sql`${articles.pendingUpdateJson} IS NOT NULL`);

      const recentActivity = await db
        .select({
          id: editorialReviews.id,
          articleId: editorialReviews.articleId,
          articleTitle: articles.title,
          action: editorialReviews.action,
          feedback: editorialReviews.feedback,
          reviewerName: profiles.displayName,
          createdAt: editorialReviews.createdAt,
        })
        .from(editorialReviews)
        .innerJoin(articles, eq(editorialReviews.articleId, articles.id))
        .innerJoin(profiles, eq(editorialReviews.reviewerId, profiles.id))
        .orderBy(desc(editorialReviews.createdAt))
        .limit(12);

      res.json({
        stats: {
          totalArticles,
          pending: countMap.get('PENDING') ?? 0,
          inReview: countMap.get('IN_REVIEW') ?? 0,
          revisionRequested: countMap.get('REVISION_REQUESTED') ?? 0,
          approved: countMap.get('APPROVED') ?? 0,
          published: countMap.get('PUBLISHED') ?? 0,
          rejected: countMap.get('REJECTED') ?? 0,
          archived: countMap.get('ARCHIVED') ?? 0,
          pendingUpdates: Number(pendingUpdateCount),
          totalUsers: Number(totalUsers),
        },
        recentActivity,
      });
    } catch (error) {
      console.error('Admin overview failed:', error);
      res.status(500).json({ error: 'Gagal memuat ringkasan redaksi.' });
    }
  });

  app.get('/api/admin/articles', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const queueOnly = req.query.queue === '1';

      const conditions = [];
      if (queueOnly) {
        const queueCond = or(
          eq(articles.status, 'PENDING'),
          eq(articles.status, 'IN_REVIEW'),
          eq(articles.status, 'APPROVED'),
          sql`${articles.pendingUpdateJson} IS NOT NULL`,
        );
        if (queueCond) conditions.push(queueCond);
      } else if (status && status !== 'ALL') {
        conditions.push(eq(articles.status, status));
      } else {
        // By default, admin sees all submitted/moderated articles (excluding private unsubmitted DRAFTs unless filtered explicitly)
        conditions.push(ne(articles.status, 'DRAFT'));
      }

      if (search) {
        const pattern = `%${search}%`;
        const searchCond = or(
          ilike(articles.title, pattern),
          ilike(articles.authorDisplayName, pattern),
          ilike(profiles.email, pattern),
        );
        if (searchCond) conditions.push(searchCond);
      }

      const rows = await db
        .select({
          article: articles,
          categoryName: categories.name,
          authorEmail: profiles.email,
          authorName: profiles.displayName,
        })
        .from(articles)
        .innerJoin(categories, eq(articles.categoryId, categories.id))
        .innerJoin(profiles, eq(articles.authorId, profiles.id))
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(articles.updatedAt), desc(articles.id))
        .limit(100);

      res.json({
        articles: rows.map((r) => ({
          ...r.article,
          hasPendingUpdate: Boolean(r.article.pendingUpdateJson),
          categoryName: r.categoryName,
          authorEmail: r.authorEmail,
          authorName: r.authorName,
        })),
      });
    } catch (error) {
      console.error('Admin articles fetch failed:', error);
      res.status(500).json({ error: 'Gagal memuat daftar naskah.' });
    }
  });

  app.get('/api/admin/articles/:id', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const rows = await db
        .select({
          article: articles,
          categoryName: categories.name,
          authorEmail: profiles.email,
          authorDisplayNameProfile: profiles.displayName,
          authorPenName: profiles.penName,
          authorBio: profiles.bio,
        })
        .from(articles)
        .innerJoin(categories, eq(articles.categoryId, categories.id))
        .innerJoin(profiles, eq(articles.authorId, profiles.id))
        .where(eq(articles.id, id))
        .limit(1);

      const row = rows[0];
      if (!row) {
        res.status(404).json({ error: 'Naskah tidak ditemukan.' });
        return;
      }

      const reviews = await db
        .select({
          id: editorialReviews.id,
          action: editorialReviews.action,
          feedback: editorialReviews.feedback,
          adminNote: editorialReviews.adminNote,
          reviewerName: profiles.displayName,
          createdAt: editorialReviews.createdAt,
        })
        .from(editorialReviews)
        .innerJoin(profiles, eq(editorialReviews.reviewerId, profiles.id))
        .where(eq(editorialReviews.articleId, id))
        .orderBy(desc(editorialReviews.createdAt));

      const revisions = await db
        .select({
          id: articleRevisions.id,
          versionNumber: articleRevisions.versionNumber,
          title: articleRevisions.title,
          content: articleRevisions.content,
          changeSummary: articleRevisions.changeSummary,
          changedByName: profiles.displayName,
          createdAt: articleRevisions.createdAt,
        })
        .from(articleRevisions)
        .innerJoin(profiles, eq(articleRevisions.changedBy, profiles.id))
        .where(eq(articleRevisions.articleId, id))
        .orderBy(desc(articleRevisions.versionNumber));

      let pendingUpdate = null;
      if (row.article.pendingUpdateJson) {
        try {
          pendingUpdate = JSON.parse(row.article.pendingUpdateJson);
        } catch {
          pendingUpdate = null;
        }
      }

      res.json({
        article: {
          ...row.article,
          categoryName: row.categoryName,
          authorEmail: row.authorEmail,
          authorBio: row.authorBio,
          pendingUpdate,
        },
        reviews,
        revisions,
      });
    } catch (error) {
      console.error('Admin article detail failed:', error);
      res.status(500).json({ error: 'Gagal memuat detail naskah untuk moderasi.' });
    }
  });

  app.post('/api/admin/articles/:id/moderate', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const rows = await db.select().from(articles).where(eq(articles.id, id)).limit(1);
      const article = rows[0];
      if (!article) {
        res.status(404).json({ error: 'Naskah tidak ditemukan.' });
        return;
      }

      const action = String(req.body?.action ?? '').trim();
      const feedback = String(req.body?.feedback ?? '').trim();
      const adminNote = String(req.body?.adminNote ?? '').trim();
      const isFeatured =
        req.body?.isFeatured !== undefined ? Boolean(req.body.isFeatured) : article.isFeatured;

      if (action === 'APPROVE_PENDING_UPDATE') {
        if (!article.pendingUpdateJson) {
          res.status(400).json({ error: 'Tidak ada usulan pembaruan yang menunggu.' });
          return;
        }
        const proposed = JSON.parse(article.pendingUpdateJson) as {
          title: string;
          subtitle: string | null;
          authorDisplayName: string;
          categoryId: number;
          excerpt: string;
          content: string;
          coverImageUrl: string | null;
        };
        const slug =
          proposed.title !== article.title
            ? await generateUniqueSlug(proposed.title, article.id)
            : article.slug;
        const wordCount = calculateWordCount(proposed.content);
        const readingTimeMinutes = calculateReadingTimeMinutes(proposed.content);

        const [updated] = await db
          .update(articles)
          .set({
            title: proposed.title,
            subtitle: proposed.subtitle,
            slug,
            authorDisplayName: proposed.authorDisplayName,
            categoryId: proposed.categoryId,
            excerpt: proposed.excerpt,
            content: proposed.content,
            coverImageUrl: proposed.coverImageUrl,
            wordCount,
            readingTimeMinutes,
            pendingUpdateJson: null,
            updatedAt: new Date(),
          })
          .where(eq(articles.id, id))
          .returning();

        const [{ value: maxVer }] = await db
          .select({ value: count() })
          .from(articleRevisions)
          .where(eq(articleRevisions.articleId, id));

        await db.insert(articleRevisions).values({
          articleId: id,
          versionNumber: Number(maxVer) + 1,
          title: updated.title,
          content: updated.content,
          changeSummary: 'Pembaruan naskah disetujui admin dan menggantikan versi publik',
          changedBy: req.profile!.id,
        });

        await db.insert(editorialReviews).values({
          articleId: id,
          reviewerId: req.profile!.id,
          action: 'UPDATE_APPROVED',
          feedback: feedback || 'Pembaruan tulisan telah disetujui dan diperbarui di halaman publik.',
          adminNote,
        });

        await db.insert(notifications).values({
          userId: article.authorId,
          articleId: id,
          title: 'Pembaruan tulisan diterbitkan',
          message: `Perubahan pada tulisan "${updated.title}" telah disetujui redaksi dan tampil di halaman publik.`,
        });

        res.json({ article: updated });
        return;
      }

      if (action === 'REJECT_PENDING_UPDATE') {
        const [updated] = await db
          .update(articles)
          .set({ pendingUpdateJson: null, updatedAt: new Date() })
          .where(eq(articles.id, id))
          .returning();

        await db.insert(editorialReviews).values({
          articleId: id,
          reviewerId: req.profile!.id,
          action: 'UPDATE_REJECTED',
          feedback: feedback || 'Usulan pembaruan tidak disetujui; versi publik sebelumnya dipertahankan.',
          adminNote,
        });

        await db.insert(notifications).values({
          userId: article.authorId,
          articleId: id,
          title: 'Usulan pembaruan ditolak',
          message: `Pembaruan untuk "${article.title}" belum dapat diterapkan. Catatan: ${feedback || 'Versi publik sebelumnya dipertahankan.'}`,
        });

        res.json({ article: updated });
        return;
      }

      if (action === 'ADMIN_EDITED') {
        const editedTitle = String(req.body?.editedTitle ?? article.title).trim();
        const editedSubtitle =
          req.body?.editedSubtitle !== undefined
            ? String(req.body.editedSubtitle ?? '').trim() || null
            : article.subtitle;
        const editedExcerpt = String(req.body?.editedExcerpt ?? article.excerpt).trim();
        const editedContent = String(req.body?.editedContent ?? article.content).trim();
        const editedCategoryId = Number(req.body?.editedCategoryId ?? article.categoryId);

        if (!editedTitle || !editedContent) {
          res.status(400).json({ error: 'Judul dan isi naskah tidak boleh kosong.' });
          return;
        }

        const wordCount = calculateWordCount(editedContent);
        const readingTimeMinutes = calculateReadingTimeMinutes(editedContent);

        const [updated] = await db
          .update(articles)
          .set({
            title: editedTitle,
            subtitle: editedSubtitle,
            excerpt: editedExcerpt,
            content: editedContent,
            categoryId: editedCategoryId,
            isFeatured,
            wordCount,
            readingTimeMinutes,
            updatedAt: new Date(),
          })
          .where(eq(articles.id, id))
          .returning();

        const [{ value: maxVer }] = await db
          .select({ value: count() })
          .from(articleRevisions)
          .where(eq(articleRevisions.articleId, id));

        await db.insert(articleRevisions).values({
          articleId: id,
          versionNumber: Number(maxVer) + 1,
          title: updated.title,
          content: updated.content,
          changeSummary: feedback || 'Penyuntingan teknis / format oleh admin redaksi',
          changedBy: req.profile!.id,
        });

        await db.insert(editorialReviews).values({
          articleId: id,
          reviewerId: req.profile!.id,
          action: 'ADMIN_EDITED',
          feedback: feedback || 'Admin melakukan penyuntingan teknis/format.',
          adminNote,
        });

        res.json({ article: updated });
        return;
      }

      if (action === 'TOGGLE_FEATURED') {
        const [updated] = await db
          .update(articles)
          .set({ isFeatured: !article.isFeatured, updatedAt: new Date() })
          .where(eq(articles.id, id))
          .returning();
        res.json({ article: updated });
        return;
      }

      // Standard status transition
      const targetStatus = action as ArticleStatus;
      if (!canTransitionStatus(article.status as ArticleStatus, targetStatus, 'ADMIN')) {
        res.status(400).json({
          error: `Transisi status dari "${STATUS_LABELS_ID[article.status as ArticleStatus]}" ke "${STATUS_LABELS_ID[targetStatus] ?? targetStatus}" tidak diizinkan.`,
        });
        return;
      }

      if (targetStatus === 'REVISION_REQUESTED' && !feedback) {
        res.status(400).json({
          error: 'Catatan atau saran perbaikan wajib diisi saat meminta revisi.',
        });
        return;
      }

      if (targetStatus === 'REJECTED' && !feedback) {
        res.status(400).json({
          error: 'Alasan penolakan wajib diisi agar penulis mengetahui pertimbangan redaksi.',
        });
        return;
      }

      const now = new Date();
      const [updated] = await db
        .update(articles)
        .set({
          status: targetStatus,
          isFeatured,
          publishedAt:
            targetStatus === 'PUBLISHED' ? article.publishedAt ?? now : article.publishedAt,
          updatedAt: now,
        })
        .where(eq(articles.id, id))
        .returning();

      await db.insert(editorialReviews).values({
        articleId: id,
        reviewerId: req.profile!.id,
        action: targetStatus,
        feedback,
        adminNote,
      });

      const notifMap: Partial<Record<ArticleStatus, { title: string; message: string }>> = {
        IN_REVIEW: {
          title: 'Tulisan sedang ditinjau',
          message: `Naskah "${article.title}" mulai diperiksa oleh redaksi ASKALA.`,
        },
        REVISION_REQUESTED: {
          title: 'Permintaan revisi naskah',
          message: `Redaksi meminta perbaikan pada "${article.title}": ${feedback}`,
        },
        APPROVED: {
          title: 'Naskah disetujui redaksi',
          message: `Tulisan "${article.title}" telah disetujui dan dijadwalkan untuk diterbitkan oleh admin.`,
        },
        PUBLISHED: {
          title: 'Tulisan Anda telah diterbitkan!',
          message: `Selamat! Tulisan "${article.title}" kini sudah terbit dan dapat dibaca publik di ASKALA.`,
        },
        REJECTED: {
          title: 'Keputusan redaksi atas naskah',
          message: `Naskah "${article.title}" belum dapat diterbitkan. Alasan: ${feedback}`,
        },
        ARCHIVED: {
          title: 'Tulisan diarsipkan',
          message: `Tulisan "${article.title}" telah dipindahkan ke arsip redaksi.`,
        },
      };

      const notif = notifMap[targetStatus];
      if (notif) {
        await db.insert(notifications).values({
          userId: article.authorId,
          articleId: id,
          title: notif.title,
          message: notif.message,
        });
      }

      res.json({ article: updated });
    } catch (error) {
      console.error('Admin moderation failed:', error);
      res.status(500).json({ error: 'Gagal memproses tindakan moderasi.' });
    }
  });

  app.delete('/api/admin/articles/:id', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const existing = await db.select().from(articles).where(eq(articles.id, id)).limit(1);
      if (!existing[0]) {
        res.status(404).json({ error: 'Naskah tidak ditemukan.' });
        return;
      }
      await db.delete(articles).where(eq(articles.id, id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Admin delete article failed:', error);
      res.status(500).json({ error: 'Gagal menghapus tulisan.' });
    }
  });

  app.get('/api/admin/categories', requireAdmin, async (_req, res) => {
    try {
      const rows = await db
        .select()
        .from(categories)
        .orderBy(asc(categories.sortOrder), asc(categories.name));
      res.json({ categories: rows });
    } catch (error) {
      console.error('Admin categories failed:', error);
      res.status(500).json({ error: 'Gagal memuat kategori.' });
    }
  });

  app.post('/api/admin/categories', requireAdmin, async (req, res) => {
    try {
      const name = String(req.body?.name ?? '').trim();
      const description = String(req.body?.description ?? '').trim();
      if (!name || name.length > 50) {
        res.status(400).json({ error: 'Nama kategori wajib diisi (maks 50 karakter).' });
        return;
      }
      const slug = slugifyTitle(name);
      const [created] = await db
        .insert(categories)
        .values({ name, slug, description, isActive: true, sortOrder: 99 })
        .returning();
      res.status(201).json({ category: created });
    } catch (error) {
      console.error('Create category failed:', error);
      res.status(400).json({ error: 'Kategori dengan nama tersebut sudah ada atau tidak valid.' });
    }
  });

  app.patch('/api/admin/categories/:id', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const existingRows = await db
        .select()
        .from(categories)
        .where(eq(categories.id, id))
        .limit(1);
      const existing = existingRows[0];
      if (!existing) {
        res.status(404).json({ error: 'Kategori tidak ditemukan.' });
        return;
      }

      const name = String(req.body?.name ?? existing.name).trim();
      const description = String(req.body?.description ?? existing.description).trim();
      const isActive =
        req.body?.isActive !== undefined ? Boolean(req.body.isActive) : existing.isActive;
      const slug = name !== existing.name ? slugifyTitle(name) : existing.slug;

      const [updated] = await db
        .update(categories)
        .set({ name, slug, description, isActive })
        .where(eq(categories.id, id))
        .returning();
      res.json({ category: updated });
    } catch (error) {
      console.error('Update category failed:', error);
      res.status(400).json({ error: 'Gagal memperbarui kategori.' });
    }
  });

  app.get('/api/admin/users', requireAdmin, async (_req, res) => {
    try {
      const userRows = await db
        .select({
          id: profiles.id,
          email: profiles.email,
          displayName: profiles.displayName,
          penName: profiles.penName,
          role: profiles.role,
          isActive: profiles.isActive,
          createdAt: profiles.createdAt,
        })
        .from(profiles)
        .orderBy(desc(profiles.createdAt));

      const counts = await db
        .select({ authorId: articles.authorId, total: count() })
        .from(articles)
        .groupBy(articles.authorId);
      const countMap = new Map(counts.map((c) => [c.authorId, Number(c.total)]));

      res.json({
        users: userRows.map((u) => ({
          ...u,
          articleCount: countMap.get(u.id) ?? 0,
        })),
      });
    } catch (error) {
      console.error('Admin users failed:', error);
      res.status(500).json({ error: 'Gagal memuat daftar pengguna.' });
    }
  });

  app.patch('/api/admin/users/:id', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (id === req.profile!.id && (req.body?.role === 'AUTHOR' || req.body?.isActive === false)) {
        res.status(400).json({
          error: 'Anda tidak dapat mencabut hak admin atau menonaktifkan akun Anda sendiri.',
        });
        return;
      }

      const existingRows = await db.select().from(profiles).where(eq(profiles.id, id)).limit(1);
      if (!existingRows[0]) {
        res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
        return;
      }

      const role =
        req.body?.role === 'ADMIN' || req.body?.role === 'AUTHOR'
          ? req.body.role
          : existingRows[0].role;
      const isActive =
        req.body?.isActive !== undefined ? Boolean(req.body.isActive) : existingRows[0].isActive;

      const [updated] = await db
        .update(profiles)
        .set({ role, isActive })
        .where(eq(profiles.id, id))
        .returning();

      res.json({ user: serializeSafeProfile(updated) });
    } catch (error) {
      console.error('Update user failed:', error);
      res.status(500).json({ error: 'Gagal memperbarui pengguna.' });
    }
  });

  app.post('/api/admin/users/:id/reset-token', requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const rows = await db.select().from(profiles).where(eq(profiles.id, id)).limit(1);
      if (!rows[0]) {
        res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
        return;
      }
      const rawToken = crypto.randomBytes(24).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const expiresAt = new Date(Date.now() + 1000 * 60 * 60);
      await db.insert(passwordResets).values({
        userId: id,
        tokenHash,
        expiresAt,
      });
      res.json({
        token: rawToken,
        expiresAt: expiresAt.toISOString(),
      });
    } catch (error) {
      console.error('Generate admin reset token failed:', error);
      res.status(500).json({ error: 'Gagal membuat token reset kata sandi.' });
    }
  });

  app.patch('/api/admin/settings', requireAdmin, async (req, res) => {
    try {
      const allowedKeys = [
        'site_name',
        'tagline',
        'alt_tagline',
        'submissions_open',
        'editorial_notice',
        'contact_email',
      ];
      for (const key of allowedKeys) {
        if (req.body?.[key] !== undefined) {
          const val = String(req.body[key]).trim().slice(0, 500);
          await db
            .insert(siteSettings)
            .values({ key, value: val, updatedAt: new Date() })
            .onConflictDoUpdate({
              target: siteSettings.key,
              set: { value: val, updatedAt: new Date() },
            });
        }
      }
      const rows = await db.select().from(siteSettings);
      const map: Record<string, string> = {};
      for (const row of rows) map[row.key] = row.value;
      res.json({ settings: map });
    } catch (error) {
      console.error('Update site settings failed:', error);
      res.status(500).json({ error: 'Gagal menyimpan pengaturan situs.' });
    }
  });

  // ---------------------------------------------------------------------------
  // VITE / STATIC SERVING
  // ---------------------------------------------------------------------------

  const isProd = process.env['NODE_ENV'] === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ASKALA server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server error:', err);
  process.exit(1);
});
