import type {
  CostBreakdown,
  MiniGridEdge,
  MiniGridNode,
} from '@/types/minigrid';
import { formatCurrency, formatMeters } from './format';

export interface KmlExportInput {
  nodes: MiniGridNode[];
  edges: MiniGridEdge[];
  costBreakdown: CostBreakdown;
  poleCost: number;
  lowVoltageCost: number;
  highVoltageCost: number;
}

const escapeXml = (str: string) =>
  str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

// language=XML
const KML_STYLE_DEFS = `
    <Style id="source">
      <IconStyle><color>ff00cc00</color><scale>1.5</scale></IconStyle>
      <LabelStyle><color>ff00ff00</color><scale>1.1</scale></LabelStyle>
    </Style>
    <Style id="terminal">
      <IconStyle><color>ff3366ff</color><scale>1.3</scale></IconStyle>
      <LabelStyle><scale>1.0</scale></LabelStyle>
    </Style>
    <Style id="pole">
      <IconStyle><color>ffffff66</color><scale>1.1</scale></IconStyle>
      <LabelStyle><color>ffffffff</color><scale>0.85</scale></LabelStyle>
    </Style>
    <Style id="lowVoltage">
      <LineStyle><color>aa3b82f6</color><width>5</width></LineStyle>
    </Style>
    <Style id="highVoltage">
      <LineStyle><color>aa8b5cf6</color><width>7</width></LineStyle>
    </Style>
    <Style id="summary">
      <BalloonStyle>
        <text><![CDATA[<h3>$[name]</h3><p>$[description]</p>]]></text>
      </BalloonStyle>
    </Style>
  `;

function buildNodePlacemarks(nodes: MiniGridNode[]) {
  return nodes
    .map((node) => {
      const styleId =
        node.type === 'source'
          ? 'source'
          : node.type === 'terminal'
            ? 'terminal'
            : 'pole';
      const displayName =
        node.type === 'pole'
          ? `Pole ${String(node.index).padStart(3, '0')}`
          : escapeXml(node.name);

      return `
      <Placemark>
        <name>${displayName}</name>
        <styleUrl>#${styleId}</styleUrl>
        <description><![CDATA[
          <b>${escapeXml(node.name)}</b><br/>
          Type: ${node.type}<br/>
          Index: ${node.index}<br/>
          Lat,Lng: ${node.lat.toFixed(7)}, ${node.lng.toFixed(7)}
        ]]></description>
        <Point>
          <coordinates>${node.lng.toFixed(8)},${node.lat.toFixed(8)},0</coordinates>
        </Point>
      </Placemark>`;
    })
    .join('');
}

function buildLinePlacemarks(
  edges: MiniGridEdge[],
  lowVoltageCost: number,
  highVoltageCost: number
) {
  return edges
    .map((edge, i) => {
      const styleId = edge.voltage === 'high' ? 'highVoltage' : 'lowVoltage';
      const lengthM = Math.round(edge.lengthMeters);
      const costPerM =
        edge.voltage === 'high' ? highVoltageCost : lowVoltageCost;
      const edgeCost = Math.round(lengthM * costPerM);

      return `
      <Placemark>
        <name>Line ${i + 1} (${edge.voltage})</name>
        <styleUrl>#${styleId}</styleUrl>
        <description><![CDATA[
          <b>Segment ${i + 1}</b><br/>
          Voltage: ${edge.voltage}<br/>
          Length: ${lengthM.toLocaleString()} m<br/>
          Est. cost: ${formatCurrency(edgeCost)}
        ]]></description>
        <LineString>
          <tessellate>1</tessellate>
          <coordinates>
            ${edge.start.lng.toFixed(8)},${edge.start.lat.toFixed(8)},0
            ${edge.end.lng.toFixed(8)},${edge.end.lat.toFixed(8)},0
          </coordinates>
        </LineString>
      </Placemark>`;
    })
    .join('');
}

function buildSummaryPlacemark({
  nodes,
  edges,
  costBreakdown,
  poleCost,
}: KmlExportInput) {
  const description = `
    <b>Grand Total:</b> ${formatCurrency(costBreakdown.grandTotal)}<br/>
    <b>Wire:</b> ${formatCurrency(costBreakdown.wireCost)}<br/>
      • Low: ${formatMeters(costBreakdown.lowVoltageMeters)} m → ${formatCurrency(costBreakdown.lowWireCost)}<br/>
      • High: ${formatMeters(costBreakdown.highVoltageMeters)} m → ${formatCurrency(costBreakdown.highWireCost)}<br/>
    <b>Poles:</b> ${costBreakdown.poleCount} × ${formatCurrency(costBreakdown.usedPoleCost ?? poleCost)}<br/>
    <br/>Nodes: ${nodes.length} • Segments: ${edges.length}
  `;

  // Anchor the summary just beside the source (or the first node when there is none)
  const anchor = nodes.find((n) => n.type === 'source') ?? nodes[0];
  const anchorLat = anchor?.lat ?? 0;
  const anchorLng = anchor?.lng ?? 0;

  const offsetMeters = 3;
  const offsetLat = anchorLat + offsetMeters / 111111;
  const offsetLng =
    anchorLng + offsetMeters / (111111 * Math.cos((anchorLat * Math.PI) / 180));

  return `
    <Placemark>
      <name>Mini-Grid Cost Summary</name>
      <styleUrl>#summary</styleUrl>
      <description><![CDATA[${description}]]></description>
      <Point>
        <coordinates>${offsetLng.toFixed(8)},${offsetLat.toFixed(8)},0</coordinates>
      </Point>
    </Placemark>
  `;
}

export function buildKml(input: KmlExportInput): string {
  const { nodes, edges, lowVoltageCost, highVoltageCost } = input;

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>Mini-Grid • ${edges.length > 0 ? 'Solved' : ''}</name>
    <open>1</open>

    ${KML_STYLE_DEFS}

    <Folder>
      <name>Nodes and Poles</name>
      <open>1</open>
      ${buildNodePlacemarks(nodes)}
    </Folder>

    <Folder>
      <name>Power Lines</name>
      <open>1</open>
      ${buildLinePlacemarks(edges, lowVoltageCost, highVoltageCost)}
    </Folder>

    <Folder>
      <name>Summary</name>
      ${buildSummaryPlacemark(input)}
    </Folder>

  </Document>
</kml>`;
}
