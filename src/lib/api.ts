import { auth } from './firebase';

export class ApiError extends Error {
  status: number;
  quotaExceeded: boolean;
  lockedUntil?: number;
  attemptsRemaining?: number;

  constructor(
    message: string,
    status: number,
    extra?: { quotaExceeded?: boolean; lockedUntil?: number; attemptsRemaining?: number }
  ) {
    super(message);
    this.status = status;
    this.quotaExceeded = Boolean(extra?.quotaExceeded);
    this.lockedUntil = extra?.lockedUntil;
    this.attemptsRemaining = extra?.attemptsRemaining;
  }
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    requireAuth?: boolean;
    extraHeaders?: Record<string, string>;
  } = {}
): Promise<T> {
  const { method = 'GET', body, requireAuth = true, extraHeaders = {} } = options;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...extraHeaders,
  };

  if (requireAuth && auth.currentUser) {
    const token = await auth.currentUser.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }

  const resp = await fetch(path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await resp.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text || 'Unexpected server response.' };
  }

  if (!resp.ok) {
    throw new ApiError(String(data.error || `Request failed (${resp.status})`), resp.status, {
      quotaExceeded: Boolean(data.quotaExceeded),
      lockedUntil: typeof data.lockedUntil === 'number' ? data.lockedUntil : undefined,
      attemptsRemaining:
        typeof data.attemptsRemaining === 'number' ? data.attemptsRemaining : undefined,
    });
  }

  return data as T;
}
