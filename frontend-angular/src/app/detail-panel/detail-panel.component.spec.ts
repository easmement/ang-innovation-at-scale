import { TestBed } from '@angular/core/testing';
import type { GraphEdge, GraphNode } from '../lib/graph';
import { DetailPanelComponent } from './detail-panel.component';

const miles: GraphNode = {
  id: 'musician-1',
  type: 'musician',
  label: 'Miles Davis',
  subtitle: 'trumpet',
  properties: {
    primaryInstrument: 'trumpet',
    birthDate: '1926-05-26',
    bio: 'Trumpeter and bandleader.',
    performances: [{ date: '1955-07-17', title: 'Newport set', venue: 'Newport' }, { date: '1958', title: 'Gig' }],
  },
};
const album: GraphNode = { id: 'album-1', type: 'album', label: 'Kind of Blue', subtitle: null, properties: {} };
const venue: GraphNode = {
  id: 'venue-1',
  type: 'venue',
  label: 'Newport',
  subtitle: null,
  properties: { kind: 'FESTIVAL', description: 'Festival by the sea.' },
};

const edges: GraphEdge[] = [
  { id: 'e1', source: 'musician-1', target: 'album-1', type: 'RECORDED_ON', labels: ['trumpet'] },
  { id: 'e2', source: 'venue-1', target: 'musician-1', type: 'PERFORMED_AT', labels: [] },
  { id: 'e3', source: 'musician-1', target: 'missing', type: 'PLAYED_WITH', labels: [] },
];

async function render(entity: GraphNode, edgeList: GraphEdge[] = edges) {
  const fixture = TestBed.createComponent(DetailPanelComponent);
  fixture.componentRef.setInput('entity', entity);
  fixture.componentRef.setInput('edges', edgeList);
  fixture.componentRef.setInput('entityById', new Map([miles, album, venue].map((n) => [n.id, n])));
  await fixture.whenStable();
  return fixture;
}

describe('DetailPanelComponent', () => {
  it('shows properties, performance dates and grouped connections', async () => {
    const fixture = await render(miles);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.getAttribute('aria-label')).toBe('Miles Davis details');
    expect(el.textContent).toContain('Trumpeter and bandleader.');
    expect(el.textContent).toContain('26 May 1926');
    expect(el.textContent).toContain('living');
    expect(el.textContent).toContain('17 Jul 1955');
    expect(el.textContent).toContain('— Newport');
    const headings = [...el.querySelectorAll('h3')].map((h) => h.textContent?.replace(/\s+/g, ' ').trim());
    expect(headings).toEqual(['Performance dates', 'Recorded on (1)', 'Performed at (1)']);
    expect(el.textContent).toContain('trumpet');
  });

  it('emits the clicked connection and close', async () => {
    const fixture = await render(miles);
    const picked: string[] = [];
    let closed = false;
    fixture.componentInstance.selected.subscribe((id) => picked.push(id));
    fixture.componentInstance.closed.subscribe(() => (closed = true));
    const el = fixture.nativeElement as HTMLElement;
    el.querySelectorAll<HTMLButtonElement>('.link')[1].click();
    el.querySelector<HTMLButtonElement>('.close')!.click();
    expect(picked).toEqual(['venue-1']);
    expect(closed).toBe(true);
  });

  it('labels the kind of a venue and uses its description', async () => {
    const el = (await render(venue, [])).nativeElement as HTMLElement;
    expect(el.textContent).toContain('Festival by the sea.');
    expect(el.textContent).toContain('Festival');
    expect(el.textContent).not.toContain('living');
    const plain = (await render({ ...venue, properties: { kind: 'VENUE' } }, [])).nativeElement as HTMLElement;
    expect(plain.querySelector('dd')?.textContent).toBe('Venue');
  });
});
