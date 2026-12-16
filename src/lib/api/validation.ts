import { NextResponse } from 'next/server';
import type { z } from 'zod';

export type ParseResult<T> =
  | { ok: true; data: T }
  | { ok: false; response: NextResponse };

/** Parses and validates a JSON request body; failures become a 400 response. */
export async function parseBody<S extends z.ZodType>(
  req: Request,
  schema: S
): Promise<ParseResult<z.infer<S>>> {
  const invalid = (error: string) => ({
    ok: false as const,
    response: NextResponse.json({ error }, { status: 400 }),
  });

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return invalid('Request body must be valid JSON');
  }

  const result = schema.safeParse(raw);
  if (!result.success) {
    const issue = result.error.issues[0];
    const path = issue.path.join('.');
    return invalid(path ? `${path}: ${issue.message}` : issue.message);
  }
  return { ok: true, data: result.data };
}
