import { getPublicEnv, getServerEnv } from './env.ts';

export class SupabaseError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'SupabaseError';
    this.status = status;
    this.code = code;
  }
}

export interface FilterOptions {
  columns?: string;
  eq?: Record<string, string | number | boolean>;
  neq?: Record<string, string | number | boolean>;
  in?: Record<string, ReadonlyArray<string | number>>;
  gt?: Record<string, string | number>;
  gte?: Record<string, string | number>;
  lt?: Record<string, string | number>;
  lte?: Record<string, string | number>;
  is?: Record<string, null | boolean>;
  or?: string;
  order?: string;
  limit?: number;
  offset?: number;
}

export interface UpsertOptions {
  onConflict: string;
  returning?: boolean;
}

export interface SupabaseClient {
  select<T>(table: string, options?: FilterOptions): Promise<T[]>;
  selectSingle<T>(table: string, options?: FilterOptions): Promise<T | null>;
  insert<T>(
    table: string,
    rows: Record<string, unknown> | Record<string, unknown>[],
    options?: { returning?: boolean }
  ): Promise<T[]>;
  update<T>(
    table: string,
    values: Record<string, unknown>,
    options: FilterOptions
  ): Promise<T[]>;
  upsert<T>(
    table: string,
    rows: Record<string, unknown> | Record<string, unknown>[],
    options: UpsertOptions
  ): Promise<T[]>;
  delete<T>(table: string, options: FilterOptions): Promise<T[]>;
  rpc<T>(fnName: string, args?: Record<string, unknown>): Promise<T>;
}

export interface AuthUser {
  id: string;
  email?: string;
}

export interface AuthSessionResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: AuthUser;
}

function getBaseUrl(envOverrides?: Record<string, string | undefined>): string {
  const url = getPublicEnv('PUBLIC_SUPABASE_URL', envOverrides);
  if (!url) {
    throw new Error('Missing PUBLIC_SUPABASE_URL');
  }
  return url.replace(/\/+$/, '');
}

function getAnonKey(envOverrides?: Record<string, string | undefined>): string {
  const key = getPublicEnv('PUBLIC_SUPABASE_ANON_KEY', envOverrides);
  if (!key) {
    throw new Error('Missing PUBLIC_SUPABASE_ANON_KEY');
  }
  return key;
}

export function hasServiceRoleKey(
  envOverrides?: Record<string, string | undefined>
): boolean {
  return Boolean(getServerEnv('SUPABASE_SERVICE_ROLE_KEY', envOverrides));
}

