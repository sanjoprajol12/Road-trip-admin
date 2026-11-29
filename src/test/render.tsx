import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';

/** Renders `element` at `path` with a fresh query client; other paths show their name, to assert navigation. */
export function renderAt(path: string, element: ReactNode, initialEntries: string[] = [path]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      { path, element },
      { path: '*', element: <p>at:other</p> },
      { path: '/', element: <p>at:overview</p> },
      { path: '/sign-in', element: <p>at:sign-in</p> },
    ],
    { initialEntries },
  );
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { client, router };
}

export const json = (status: number, body: unknown) =>
  new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

type Handler = (body: unknown, init: RequestInit) => Response;
/** A fetch stand-in answering by "METHOD /path"; records every call. Unknown calls fail the test. */
export function mockApi(routes: Record<string, Handler | Handler[]>) {
  const calls: { key: string; body: unknown; init: RequestInit }[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init = {}) => {
    const url = typeof input === 'string' ? input : (input as Request).url;
    const key = `${init.method ?? 'GET'} ${url.replace('/api/v1', '')}`;
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ key, body, init });
    const h = routes[key];
    const handler = Array.isArray(h) ? h.shift() : h;
    if (!handler) throw new Error(`unexpected request ${key}`);
    return handler(body, init);
  });
  return calls;
}

export const err = (status: number, code: string, extra: object = {}) =>
  json(status, { error: { code, message: code, requestId: 'req-1', ...extra } });
