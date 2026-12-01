import { asString, formatDate, layoutGraph, performancesOf, type Graph, type GraphNode } from './graph';

const node = (id: string, properties: Record<string, unknown> = {}): GraphNode => ({
  id,
  type: 'musician',
  label: id,
  subtitle: null,
  properties,
});

describe('graph helpers', () => {
  it('formats full, partial and missing dates', () => {
    expect(formatDate('1926-05-26')).toBe('26 May 1926');
    expect(formatDate('1957-07')).toBe('Jul 1957');
    expect(formatDate('1959')).toBe('1959');
    expect(formatDate('')).toBe('');
    expect(formatDate(42)).toBe('');
  });

  it('turns strings and numbers into display text', () => {
    expect(asString('x')).toBe('x');
    expect(asString(1959)).toBe('1959');
    expect(asString('')).toBeNull();
    expect(asString(null)).toBeNull();
  });

  it('reads performances only when they are a list', () => {
    expect(performancesOf(node('a', { performances: [{ date: '1959' }] }))).toEqual([{ date: '1959' }]);
    expect(performancesOf(node('a', { performances: 'nope' }))).toEqual([]);
  });

  it('lays out every card and skips links to unknown cards', () => {
    const graph: Graph = {
      nodes: [node('a'), node('b')],
      edges: [
        { id: 'e1', source: 'a', target: 'b', type: 'PLAYED_WITH', labels: [] },
        { id: 'e2', source: 'a', target: 'missing', type: 'MEMBER_OF', labels: [] },
      ],
    };
    const positions = layoutGraph(graph);
    expect([...positions.keys()]).toEqual(['a', 'b']);
    for (const p of positions.values()) {
      expect(Number.isFinite(p.x)).toBe(true);
      expect(Number.isFinite(p.y)).toBe(true);
    }
  });
});
