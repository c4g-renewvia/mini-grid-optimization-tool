import type {
  CostBreakdown,
  MiniGridEdge,
  MiniGridNode,
} from '@/types/minigrid';
import { createEmptyCostBreakdown } from './costBreakdown';
import { logger } from '@/lib/logger';

export interface ParsedKml {
  nodes: MiniGridNode[];
  edges: MiniGridEdge[];
  costBreakdown: CostBreakdown;
}

const NODE_TYPES = ['source', 'terminal', 'pole', 'info', 'pme'] as const;

const sanitizeKml = (raw: string): string =>
  raw
    // Fix common malformed gx payloads seen in field exports.
    .replace(/<\s*gx:drawOrder[^<]*<\/\s*gx:drawOrder\s*>/gi, '')
    .replace(/<\s*gx:altitudeMode[^<]*<\/\s*gx:altitudeMode\s*>/gi, '')
    // Remove remaining gx namespaced tags (open/close/self-closing).
    .replace(/<\s*\/?\s*gx:[^>]*>/gi, '');

const toNumber = (text: string) =>
  parseFloat(text.replace(/[^0-9.]/g, '')) || 0;

function parseSummary(descText: string, costBreakdown: CostBreakdown) {
  descText
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l)
    .forEach((line) => {
      if (line.startsWith('Grand Total:')) {
        costBreakdown.grandTotal = toNumber(line.split(':')[1]);
      } else if (line.startsWith('Wire:')) {
        costBreakdown.wireCost = toNumber(line.split(':')[1]);
      } else if (line.startsWith('Low:')) {
        const parts = line.split('→');
        if (parts[0]) costBreakdown.lowVoltageMeters = toNumber(parts[0]);
        if (parts[1]) costBreakdown.lowWireCost = toNumber(parts[1]);
      } else if (line.startsWith('High:')) {
        const parts = line.split('→');
        if (parts[0]) costBreakdown.highVoltageMeters = toNumber(parts[0]);
        if (parts[1]) costBreakdown.highWireCost = toNumber(parts[1]);
      } else if (line.startsWith('Poles:')) {
        const parts = line.split(':')[1].split('×');
        if (parts[0]) costBreakdown.poleCount = parseInt(parts[0].trim()) || 0;
        if (parts[1]) costBreakdown.usedPoleCost = toNumber(parts[1]);
        costBreakdown.poleCost =
          costBreakdown.poleCount * (costBreakdown.usedPoleCost || 0);
      } else if (line.startsWith('Nodes:')) {
        costBreakdown.pointCount =
          parseInt(line.split(':')[1].split('•')[0].trim()) || 0;
      }
    });

  // Per-unit costs are recovered so editing the costs later starts from the saved values
  if (costBreakdown.lowVoltageMeters > 0) {
    costBreakdown.usedLowCostPerMeter =
      costBreakdown.lowWireCost / costBreakdown.lowVoltageMeters;
  }
  if (costBreakdown.highVoltageMeters > 0) {
    costBreakdown.usedHighCostPerMeter =
      costBreakdown.highWireCost / costBreakdown.highVoltageMeters;
  }
}

function parseNode(
  pointEl: Element,
  name: string,
  folderName: string,
  descText: string
): MiniGridNode | null {
  const coordsText =
    pointEl.getElementsByTagName('coordinates')[0]?.textContent?.trim() || '';
  if (!coordsText) return null;

  const [lngStr, latStr] = coordsText.split(',');
  const lng = parseFloat(lngStr);
  const lat = parseFloat(latStr);
  if (isNaN(lat) || isNaN(lng)) return null;

  let type: MiniGridNode['type'] = 'terminal';
  let index = -1;

  descText
    .split(/\n+/)
    .map((l) => l.trim())
    .forEach((l) => {
      if (l.startsWith('Type:')) {
        const parsedType = l.split(':')[1].trim().toLowerCase();
        const match = NODE_TYPES.find((t) => t === parsedType);
        if (match) type = match;
      }
      if (l.startsWith('Index:')) {
        index = parseInt(l.split(':')[1].trim());
      }
    });

  // Folder/name conventions override the description for hand-edited files
  const lowerName = name.toLowerCase();
  if (folderName.includes('design information')) {
    type = 'info';
  } else if (folderName.includes('pme')) {
    type = 'pme';
  } else if (
    folderName.includes('poles') ||
    folderName.includes('nodes') ||
    folderName.includes('power') ||
    /^p\d+$/i.test(name)
  ) {
    if (lowerName.includes('power') || lowerName.includes('generation')) {
      type = 'source';
    } else if (lowerName.startsWith('p')) {
      type = 'pole';
    }
  }

  return { index, lat, lng, name, type };
}

