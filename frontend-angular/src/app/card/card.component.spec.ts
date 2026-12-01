import { TestBed } from '@angular/core/testing';
import type { GraphNode } from '../lib/graph';
import { CardComponent } from './card.component';

async function render(entity: GraphNode): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(CardComponent);
  fixture.componentRef.setInput('entity', entity);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

const base = { subtitle: null };

describe('CardComponent', () => {
  it('shows a musician with lifespan and up to three performance chips', async () => {
    const el = await render({
      ...base,
      id: 'musician-1',
      type: 'musician',
      label: 'Miles Davis',
      properties: {
        primaryInstrument: 'trumpet',
        birthDate: '1926-05-26',
        deathDate: '1991-09-28',
        performances: [{ date: '1955-07-17' }, { date: '1958' }, { date: '1959-04' }, { date: '1960' }],
      },
    });
    expect(el.classList).toContain('musician');
    expect(el.textContent).toContain('Musician');
    expect(el.textContent).toContain('trumpet');
    expect(el.textContent).toContain('b. 26 May 1926 · d. 28 Sep 1991');
    const chips = [...el.querySelectorAll('.chip')].map((c) => c.textContent?.trim());
    expect(chips).toEqual(['17 Jul 1955', '1958', 'Apr 1959', '+1']);
  });

  it('shows an unknown birth date', async () => {
    const el = await render({ ...base, id: 'm', type: 'musician', label: 'X', properties: {} });
    expect(el.textContent).toContain('birth date unknown');
    expect(el.querySelector('.chips')).toBeNull();
  });

  it('shows a band', async () => {
    const el = await render({
      ...base,
      id: 'band-1',
      type: 'band',
      label: 'Weather Report',
      properties: { style: 'fusion', formedYear: 1970, disbandedYear: 1986, origin: 'New York' },
    });
    expect(el.textContent).toContain('1970–1986 · New York');
    const bare = await render({ ...base, id: 'band-2', type: 'band', label: 'B', properties: {} });
    expect(bare.textContent).toContain('?–');
  });

  it('shows an album', async () => {
    const el = await render({
      ...base,
      id: 'album-1',
      type: 'album',
      label: 'Kind of Blue',
      properties: { label: 'Columbia', releaseDate: '1959-08-17' },
    });
    expect(el.textContent).toContain('Released 17 Aug 1959');
    const bare = await render({ ...base, id: 'album-2', type: 'album', label: 'A', properties: {} });
    expect(bare.textContent).toContain('Released ?');
  });

  it('shows festivals and venues', async () => {
    const festival = await render({
      ...base,
      id: 'venue-1',
      type: 'venue',
      label: 'Newport Jazz Festival',
      properties: { kind: 'FESTIVAL', city: 'Newport', country: 'USA', foundedYear: 1954 },
    });
    expect(festival.textContent).toContain('Festival');
    expect(festival.textContent).toContain('Newport, USA');
    expect(festival.textContent).toContain('Since 1954');
    const venue = await render({ ...base, id: 'venue-2', type: 'venue', label: 'V', properties: { kind: 'VENUE' } });
    expect(venue.querySelector('.card-type')?.textContent).toBe('Venue');
    expect(venue.textContent).not.toContain('Since');
  });
});
