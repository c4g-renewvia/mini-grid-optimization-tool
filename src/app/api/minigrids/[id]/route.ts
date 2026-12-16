// app/api/minigrids/[id]/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> } // ← note: Promise<{ id: string }>
) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const params = await context.params;
  const runId = params.id;

  // Safety guard (now safe)
  if (!runId) {
    logger.error('DELETE called without valid ID. URL was:', req.url);
    return NextResponse.json(
      { error: 'Missing or invalid mini-grid ID' },
      { status: 400 }
    );
  }

  try {
    const run = await prisma.miniGridRun.findUnique({
      where: { id: runId },
      select: { userId: true },
    });

    if (!run) {
      return NextResponse.json(
        { error: 'Mini-grid not found' },
        { status: 404 }
      );
    }

    if (run.userId !== session.user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await prisma.miniGridRun.delete({
      where: { id: runId },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error('[DELETE /api/minigrids/[id]]', err);
    return NextResponse.json(
      { error: 'Failed to delete mini-grid' },
      { status: 500 }
    );
  }
}
