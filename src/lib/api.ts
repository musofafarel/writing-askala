import { auth } from './firebase.ts';

let memorySessionToken: string | null = null;

export function setMemorySessionToken(token: string | null): void {
  memorySessionToken = token;
}

export function getMemorySessionToken(): string | null {
  return memorySessionToken;
}

export async function getActiveAuthToken(): Promise<string | null> {
  if (memorySessionToken) {
    return memorySessionToken;
  }
  await auth.authStateReady();
  const firebaseUser = auth.currentUser;
  if (firebaseUser) {
    return firebaseUser.getIdToken();
  }
  return null;
}

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;

  constructor(message: string, status: number, fieldErrors?: Record<string, string>) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { requireAuth?: boolean } = {},
): Promise<T> {
  const { requireAuth = false, ...fetchOptions } = options;
  const headers = new Headers(fetchOptions.headers);

  const token = await getActiveAuthToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  } else if (requireAuth) {
    throw new ApiError('Silakan masuk terlebih dahulu.', 401);
  }

  if (typeof fetchOptions.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...fetchOptions,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : { error: await response.text() };

  if (!response.ok) {
    throw new ApiError(
      data?.error || 'Terjadi kesalahan saat memproses permintaan.',
      response.status,
      data?.fieldErrors,
    );
  }

  return data as T;
}
