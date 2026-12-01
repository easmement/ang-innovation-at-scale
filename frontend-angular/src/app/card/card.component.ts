import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { asString, formatDate, performancesOf, type EntityType, type GraphNode } from '../lib/graph';

const TYPE_LABEL: Record<EntityType, string> = {
  musician: 'Musician',
  band: 'Band',
  album: 'Album',
  venue: 'Venue',
};

/** One knowledge-base entity drawn as a card. Link lines attach to its centre. */
@Component({
  selector: 'app-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': '"card " + entity().type' },
  template: `
    <div class="card-type">{{ typeLabel() }}</div>
    <div class="card-title">{{ entity().label }}</div>
    @switch (entity().type) {
      @case ('musician') {
        <div class="card-line"><strong>{{ prop('primaryInstrument') }}</strong></div>
        <div class="card-line">{{ lifespan() }}</div>
      }
      @case ('band') {
        <div class="card-line"><strong>{{ prop('style') }}</strong></div>
        <div class="card-line">{{ bandYears() }}</div>
      }
      @case ('album') {
        <div class="card-line"><strong>{{ prop('label') }}</strong></div>
        <div class="card-line">Released {{ released() }}</div>
      }
      @case ('venue') {
        <div class="card-line"><strong>{{ place() }}</strong></div>
        @if (prop('foundedYear'); as founded) {
          <div class="card-line">Since {{ founded }}</div>
        }
      }
    }
    @if (chips().length > 0) {
      <div class="chips" title="Performance dates">
        @for (chip of chips(); track $index) {
          <span class="chip">{{ chip }}</span>
        }
      </div>
    }
  `,
})
export class CardComponent {
  readonly entity = input.required<GraphNode>();

  protected readonly typeLabel = computed(() => {
    const e = this.entity();
    return e.type === 'venue' && e.properties['kind'] === 'FESTIVAL' ? 'Festival' : TYPE_LABEL[e.type];
  });

  protected prop(key: string): string | null {
    return asString(this.entity().properties[key]);
  }

  protected readonly lifespan = computed(() => {
    const p = this.entity().properties;
    const born = formatDate(p['birthDate']);
    const died = formatDate(p['deathDate']);
    return (born ? `b. ${born}` : 'birth date unknown') + (died ? ` · d. ${died}` : '');
  });

  protected readonly bandYears = computed(() => {
    const origin = this.prop('origin');
    return `${this.prop('formedYear') ?? '?'}–${this.prop('disbandedYear') ?? ''}` + (origin ? ` · ${origin}` : '');
  });

  protected readonly released = computed(() => formatDate(this.entity().properties['releaseDate']) || '?');

  protected readonly place = computed(() =>
    [this.prop('city'), this.prop('country')].filter(Boolean).join(', '),
  );

  /** Up to three performance dates, then "+N" for the rest. Bands and albums show none. */
  protected readonly chips = computed(() => {
    const e = this.entity();
    if (e.type !== 'musician' && e.type !== 'venue') return [];
    const performances = performancesOf(e);
    const chips = performances.slice(0, 3).map((perf) => formatDate(perf.date));
    if (performances.length > 3) chips.push(`+${performances.length - 3}`);
    return chips;
  });
}
