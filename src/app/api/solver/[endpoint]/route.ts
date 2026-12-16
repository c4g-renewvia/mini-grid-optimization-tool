import { NextResponse } from 'next/server';
import { env } from '@/lib/env';
import { clientIp, createRateLimiter } from '@/lib/rateLimit';
import { logger } from '@/lib/logger';

const MAX_BODY_BYTES = 10 * 1024 * 1024;
const checkRate = createRateLimiter(30, 60_000);

const methods = new Map([
  ['solvers', 'GET'],
  ['solve', 'POST'],
  ['local_optimization', 'POST'],
]);

type RouteContext = { params: Promise<{ endpoint: string }> };

async function proxy(request: Request, { params }: RouteContext) {
  const { endpoint } = await params;
  const method = methods.get(endpoint);
  if (!method) {
    return NextResponse.json(
      { detail: 'Unknown solver endpoint' },
      { status: 404 }
    );
  }
  if (request.method !== method) {
    return NextResponse.json(
      { detail: 'Method not allowed' },
      { status: 405, headers: { Allow: method } }
    );
  }

  const rate = checkRate(clientIp(request));
  if (!rate.allowed) {
    return NextResponse.json(
      { detail: 'Too many solver requests. Please wait and try again.' },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSeconds) },
      }
    );
  }

  const declaredLength = Number(request.headers.get('content-length') ?? 0);
  if (declaredLength > MAX_BODY_BYTES) {
    return NextResponse.json(
      { detail: 'Request body is too large' },
      { status: 413 }
    );
  }

  const backendUrl =
    env.backendUrl ||
    (!env.isProduction || env.isOffline ? 'http://localhost:8000' : '');

  if (!backendUrl) {
    logger.error('BACKEND_URL is not configured for the solver API.');
    return NextResponse.json(
      {
        detail:
          'Solver backend is not configured. Set BACKEND_URL on the server.',
      },
      { status: 503 }
    );
  }

  const invalidBackend = (reason: unknown) => {
    logger.error('Invalid solver BACKEND_URL:', reason);
    return NextResponse.json(
      { detail: 'Solver backend configuration is invalid.' },
      { status: 503 }
    );
  };

  let url: URL;
  try {
    url = new URL(`${backendUrl.replace(/\/+$/, '')}/${endpoint}`);
  } catch (error) {
    return invalidBackend(error);
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    return invalidBackend('BACKEND_URL must use HTTP or HTTPS.');
  }
  url.search = new URL(request.url).search;

  const body = method === 'POST' ? await request.text() : undefined;
  if (body && Buffer.byteLength(body) > MAX_BODY_BYTES) {
    return NextResponse.json(
      { detail: 'Request body is too large' },
      { status: 413 }
    );
  }

  try {
    const response = await fetch(url, {
      method,
      headers: method === 'POST' ? { 'Content-Type': 'application/json' } : {},
      body,
      cache: 'no-store',
      signal: request.signal,
      redirect: 'error',
    });

    return new Response(response.body, {
      status: response.status,
      headers: {
        'Content-Type':
          response.headers.get('Content-Type') || 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    logger.error('Solver backend request failed:', error);
    return NextResponse.json(
      { detail: 'Could not reach the solver backend. Please try again later.' },
      { status: 502 }
    );
  }
}

export { proxy as GET, proxy as POST };
