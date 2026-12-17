// The only place that talks HTTP (SYSTEM_ARCHITECTURE §5). Same-origin: the host proxies /api to the backend.
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly requestId?: string,
    readonly fields?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type ErrorBody = {
  error?: { code?: string; message?: string; requestId?: string; fields?: Record<string, string[]> };
};

async function exchange<T>(path: string, init: RequestInit): Promise<{ body: T; res: Response }> {
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, { credentials: 'same-origin', ...init });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    // Never include the request (it may carry a one-time token) in the error.
    throw new ApiError(
      0,
      'network_error',
      'Could not reach the server. Check your connection and try again.',
    );
  }
  const body: unknown = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const e = (body as ErrorBody | null)?.error;
    throw new ApiError(
      res.status,
      e?.code ?? 'http_error',
      e?.message ?? `The server answered with an error (${res.status}).`,
      e?.requestId ?? res.headers.get('X-Request-Id') ?? undefined,
      e?.fields,
    );
  }
  return { body: body as T, res };
}

const request = <T>(path: string, init: RequestInit) => exchange<T>(path, init).then((r) => r.body);

export function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  return request<T>(path, { headers: { Accept: 'application/json' }, signal });
}

/**
 * GET that also returns the server's clock (the `Date` header, whole seconds), so times from the server
 * (session expiry) can be compared with the server's "now" even when this computer's clock is off.
 */
export async function apiGetTimed<T>(path: string, signal?: AbortSignal) {
  const { body, res } = await exchange<T>(path, { headers: { Accept: 'application/json' }, signal });
  const date = Date.parse(res.headers.get('Date') ?? '');
  return { body, serverTime: Number.isNaN(date) ? null : date };
}

/** State-changing request. Sends the session's CSRF token (SECURITY_ARCHITECTURE, TD-09) when there is one. */
export function apiSend<T>(
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
  csrfToken?: string | null,
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
  return request<T>(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export function apiUpload<T>(path:string,body:FormData,csrf:string|null){
 const headers:Record<string,string>={Accept:'application/json'};
 if(csrf)headers['X-CSRF-Token']=csrf;
 return request<T>(path,{method:'POST',headers,body});
}
