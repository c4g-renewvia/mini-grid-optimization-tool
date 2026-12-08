import { insertPolesForOverlongEdges } from './poleInsertion';
import type { PoleInsertionInput } from './poleInsertion';
import { removeRedundantPoles } from './poleRemoval';

/**
 * Reconciles auto-inserted poles after a node was moved: collapses chains that
 * became shorter, then splits edges that became too long.
 */
export function adjustPolesAfterMove(input: PoleInsertionInput) {
  const removal = removeRedundantPoles(input);
  const insertion = insertPolesForOverlongEdges({
    ...input,
    nodes: removal.nodes,
    edges: removal.edges,
  });

  return {
    nodes: insertion.nodes,
    edges: insertion.edges,
    changed:
      removal.removedPoleNames.length > 0 || insertion.insertedPoles.length > 0,
  };
}
