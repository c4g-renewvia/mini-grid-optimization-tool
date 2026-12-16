import type { MiniGridNode } from '@/types/minigrid';

type NamedNodeType = 'source' | 'terminal' | 'pole';

export function getNextNameForType(
  nodes: MiniGridNode[],
  type: NamedNodeType
): string {
  const existingNumbers = nodes
    .filter((p) => p.type === type)
    .map((p) => {
      const match = p.name.match(/(\d+)$/);
      return match ? parseInt(match[1], 10) : 0;
    });

  // Unnumbered names (e.g. "Power Source") still count toward the sequence
  const maxNumber = Math.max(0, existingNumbers.length, ...existingNumbers);

  const typeLabel = type.charAt(0).toUpperCase() + type.slice(1);
  return `${typeLabel} ${String(maxNumber + 1).padStart(2, '0')}`;
}
