import type { MiniGridNode } from '@/types/minigrid';

const CENTER_LAT = 33.77728650419152;
const CENTER_LNG = -84.39617097270636;
const LAT_RANGE = 0.001;

/** One source followed by `count - 1` terminals scattered around a fixed center. */
export function generateTestNodes(
  count: number,
  random: () => number = Math.random
): MiniGridNode[] {
  const lngRange = LAT_RANGE / Math.cos((CENTER_LAT * Math.PI) / 180);
  const nodes: MiniGridNode[] = [];
  const maxAttempts = count * 10;
  let attempts = 0;

  while (nodes.length < count && attempts < maxAttempts) {
    const latOffset = (random() - 0.5) * LAT_RANGE * 2;
    const lngOffset = (random() - 0.5) * lngRange * 2;

    const lat = parseFloat((CENTER_LAT + latOffset).toFixed(8));
    const lng = parseFloat((CENTER_LNG + lngOffset).toFixed(8));

    const isDuplicate = nodes.some(
      (point) =>
        Math.abs(point.lat - lat) < 0.0001 && Math.abs(point.lng - lng) < 0.0001
    );

    if (!isDuplicate) {
      const isSource = nodes.length === 0;
      nodes.push({
        index: nodes.length,
        name: isSource
          ? 'Source 01'
          : `Terminal ${String(nodes.length).padStart(2, '0')}`,
        lat,
        lng,
        type: isSource ? 'source' : 'terminal',
      });
    }
    attempts++;
  }

  if (nodes.length < count) {
    throw new Error(`Could not generate ${count} unique markers.`);
  }

  return nodes;
}
