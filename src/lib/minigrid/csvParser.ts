import type { MiniGridNode } from '@/types/minigrid';

/**
 * Turns parsed CSV rows (headers already trimmed/lower-cased) into nodes.
 * Rows without valid coordinates are skipped; repeated names get a numeric suffix.
 */
export function parseCsvRows(rows: Record<string, string>[]): MiniGridNode[] {
  let counter = 0;
  const nameCounter = new Map<string, number>();
  const nodes: MiniGridNode[] = [];

  rows.forEach((row) => {
    const rawName = (row.name?.trim() || 'Unnamed').trim();
    const typeStr = row.type?.trim() || 'terminal';
    const lat = parseFloat(row.latitude || row.lat || '');
    const lng = parseFloat(row.longitude || row.lng || '');

    if (isNaN(lat) || isNaN(lng)) return;

    let name = rawName;
    const seen = nameCounter.get(rawName);
    if (seen !== undefined) {
      nameCounter.set(rawName, seen + 1);
      name = `${rawName} ${seen + 1}`;
    } else {
      nameCounter.set(rawName, 1);
    }

    nodes.push({
      index: Number(row.index?.trim()) || counter++,
      name,
      lat,
      lng,
      type: typeStr.toLowerCase() as MiniGridNode['type'],
    });
  });

  return nodes;
}