function parseEdges(
  lineEl: Element,
  name: string,
  folderName: string,
  descText: string,
  nodes: MiniGridNode[]
): MiniGridEdge[] {
  const coordsText =
    lineEl.getElementsByTagName('coordinates')[0]?.textContent?.trim() || '';
  const coords = coordsText.split(/\s+/).filter((c) => c);
  if (coords.length < 2) return [];

  const findNode = (lat: number, lng: number) =>
    nodes.find(
      (n) => Math.abs(n.lat - lat) < 1e-9 && Math.abs(n.lng - lng) < 1e-9
    );

  const lineScope = `${name.toLowerCase()} ${folderName}`;
  const voltage: 'low' | 'high' =
    lineScope.includes('(high)') ||
    lineScope.includes('hv') ||
    lineScope.includes('high')
      ? 'high'
      : 'low';

  let lengthMeters = 0;
  descText
    .split(/\n+/)
    .map((l) => l.trim())
    .forEach((l) => {
      if (l.startsWith('Length:')) lengthMeters = toNumber(l.split(':')[1]);
    });

  const edges: MiniGridEdge[] = [];
  for (let i = 0; i < coords.length - 1; i++) {
    const [startLngStr, startLatStr] = coords[i].split(',');
    const [endLngStr, endLatStr] = coords[i + 1].split(',');
    const start = findNode(parseFloat(startLatStr), parseFloat(startLngStr));
    const end = findNode(parseFloat(endLatStr), parseFloat(endLngStr));
    if (!start || !end) continue;

    edges.push({
      start,
      end,
      lengthMeters: lengthMeters > 0 ? lengthMeters / (coords.length - 1) : 0,
      voltage,
    });
  }
  return edges;
}

/** Parses a KML export (including the "Mini-Grid Cost Summary" placemark). Needs a browser DOMParser. */
export function parseKml(text: string): ParsedKml {
  const xml = new DOMParser().parseFromString(
    sanitizeKml(text),
    'application/xml'
  );

  if (xml.getElementsByTagName('parsererror').length > 0) {
    const parserErrorText =
      xml.getElementsByTagName('parsererror')[0]?.textContent?.trim() ||
      'Unknown XML parser error';
    logger.error('KML parsing error:', parserErrorText);
    return { nodes: [], edges: [], costBreakdown: createEmptyCostBreakdown() };
  }

  const nodes: MiniGridNode[] = [];
  const edges: MiniGridEdge[] = [];
  const costBreakdown: CostBreakdown = createEmptyCostBreakdown();

  const folderNameByPlacemark = new Map<Element, string>();
  Array.from(xml.getElementsByTagName('Folder')).forEach((folder) => {
    const folderName =
      folder
        .getElementsByTagName('name')[0]
        ?.textContent?.trim()
        .toLowerCase() || '';
    Array.from(folder.getElementsByTagName('Placemark')).forEach((pm) => {
      if (!folderNameByPlacemark.has(pm))
        folderNameByPlacemark.set(pm, folderName);
    });
  });

  Array.from(xml.getElementsByTagName('Placemark')).forEach((pm) => {
    const name = pm.getElementsByTagName('name')[0]?.textContent?.trim() || '';
    const folderName = folderNameByPlacemark.get(pm) || '';
    const descText = (
      pm.getElementsByTagName('description')[0]?.textContent?.trim() || ''
    )
      .replace(/<[^>]+>/g, '')
      .replace(/\xa0/g, ' ')
      .replace(/• /g, '')
      .trim();

    if (name === 'Mini-Grid Cost Summary') {
      parseSummary(descText, costBreakdown);
      return;
    }

    const pointEl = pm.getElementsByTagName('Point')[0];
    const lineEl = pm.getElementsByTagName('LineString')[0];

    if (pointEl) {
      const node = parseNode(pointEl, name, folderName, descText);
      if (node) nodes.push(node);
    } else if (lineEl) {
      edges.push(...parseEdges(lineEl, name, folderName, descText, nodes));
    }
  });

  costBreakdown.totalMeters =
    costBreakdown.lowVoltageMeters + costBreakdown.highVoltageMeters;

  return { nodes, edges, costBreakdown };
}