function buildFilterParams(options: FilterOptions | undefined, includeSelect: boolean): URLSearchParams {
  const params = new URLSearchParams();
  if (includeSelect) {
    params.set('select', options?.columns ?? '*');
  }
  if (!options) return params;

  const appendMap = (op: string, record?: Record<string, string | number | boolean>) => {
    if (!record) return;
    for (const [col, val] of Object.entries(record)) {
      params.append(col, `${op}.${String(val)}`);
    }
  };

  appendMap('eq', options.eq);
  appendMap('neq', options.neq);
  appendMap('gt', options.gt);
  appendMap('gte', options.gte);
  appendMap('lt', options.lt);
  appendMap('lte', options.lte);

  if (options.in) {
    for (const [col, vals] of Object.entries(options.in)) {
      if (vals.length === 0) {
        params.append(col, 'in.()');
      } else {
        const formatted = vals.map((raw) => {
          const v = String(raw);
          if (/[,\s()"\\]/.test(v)) {
            return `"${v.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
          }
          return v;
        });
        params.append(col, `in.(${formatted.join(',')})`);
      }
    }
  }

  if (options.is) {
    for (const [col, val] of Object.entries(options.is)) {
      params.append(col, `is.${val === null ? 'null' : String(val)}`);
    }
  }

  if (options.or) {
    params.set('or', options.or);
  }
  if (options.order) {
    params.set('order', options.order);
  }
  if (options.limit !== undefined) {
    params.set('limit', String(options.limit));
  }
  if (options.offset !== undefined) {
    params.set('offset', String(options.offset));
  }

  return params;
}

async function parseErrorResponse(res: Response): Promise<SupabaseError> {
  let code: string | undefined;
  let safeMessage = `Supabase request failed (${res.status})`;
  try {
    const body = (await res.json()) as Record<string, unknown>;
    if (typeof body.code === 'string') code = body.code;
    if (typeof body.message === 'string') {
      safeMessage = body.message;
    } else if (typeof body.error_description === 'string') {
      safeMessage = body.error_description;
    } else if (typeof body.msg === 'string') {
      safeMessage = body.msg;
    }
  } catch {
    // Keep generic status message
  }
  return new SupabaseError(res.status, safeMessage, code);
}

function createRestClient(
  baseUrl: string,
  apiKey: string,
  bearerToken: string
): SupabaseClient {
  const defaultHeaders = (extra?: Record<string, string>): HeadersInit => ({
    apikey: apiKey,
    Authorization: `Bearer ${bearerToken}`,
    'Content-Type': 'application/json',
    ...extra,
  });

  async function requestJson<T>(
    path: string,
    init: RequestInit
  ): Promise<T> {
    const res = await fetch(`${baseUrl}/rest/v1/${path}`, {
      ...init,
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      throw await parseErrorResponse(res);
    }
    if (res.status === 204) {
      return [] as unknown as T;
    }
    const text = await res.text();
    if (!text) {
      return [] as unknown as T;
    }
    return JSON.parse(text) as T;
  }

  return {
    async select<T>(table: string, options?: FilterOptions): Promise<T[]> {
      const qs = buildFilterParams(options, true).toString();
      return requestJson<T[]>(`${table}?${qs}`, {
        method: 'GET',
        headers: defaultHeaders(),
      });
    },

    async selectSingle<T>(table: string, options?: FilterOptions): Promise<T | null> {
      const rows = await this.select<T>(table, { ...options, limit: 1 });
      return rows[0] ?? null;
    },

    async insert<T>(
      table: string,
      rows: Record<string, unknown> | Record<string, unknown>[],
      options?: { returning?: boolean }
    ): Promise<T[]> {
      const returning = options?.returning ?? true;
      return requestJson<T[]>(table, {
        method: 'POST',
        headers: defaultHeaders({
          Prefer: returning ? 'return=representation' : 'return=minimal',
        }),
        body: JSON.stringify(rows),
      });
    },

    async update<T>(
      table: string,
      values: Record<string, unknown>,
      options: FilterOptions
    ): Promise<T[]> {
      const qs = buildFilterParams(options, false).toString();
      return requestJson<T[]>(`${table}?${qs}`, {
        method: 'PATCH',
        headers: defaultHeaders({
          Prefer: 'return=representation',
        }),
        body: JSON.stringify(values),
      });
    },

    async upsert<T>(
      table: string,
      rows: Record<string, unknown> | Record<string, unknown>[],
      options: UpsertOptions
    ): Promise<T[]> {
      const returning = options.returning ?? true;
      const params = new URLSearchParams({ on_conflict: options.onConflict });
      return requestJson<T[]>(`${table}?${params.toString()}`, {
        method: 'POST',
        headers: defaultHeaders({
          Prefer: returning
            ? 'resolution=merge-duplicates,return=representation'
            : 'resolution=merge-duplicates,return=minimal',
        }),
        body: JSON.stringify(rows),
      });
    },

    async delete<T>(table: string, options: FilterOptions): Promise<T[]> {
      const qs = buildFilterParams(options, false).toString();
      return requestJson<T[]>(`${table}?${qs}`, {
        method: 'DELETE',
        headers: defaultHeaders({
          Prefer: 'return=representation',
        }),
      });
    },

    async rpc<T>(fnName: string, args: Record<string, unknown> = {}): Promise<T> {
      return requestJson<T>(`rpc/${encodeURIComponent(fnName)}`, {
        method: 'POST',
        headers: defaultHeaders(),
        body: JSON.stringify(args),
      });
    },
  };
}

export function getAnonClient(
  envOverrides?: Record<string, string | undefined>
): SupabaseClient {
  const baseUrl = getBaseUrl(envOverrides);
  const anonKey = getAnonKey(envOverrides);
  return createRestClient(baseUrl, anonKey, anonKey);
}

export function getServiceClient(
  envOverrides?: Record<string, string | undefined>
): SupabaseClient {
  const baseUrl = getBaseUrl(envOverrides);
  const serviceKey = getServerEnv('SUPABASE_SERVICE_ROLE_KEY', envOverrides);
  if (!serviceKey) {
    throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY');
  }
  return createRestClient(baseUrl, serviceKey, serviceKey);
}

export function getUserClient(
  accessToken: string,
  envOverrides?: Record<string, string | undefined>
): SupabaseClient {
  const baseUrl = getBaseUrl(envOverrides);
  const anonKey = getAnonKey(envOverrides);
  return createRestClient(baseUrl, anonKey, accessToken);
}

interface GoTrueTokenPayload {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  user?: {
    id?: string;
    email?: string;
  };
}

function mapAuthSession(payload: GoTrueTokenPayload): AuthSessionResponse {
  if (!payload.access_token || !payload.refresh_token || !payload.user?.id) {
    throw new SupabaseError(401, 'Invalid auth session payload');
  }
  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token,
    expiresIn: typeof payload.expires_in === 'number' ? payload.expires_in : 3600,
    user: {
      id: payload.user.id,
      email: payload.user.email,
    },
  };
}

export async function signInWithPassword(
  email: string,
  password: string,
  envOverrides?: Record<string, string | undefined>
): Promise<AuthSessionResponse> {
  const baseUrl = getBaseUrl(envOverrides);
  const anonKey = getAnonKey(envOverrides);

  const res = await fetch(`${baseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: anonKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  const payload = (await res.json()) as GoTrueTokenPayload;
  return mapAuthSession(payload);
}

export async function refreshAccessToken(
  refreshToken: string,
  envOverrides?: Record<string, string | undefined>
): Promise<AuthSessionResponse> {
  const baseUrl = getBaseUrl(envOverrides);
  const anonKey = getAnonKey(envOverrides);

  const res = await fetch(`${baseUrl}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: {
      apikey: anonKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ refresh_token: refreshToken }),
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  const payload = (await res.json()) as GoTrueTokenPayload;
  return mapAuthSession(payload);
}

export async function getAuthUser(
  accessToken: string,
  envOverrides?: Record<string, string | undefined>
): Promise<AuthUser | null> {
  const baseUrl = getBaseUrl(envOverrides);
  const anonKey = getAnonKey(envOverrides);

  const res = await fetch(`${baseUrl}/auth/v1/user`, {
    method: 'GET',
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${accessToken}`,
    },
    signal: AbortSignal.timeout(8000),
  });

  if (res.status === 401 || res.status === 403) {
    return null;
  }
  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  const user = (await res.json()) as { id?: string; email?: string };
  if (!user.id) return null;
  return { id: user.id, email: user.email };
}
