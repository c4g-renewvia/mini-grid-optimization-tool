// app/api/minigrids/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import type { Prisma } from '../../../../prisma/generated/prisma/client';
import { saveMiniGridSchema } from '@/lib/api/schemas';
import { parseBody } from '@/lib/api/validation';
import { logger } from '@/lib/logger';

const MAX_SAVED_RUNS = 10;

export async function POST(req: NextRequest) {
  const session = await auth();

  if (!session?.user?.id) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const userId = session.user.id;

  const parsed = await parseBody(req, saveMiniGridSchema);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  try {
    // Serializable so concurrent saves can't both pass the limit check
    const run = await prisma.$transaction(
      async (tx) => {
        const currentCount = await tx.miniGridRun.count({ where: { userId } });
        if (currentCount >= MAX_SAVED_RUNS) return null;

        return tx.miniGridRun.create({
          data: {
            userId,
            name: body.name || null,
            fileName: body.fileName || null,
            miniGridNodes: body.miniGridNodes as Prisma.InputJsonValue,
            miniGridEdges: body.miniGridEdges as Prisma.InputJsonValue,
            costBreakdown: body.costBreakdown as Prisma.InputJsonValue,
            poleCost: body.poleCost,
            lowVoltageCost: body.lowVoltageCost,
            highVoltageCost: body.highVoltageCost,
            lengthConstraints: body.lengthConstraints ?? undefined,
          },
        });
      },
      { isolationLevel: 'Serializable' }
    );

    if (!run) {
      return NextResponse.json(
        {
          error: `Save limit reached (maximum ${MAX_SAVED_RUNS} mini-grids per user). Please delete an existing one first.`,
        },
        { status: 403 }
      );
    }

    return NextResponse.json({ success: true, id: run.id });
  } catch (err) {
    logger.error('[POST /api/minigrids]', err);
    return NextResponse.json(
      { error: 'Failed to save mini-grid' },
      { status: 500 }
    );
  }
}

export async function GET() {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const runs = await prisma.miniGridRun.findMany({
      where: {
        userId: session.user.id,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return NextResponse.json(runs);
  } catch (err) {
    logger.error('[GET /api/minigrids]', err);
    return NextResponse.json(
      { error: 'Failed to fetch saved runs' },
      { status: 500 }
    );
  }
}
