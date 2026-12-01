import type { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterEveryRender,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { CardComponent } from '../card/card.component';
import { DetailPanelComponent } from '../detail-panel/detail-panel.component';
import { GraphApiService } from '../lib/graph-api.service';
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  ENTITY_TYPES,
  LINK_TYPES,
  layoutGraph,
  type EntityType,
  type Graph,
  type GraphNode,
  type LinkType,
  type Point,
} from '../lib/graph';

/** Pan offset (screen px) and zoom of the canvas: screen = world * zoom + (x, y). */
export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DisplayEdge {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  width: number;
  dash: string | null;
  opacity: number;
  label: string | null;
}

type Drag =
  | { kind: 'node'; id: string; sx: number; sy: number; origin: Point; moved: boolean }
  | { kind: 'pane'; sx: number; sy: number; origin: Viewport; moved: boolean }
  | { kind: 'minimap'; sx: number; sy: number; origin: Viewport; scale: number; moved: boolean };

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 2;
const FIT_PADDING = 0.1;
const MINIMAP_W = 200;
const MINIMAP_H = 150;
/** Pointer movement (px) below which a press counts as a click, not a drag. */
const CLICK_TOLERANCE = 3;
const LINK_STYLE = new Map(LINK_TYPES.map((l) => [l.type, l]));

const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

function toggle<T>(set: Set<T>, value: T): Set<T> {
  const next = new Set(set);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}

function truncate(label: string): string {
  return label.length > 60 ? `${label.slice(0, 57)}…` : label;
}

function edgeOpacity(touchesSelection: boolean, faded: boolean): number {
  if (faded) return 0.06;
  return touchesSelection ? 1 : 0.45;
}

function union(rects: Rect[]): Rect | null {
  if (rects.length === 0) return null;
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  const right = Math.max(...rects.map((r) => r.x + r.w));
  const bottom = Math.max(...rects.map((r) => r.y + r.h));
  return { x, y, w: right - x, h: bottom - y };
}

/**
 * The jazz knowledge base as a network of cards: a pannable, zoomable canvas with
 * draggable cards, straight link lines, a minimap, search, filters and a detail panel.
 */
@Component({
  selector: 'app-jazz-graph',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardComponent, DetailPanelComponent],
  templateUrl: './jazz-graph.component.html',
})
export class JazzGraphComponent {
  protected readonly ENTITY_TYPES = ENTITY_TYPES;
  protected readonly LINK_TYPES = LINK_TYPES;
  protected readonly CARD_WIDTH = CARD_WIDTH;
  protected readonly MINIMAP_W = MINIMAP_W;
  protected readonly MINIMAP_H = MINIMAP_H;

  private readonly canvas = viewChild.required<ElementRef<HTMLElement>>('canvas');
  private readonly destroyRef = inject(DestroyRef);

  readonly graph = signal<Graph | null>(null);
  readonly error = signal<string | null>(null);
  readonly positions = signal<Map<string, Point>>(new Map());
  /** Measured card heights, so link lines meet each card at its true centre. */
  private readonly heights = signal<Map<string, number>>(new Map());
  readonly selectedId = signal<string | null>(null);
  readonly visibleTypes = signal<Set<EntityType>>(new Set(ENTITY_TYPES.map((t) => t.type)));
  readonly visibleLinks = signal<Set<LinkType>>(new Set(LINK_TYPES.map((t) => t.type)));
  readonly query = signal('');
  readonly viewport = signal<Viewport>({ x: 0, y: 0, zoom: 1 });
  private readonly size = signal({ w: 0, h: 0 });

  private drag: Drag | null = null;
  private animation = 0;
  /** Set when the cards are laid out, cleared once the view has been framed around them. */
  private pendingFit = false;

  constructor() {
    const sub = inject(GraphApiService)
      .getGraph()
      .subscribe({
        next: (g) => {
          this.positions.set(layoutGraph(g));
          this.graph.set(g);
          this.pendingFit = true;
          this.measure();
        },
        error: (e: HttpErrorResponse) => this.error.set(e.message),
      });

    const observer = new ResizeObserver(() => this.measure());
    afterNextRender(() => {
      observer.observe(this.canvas().nativeElement);
      this.measure();
    });
    afterEveryRender({ read: () => this.measureCards() });
    this.destroyRef.onDestroy(() => {
      sub.unsubscribe();
      observer.disconnect();
      cancelAnimationFrame(this.animation);
    });
  }

