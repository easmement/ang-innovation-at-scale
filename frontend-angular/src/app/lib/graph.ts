import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from 'd3-force';

/** Shapes returned by GET /api/graph on the Spring Boot service. */
export type EntityType = 'musician' | 'band' | 'album' | 'venue';
export type LinkType = 'MEMBER_OF' | 'RECORDED_ON' | 'RELEASED' | 'PERFORMED_AT' | 'PLAYED_WITH';

export interface PerformanceSummary {
  date: string;
  title?: string | null;
  venue?: string | null;
}

export interface GraphNode {
  id: string;
  type: EntityType;
  label: string;
  subtitle: string | null;
  properties: Record<string, unknown>;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: LinkType;
  labels: string[];
}

export interface Graph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface Point {
  x: number;
  y: number;
}

export interface LinkStyle {
  type: LinkType;
  label: string;
  color: string;
  dashed?: boolean;
}

export const ENTITY_TYPES: readonly { type: EntityType; label: string; color: string }[] = [
  { type: 'musician', label: 'Musicians', color: 'var(--musician)' },
  { type: 'band', label: 'Bands', color: 'var(--band)' },
  { type: 'album', label: 'Albums', color: 'var(--album)' },
  { type: 'venue', label: 'Festivals & venues', color: 'var(--venue)' },
];

export const LINK_TYPES: readonly LinkStyle[] = [
  { type: 'PLAYED_WITH', label: 'Played with', color: 'var(--musician)' },
  { type: 'MEMBER_OF', label: 'Member of', color: 'var(--band)' },
  { type: 'RECORDED_ON', label: 'Recorded on', color: 'var(--album)' },
  { type: 'RELEASED', label: 'Released', color: 'var(--album)', dashed: true },
  { type: 'PERFORMED_AT', label: 'Performed at', color: 'var(--venue)' },
];

export const CARD_WIDTH = 230;
export const CARD_HEIGHT = 130;

type SimNode = SimulationNodeDatum & { id: string; type: EntityType };
type SimLink = SimulationLinkDatum<SimNode> & { type: LinkType };

// Which links pull cards together hardest. Musician-to-musician links are
// numerous, so they pull gently to keep bands and albums as visible hubs.
const LINK_STRENGTH: Record<LinkType, number> = {
  MEMBER_OF: 0.7,
  RELEASED: 0.7,
  RECORDED_ON: 0.25,
  PERFORMED_AT: 0.15,
  PLAYED_WITH: 0.03,
};

/** Runs a force simulation to completion and returns a top-left position per card. */
export function layoutGraph(graph: Graph): Map<string, Point> {
  const nodes: SimNode[] = graph.nodes.map((n) => ({ id: n.id, type: n.type }));
  // d3 throws on a link to an unknown node, so links to cards that are not in the graph are skipped.
  const ids = new Set(nodes.map((n) => n.id));
  const links: SimLink[] = graph.edges
    .filter((e) => ids.has(e.source) && ids.has(e.target))
    .map((e) => ({ source: e.source, target: e.target, type: e.type }));

  const simulation = forceSimulation(nodes)
    .force(
      'link',
      forceLink<SimNode, SimLink>(links)
        .id((d) => d.id)
        .distance(320)
        .strength((l) => LINK_STRENGTH[l.type]),
    )
    .force('charge', forceManyBody<SimNode>().strength(-1800))
    .force('collide', forceCollide<SimNode>(Math.hypot(CARD_WIDTH, CARD_HEIGHT) / 2 + 20))
    .force('center', forceCenter(0, 0))
    // Gentle gravity so groups with no links to the rest (e.g. Weather Report) stay nearby.
    .force('x', forceX<SimNode>(0).strength(0.04))
    .force('y', forceY<SimNode>(0).strength(0.04))
    .stop();

  for (let i = 0; i < 400; i++) simulation.tick();

  // forceSimulation assigns x and y to every node when it is created.
  return new Map(nodes.map((n) => [n.id, { x: n.x! - CARD_WIDTH / 2, y: n.y! - CARD_HEIGHT / 2 }]));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "1926-05-26" → "26 May 1926"; partial dates ("1957-07", "1959") are kept readable. */
export function formatDate(value: unknown): string {
  if (typeof value !== 'string' || value === '') return '';
  const [y, m, d] = value.split('-');
  const month = m ? MONTHS[Number(m) - 1] : undefined;
  if (d && month) return `${Number(d)} ${month} ${y}`;
  if (month) return `${month} ${y}`;
  return y;
}

export function asString(value: unknown): string | null {
  if (typeof value === 'string' && value !== '') return value;
  if (typeof value === 'number') return String(value);
  return null;
}

export function performancesOf(node: GraphNode): PerformanceSummary[] {
  const value = node.properties['performances'];
  return Array.isArray(value) ? (value as PerformanceSummary[]) : [];
}
