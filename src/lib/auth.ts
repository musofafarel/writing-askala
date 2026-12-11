import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { profiles } from '../db/schema.ts';
import { adminAuth } from './firebase-admin.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env['SESSION_SECRET'] || EPHEMERAL_SECRET;
}

const DEFAULT_ADMIN_EMAIL = 'musofafarel@gmail.com';

export function isConfiguredAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  if (normalized === DEFAULT_ADMIN_EMAIL) return true;
  const envAdmins = (process.env['ADMIN_EMAILS'] || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return envAdmins.includes(normalized);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return `${salt}:${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

interface SessionPayload {
  uid: number;
  exp: number;
}

export function createSessionToken(profileId: number): string {
  const payload: SessionPayload = {
    uid: profileId,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `askala_v1.${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token.startsWith('askala_v1.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.uid || !parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export type ProfileRecord = typeof profiles.$inferSelect;

export interface AuthRequest extends Request {
  profile?: ProfileRecord;
}

export async function resolveProfileFromToken(token: string): Promise<ProfileRecord | null> {
  const sessionPayload = verifySessionToken(token);
  if (sessionPayload) {
    const rows = await db
      .select()
      .from(profiles)
      .where(eq(profiles.id, sessionPayload.uid))
      .limit(1);
    return rows[0] ?? null;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email ?? '').trim().toLowerCase();
    if (!email) return null;
    const displayName = decoded.name || email.split('@')[0] || 'Penulis ASKALA';
    const existingByUid = await db
      .select()
      .from(profiles)
      .where(eq(profiles.firebaseUid, decoded.uid))
      .limit(1);
    if (existingByUid[0]) {
      return existingByUid[0];
    }

    const existingByEmail = await db
      .select()
      .from(profiles)
      .where(eq(profiles.email, email))
      .limit(1);

    if (existingByEmail[0]) {
      const updated = await db
        .update(profiles)
        .set({
          firebaseUid: decoded.uid,
          avatarUrl: existingByEmail[0].avatarUrl || decoded.picture || null,
          role:
            existingByEmail[0].role === 'ADMIN' || isConfiguredAdminEmail(email)
              ? 'ADMIN'
              : 'AUTHOR',
        })
        .where(eq(profiles.id, existingByEmail[0].id))
        .returning();
      return updated[0] ?? null;
    }

    const inserted = await db
      .insert(profiles)
      .values({
        firebaseUid: decoded.uid,
        email,
        displayName,
        penName: displayName,
        avatarUrl: decoded.picture || null,
        role: isConfiguredAdminEmail(email) ? 'ADMIN' : 'AUTHOR',
      })
      .onConflictDoUpdate({
        target: profiles.email,
        set: { firebaseUid: decoded.uid },
      })
      .returning();
    return inserted[0] ?? null;
  } catch {
    return null;
  }
}

export async function optionalAuth(
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      const profile = await resolveProfileFromToken(token);
      if (profile && profile.isActive) {
        req.profile = profile;
      }
    }
  }
  next();
}

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Silakan masuk terlebih dahulu untuk melanjutkan.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Token sesi tidak ditemukan.' });
    return;
  }
  try {
    const profile = await resolveProfileFromToken(token);
    if (!profile) {
      res.status(401).json({ error: 'Sesi Anda tidak valid atau telah berakhir.' });
      return;
    }
    if (!profile.isActive) {
      res.status(403).json({ error: 'Akun Anda sedang dinonaktifkan oleh pengelola ASKALA.' });
      return;
    }
    req.profile = profile;
    next();
  } catch (error) {
    console.error('Auth verification error:', error);
    res.status(401).json({ error: 'Gagal memverifikasi sesi pengguna.' });
  }
}

export async function requireAdmin(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  await requireAuth(req, res, async () => {
    if (!req.profile || req.profile.role !== 'ADMIN') {
      res.status(403).json({ error: 'Akses ditolak. Halaman ini khusus untuk Admin Redaksi ASKALA.' });
      return;
    }
    next();
  });
}

export function serializeSafeProfile(profile: ProfileRecord) {
  return {
    id: profile.id,
    email: profile.email,
    displayName: profile.displayName,
    penName: profile.penName,
    bio: profile.bio,
    avatarUrl: profile.avatarUrl,
    role: profile.role,
    isActive: profile.isActive,
    createdAt: profile.createdAt,
  };
}
