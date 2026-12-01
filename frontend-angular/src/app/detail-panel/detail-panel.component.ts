import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  LINK_TYPES,
  asString,
  formatDate,
  performancesOf,
  type GraphEdge,
  type GraphNode,
  type LinkStyle,
} from '../lib/graph';

const PROPERTY_LABELS: Record<string, string> = {
  primaryInstrument: 'Primary instrument',
  otherInstruments: 'Other instruments',
  birthDate: 'Born',
  deathDate: 'Died',
  birthPlace: 'Birthplace',
  formedYear: 'Formed',
  disbandedYear: 'Disbanded',
  style: 'Style',
  origin: 'Origin',
  releaseDate: 'Released',
  recorded: 'Recorded',
  label: 'Label',
  kind: 'Type',
  city: 'City',
  country: 'Country',
  foundedYear: 'Founded',
};
const DATE_KEYS = new Set(['birthDate', 'deathDate', 'releaseDate']);
const TEXT_KEYS = ['bio', 'description'];

interface Connection {
  edgeId: string;
  other: GraphNode;
  labels: string;
}

interface ConnectionGroup {
  linkType: LinkStyle;
  connections: Connection[];
}

function displayValue(key: string, raw: string): string {
  if (DATE_KEYS.has(key)) return formatDate(raw);
  if (key === 'kind') return raw === 'FESTIVAL' ? 'Festival' : 'Venue';
  return raw;
}

/** Everything known about the selected card, plus its links grouped by type. */
@Component({
  selector: 'app-detail-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': '"panel " + entity().type',
    role: 'complementary',
    '[attr.aria-label]': 'entity().label + " details"',
  },
  template: `
    <button type="button" class="close" (click)="closed.emit()" aria-label="Close details">×</button>
    <div class="card-type">{{ entity().type }}</div>
    <h2 class="panel-title">{{ entity().label }}</h2>
    @if (entity().subtitle) {
      <p class="muted">{{ entity().subtitle }}</p>
    }
    @if (text()) {
      <p>{{ text() }}</p>
    }

    <dl class="props">
      @for (row of rows(); track row[0]) {
        <div>
          <dt>{{ row[0] }}</dt>
          <dd>{{ row[1] }}</dd>
        </div>
      }
    </dl>

    @if (performances().length > 0) {
      <section>
        <h3>Performance dates</h3>
        <ul class="list">
          @for (perf of performances(); track $index) {
            <li>
              <span class="date">{{ formatDate(perf.date) }}</span>
              <span>
                {{ perf.title }}
                @if (perf.venue) {
                  <span class="muted"> — {{ perf.venue }}</span>
                }
              </span>
            </li>
          }
        </ul>
      </section>
    }

    @for (group of groups(); track group.linkType.type) {
      <section>
        <h3>
          {{ group.linkType.label }} <span class="muted">({{ group.connections.length }})</span>
        </h3>
        <ul class="list">
          @for (c of group.connections; track c.edgeId) {
            <li>
              <button type="button" class="link" (click)="selected.emit(c.other.id)">
                <span class="swatch" [style.background]="'var(--' + c.other.type + ')'"></span>
                {{ c.other.label }}
              </button>
              @if (c.labels) {
                <span class="muted">{{ c.labels }}</span>
              }
            </li>
          }
        </ul>
      </section>
    }
  `,
})
export class DetailPanelComponent {
  readonly entity = input.required<GraphNode>();
  /** The links that touch this card. */
  readonly edges = input.required<GraphEdge[]>();
  readonly entityById = input.required<Map<string, GraphNode>>();

  readonly selected = output<string>();
  readonly closed = output<void>();

  protected readonly formatDate = formatDate;

  protected readonly performances = computed(() => performancesOf(this.entity()));

  protected readonly text = computed(() => {
    const p = this.entity().properties;
    return TEXT_KEYS.map((k) => asString(p[k])).find(Boolean) ?? null;
  });

  protected readonly rows = computed(() => {
    const e = this.entity();
    const p = e.properties;
    const rows: [string, string][] = [];
    for (const [key, label] of Object.entries(PROPERTY_LABELS)) {
      const raw = asString(p[key]);
      if (raw !== null) rows.push([label, displayValue(key, raw)]);
    }
    if (e.type === 'musician' && !p['deathDate']) rows.push(['Died', 'living']);
    return rows;
  });

  protected readonly groups = computed<ConnectionGroup[]>(() => {
    const id = this.entity().id;
    const byId = this.entityById();
    return LINK_TYPES.map((linkType) => ({
      linkType,
      connections: this.edges()
        .filter((e) => e.type === linkType.type)
        .flatMap((e) => {
          const other = byId.get(e.source === id ? e.target : e.source);
          return other ? [{ edgeId: e.id, other, labels: e.labels.join(' · ') }] : [];
        }),
    })).filter((g) => g.connections.length > 0);
  });
}
