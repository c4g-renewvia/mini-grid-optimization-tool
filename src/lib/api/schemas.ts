import { z } from 'zod';

const MAX_NODES = 5000;
const money = z.number().finite().nonnegative();
const lengthLimits = z.object({
  poleToPoleMaxLength: money,
  poleToTerminalMaxLength: money,
  poleToTerminalMinLength: money,
});

export const saveMiniGridSchema = z.object({
  name: z.string().trim().max(120).nullish(),
  fileName: z.string().max(260).nullish(),
  miniGridNodes: z.array(z.record(z.string(), z.unknown())).max(MAX_NODES),
  miniGridEdges: z.array(z.record(z.string(), z.unknown())).max(MAX_NODES * 2),
  costBreakdown: z.record(z.string(), z.unknown()),
  poleCost: money,
  lowVoltageCost: money,
  highVoltageCost: money,
  lengthConstraints: z
    .object({ low: lengthLimits, high: lengthLimits })
    .nullish(),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().pipe(z.email()),
});

export const adminUpdateUserSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().max(120).nullish(),
  email: z.string().trim().toLowerCase().pipe(z.email()).optional(),
  role: z.enum(['ADMIN', 'STAFF']).nullish(),
});