  readonly entityById = computed(() => new Map((this.graph()?.nodes ?? []).map((n) => [n.id, n])));

  /** Cards whose type is switched on. */
  readonly visibleNodes = computed(() => {
    const types = this.visibleTypes();
    return (this.graph()?.nodes ?? []).filter((n) => types.has(n.type));
  });

  /** Links whose type is switched on and whose two cards are both shown. */
  readonly visibleEdges = computed(() => {
    const links = this.visibleLinks();
    const types = this.visibleTypes();
    const byId = this.entityById();
    return (this.graph()?.edges ?? []).filter(
      (e) =>
        links.has(e.type) &&
        types.has(byId.get(e.source)?.type as EntityType) &&
        types.has(byId.get(e.target)?.type as EntityType),
    );
  });

  readonly neighbours = computed(() => {
    const id = this.selectedId();
    if (!id) return null;
    const set = new Set<string>([id]);
    for (const e of this.visibleEdges()) {
      if (e.source === id) set.add(e.target);
      if (e.target === id) set.add(e.source);
    }
    return set;
  });

  readonly searchMatches = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) return null;
    return this.visibleNodes().filter((n) => `${n.label} ${n.subtitle ?? ''}`.toLowerCase().includes(q));
  });

  private readonly matchIds = computed(() => {
    const matches = this.searchMatches();
    return matches ? new Set(matches.map((n) => n.id)) : null;
  });

  readonly selected = computed<GraphNode | undefined>(() => {
    const id = this.selectedId();
    return id ? this.entityById().get(id) : undefined;
  });

  readonly selectedEdges = computed(() => {
    const id = this.selectedId();
    // Only read while a card is selected, which needs the graph to be loaded.
    return this.graph()!.edges.filter((e) => e.source === id || e.target === id);
  });

  /** "focus" for the selected card, "dim" for cards outside its neighbourhood or the search results. */
  nodeState(id: string): 'focus' | 'dim' | null {
    if (id === this.selectedId()) return 'focus';
    // A selected card's neighbourhood wins over search matches.
    const scope = this.neighbours() ?? this.matchIds();
    return scope && !scope.has(id) ? 'dim' : null;
  }

  position(id: string): Point {
    // layoutGraph places every card, so each id has a position.
    return this.positions().get(id)!;
  }

  private centre(id: string): Point {
    const p = this.position(id);
    return { x: p.x + CARD_WIDTH / 2, y: p.y + (this.heights().get(id) ?? CARD_HEIGHT) / 2 };
  }

  readonly displayEdges = computed<DisplayEdge[]>(() => {
    const selectedId = this.selectedId();
    const matchIds = this.matchIds();
    return this.visibleEdges().map((e) => {
      const kind = LINK_STYLE.get(e.type)!;
      const touchesSelection = selectedId !== null && (e.source === selectedId || e.target === selectedId);
      const faded =
        selectedId === null
          ? matchIds !== null && !(matchIds.has(e.source) || matchIds.has(e.target))
          : !touchesSelection;
      const label = e.labels.join(' · ');
      const a = this.centre(e.source);
      const b = this.centre(e.target);
      let width = e.type === 'PLAYED_WITH' ? 1 : 1.5;
      if (touchesSelection) width = 2.5;
      return {
        id: e.id,
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
        color: kind.color,
        width,
        dash: kind.dashed ? '6 4' : null,
        opacity: edgeOpacity(touchesSelection, faded),
        label: touchesSelection && label ? truncate(label) : null,
      };
    });
  });

  // ---- Canvas transform, background and minimap ----

  readonly paneTransform = computed(() => {
    const { x, y, zoom } = this.viewport();
    return `translate(${x}px, ${y}px) scale(${zoom})`;
  });

  readonly backgroundSize = computed(() => `${28 * this.viewport().zoom}px ${28 * this.viewport().zoom}px`);
  readonly backgroundPosition = computed(() => `${this.viewport().x}px ${this.viewport().y}px`);

  private nodeRects(): Rect[] {
    return this.visibleNodes().map((n) => {
      const p = this.position(n.id);
      return { x: p.x, y: p.y, w: CARD_WIDTH, h: this.heights().get(n.id) ?? CARD_HEIGHT };
    });
  }

  /** The part of the world the canvas currently shows. */
  private readonly viewRect = computed<Rect>(() => {
    const { x, y, zoom } = this.viewport();
    const { w, h } = this.size();
    return { x: -x / zoom, y: -y / zoom, w: w / zoom, h: h / zoom };
  });

  readonly minimap = computed(() => {
    const view = this.viewRect();
    const rects = this.nodeRects().map((r, i) => ({ ...r, type: this.visibleNodes()[i].type }));
    // union() of a non-empty list is never null.
    const bounds = union([view, ...rects])!;
    const scale = Math.max(bounds.w / MINIMAP_W, bounds.h / MINIMAP_H);
    const pad = 5 * scale;
    const bw = MINIMAP_W * scale;
    const bh = MINIMAP_H * scale;
    const bx = bounds.x - (bw - bounds.w) / 2 - pad;
    const by = bounds.y - (bh - bounds.h) / 2 - pad;
    const ow = bw + 2 * pad;
    const oh = bh + 2 * pad;
    return {
      viewBox: `${bx} ${by} ${ow} ${oh}`,
      scale: ow / MINIMAP_W,
      rects,
      mask: `M${bx - pad},${by - pad}h${ow + 2 * pad}v${oh + 2 * pad}h${-(ow + 2 * pad)}z` +
        `M${view.x},${view.y}h${view.w}v${view.h}h${-view.w}z`,
      strokeWidth: scale,
    };
  });

  // ---- Interaction ----

  setQuery(value: string): void {
    this.query.set(value);
  }

  toggleType(type: EntityType): void {
    this.visibleTypes.update((s) => toggle(s, type));
  }

  toggleLink(type: LinkType): void {
    this.visibleLinks.update((s) => toggle(s, type));
  }

  /** Selects a card and glides the view so it sits in the middle at 100%. */
  focusCard(id: string): void {
    this.selectedId.set(id);
    const c = this.centre(id);
    this.setCenter(c.x, c.y, 1, 600);
  }

  onPointerDown(event: PointerEvent): void {
    if (event.button !== 0) return;
    const target = event.target as Element;
    if (target.closest('.no-pan')) return;
    const card = target.closest<HTMLElement>('[data-id]');
    cancelAnimationFrame(this.animation);
    const start = { sx: event.clientX, sy: event.clientY, moved: false };
    if (card) {
      const id = card.dataset['id']!;
      this.drag = { kind: 'node', id, origin: this.position(id), ...start };
    } else {
      this.drag = { kind: 'pane', origin: this.viewport(), ...start };
    }
    this.capture(event);
  }

  onMinimapPointerDown(event: PointerEvent): void {
    if (event.button !== 0) return;
    cancelAnimationFrame(this.animation);
    this.drag = {
      kind: 'minimap',
      sx: event.clientX,
      sy: event.clientY,
      origin: this.viewport(),
      scale: this.minimap().scale,
      moved: false,
    };
    this.capture(event);
    event.stopPropagation();
  }

  onPointerMove(event: PointerEvent): void {
    const drag = this.drag;
    if (!drag) return;
    const dx = event.clientX - drag.sx;
    const dy = event.clientY - drag.sy;
    if (Math.hypot(dx, dy) > CLICK_TOLERANCE) drag.moved = true;
    if (!drag.moved) return;
    if (drag.kind === 'node') {
      const zoom = this.viewport().zoom;
      const next = new Map(this.positions());
      next.set(drag.id, { x: drag.origin.x + dx / zoom, y: drag.origin.y + dy / zoom });
      this.positions.set(next);
    } else if (drag.kind === 'pane') {
      this.viewport.set({ ...drag.origin, x: drag.origin.x + dx, y: drag.origin.y + dy });
    } else {
      // Dragging the minimap moves the viewed area with the pointer.
      const k = drag.scale * drag.origin.zoom;
      this.viewport.set({ ...drag.origin, x: drag.origin.x - dx * k, y: drag.origin.y - dy * k });
    }
  }

  onPointerUp(): void {
    const drag = this.drag;
    this.drag = null;
    if (!drag || drag.moved) return;
    if (drag.kind === 'node') this.selectedId.set(drag.id);
    else if (drag.kind === 'pane') this.selectedId.set(null);
  }

  onWheel(event: WheelEvent): void {
    if ((event.target as Element).closest('.no-pan:not(.minimap)')) return;
    event.preventDefault();
    const rect = this.canvas().nativeElement.getBoundingClientRect();
    const overMinimap = (event.target as Element).closest('.minimap');
    // Over the minimap, zoom about the middle of the canvas; elsewhere about the pointer.
    const px = overMinimap ? rect.width / 2 : event.clientX - rect.left;
    const py = overMinimap ? rect.height / 2 : event.clientY - rect.top;
    const factor = Math.exp(-event.deltaY * (event.deltaMode === 1 ? 0.05 : 0.002));
    this.zoomAbout(px, py, this.viewport().zoom * factor);
  }

  zoomIn(): void {
    this.zoomBy(1.2);
  }

  zoomOut(): void {
    this.zoomBy(1 / 1.2);
  }

  private zoomBy(factor: number): void {
    const { w, h } = this.size();
    const { x, y, zoom } = this.viewport();
    const next = clampZoom(zoom * factor);
    const cx = (w / 2 - x) / zoom;
    const cy = (h / 2 - y) / zoom;
    this.animateTo({ zoom: next, x: w / 2 - cx * next, y: h / 2 - cy * next }, 200);
  }

  private zoomAbout(px: number, py: number, zoom: number): void {
    const v = this.viewport();
    const next = clampZoom(zoom);
    const wx = (px - v.x) / v.zoom;
    const wy = (py - v.y) / v.zoom;
    this.viewport.set({ zoom: next, x: px - wx * next, y: py - wy * next });
  }

  /** Frames every shown card, like React Flow's fitView. */
  fitView(duration = 300): void {
    const bounds = union(this.nodeRects());
    if (!bounds) return;
    const { w, h } = this.size();
    const zoom = clampZoom(Math.min(w / (bounds.w * (1 + 2 * FIT_PADDING)), h / (bounds.h * (1 + 2 * FIT_PADDING))));
    this.setCenter(bounds.x + bounds.w / 2, bounds.y + bounds.h / 2, zoom, duration);
  }

  private setCenter(cx: number, cy: number, zoom: number, duration: number): void {
    const { w, h } = this.size();
    this.animateTo({ zoom, x: w / 2 - cx * zoom, y: h / 2 - cy * zoom }, duration);
  }

  private animateTo(target: Viewport, duration: number): void {
    cancelAnimationFrame(this.animation);
    const from = this.viewport();
    if (duration <= 0) {
      this.viewport.set(target);
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      this.viewport.set({
        x: from.x + (target.x - from.x) * e,
        y: from.y + (target.y - from.y) * e,
        zoom: from.zoom + (target.zoom - from.zoom) * e,
      });
      if (t < 1) this.animation = requestAnimationFrame(step);
    };
    this.animation = requestAnimationFrame(step);
  }

  private capture(event: PointerEvent): void {
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
  }

  private measure(): void {
    const el = this.canvas().nativeElement;
    const { w, h } = this.size();
    if (el.clientWidth !== w || el.clientHeight !== h) this.size.set({ w: el.clientWidth, h: el.clientHeight });
    if (this.pendingFit) {
      this.pendingFit = false;
      this.fitView(0);
    }
  }

  private measureCards(): void {
    const current = this.heights();
    let next: Map<string, number> | null = null;
    for (const el of this.canvas().nativeElement.querySelectorAll<HTMLElement>('[data-id]')) {
      const id = el.dataset['id']!;
      const h = el.offsetHeight;
      if (current.get(id) !== h) {
        next ??= new Map(current);
        next.set(id, h);
      }
    }
    if (next) this.heights.set(next);
  }
}
