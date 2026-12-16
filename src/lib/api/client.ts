export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Parsed error body, for callers that need extra fields. */
    readonly data: Record<string, unknown> = {}
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  cache?: RequestCache;
  /** Used when the server's error response carries no message. */
  fallbackError?: string;
}

/**
 * Typed JSON request. Throws ApiError carrying the server's `detail`/`error`
 * message when the response is not ok.
 */
export async function apiRequest<T>(
  url: string,
  { method = 'GET', body, headers, cache, fallbackError }: RequestOptions = {}
): Promise<T> {
  const res = await fetch(url, {
    method,
    cache,
    headers: {
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const serverMessage = [data.detail, data.error].find(
      (m): m is string => typeof m === 'string' && m.length > 0
    );
    throw new ApiError(
      serverMessage || fallbackError || `Request failed (${res.status})`,
      res.status,
      data
    );
  }

  return (await res.json()) as T;
}
