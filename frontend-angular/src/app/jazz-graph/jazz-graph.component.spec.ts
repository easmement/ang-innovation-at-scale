import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { Graph } from '../lib/graph';
import { JazzGraphComponent, MAX_ZOOM } from './jazz-graph.component';

const LONG_LABEL = 'A very long list of shared albums, bands and festival appearances for this pair';

const graph: Graph = {
  nodes: [
    { id: 'musician-1', type: 'musician', label: 'Miles Davis', subtitle: 'trumpet', properties: {} },
    { id: 'musician-2', type: 'musician', label: 'John Coltrane', subtitle: 'tenor saxophone', properties: {} },
    { id: 'band-1', type: 'band', label: 'Miles Davis Quintet', subtitle: 'hard bop', properties: {} },
    { id: 'album-1', type: 'album', label: 'Kind of Blue', subtitle: null, properties: {} },
  ],
  edges: [
    { id: 'e1', source: 'musician-1', target: 'musician-2', type: 'PLAYED_WITH', labels: ['Kind of Blue'] },
    { id: 'e2', source: 'musician-1', target: 'band-1', type: 'MEMBER_OF', labels: ['trumpet'] },
    { id: 'e3', source: 'band-1', target: 'album-1', type: 'RELEASED', labels: [] },
    { id: 'e4', source: 'musician-2', target: 'album-1', type: 'RECORDED_ON', labels: [LONG_LABEL] },
  ],
};

/** The parts of a PointerEvent the component reads. */
function pointer(target: Element | null, clientX = 0, clientY = 0, button = 0): PointerEvent {
  return {
    button,
    clientX,
    clientY,
    target,
    pointerId: 1,
    currentTarget: { setPointerCapture: () => undefined },
    stopPropagation: () => undefined,
  } as unknown as PointerEvent;
}

function wheel(target: Element, deltaY: number, deltaMode = 0) {
  const event = { target, deltaY, deltaMode, clientX: 400, clientY: 300, preventDefault: vi.fn() };
  return event as typeof event & WheelEvent;
}

describe('JazzGraphComponent', () => {
  let fixture: ComponentFixture<JazzGraphComponent>;
  let component: JazzGraphComponent;
  let http: HttpTestingController;
  let el: HTMLElement;
  let resize: () => void;
  let frames: FrameRequestCallback[];
  let width: number;

  /** Runs the queued animation frames as if `now` ms had passed since the animation started. */
  const runFrames = (now: number) => {
    const queued = frames;
    frames = [];
    for (const cb of queued) cb(now);
  };

  beforeEach(async () => {
    // jsdom has no layout, ResizeObserver or animation frames, so fake them.
    width = 800;
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(() => width);
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(600);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(140);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 800, height: 600 } as DOMRect);
    vi.spyOn(performance, 'now').mockReturnValue(0);
    frames = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    vi.stubGlobal('cancelAnimationFrame', () => (frames = []));
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: () => void) {
          resize = cb;
        }
        observe() {}
        disconnect() {}
      },
    );

    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    fixture = TestBed.createComponent(JazzGraphComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    el = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    fixture.destroy();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const load = async () => {
    http.expectOne('/api/graph').flush(graph);
    await fixture.whenStable();
  };
  const settle = () => fixture.whenStable();
  const canvas = () => el.querySelector('.canvas')!;
  const lines = () => el.querySelectorAll('svg.edges line');

  it('shows a loading message, then the cards and links framed in view', async () => {
    expect(el.textContent).toContain('Loading the knowledge base');
    await load();
    expect(el.textContent).not.toContain('Loading the knowledge base');
    expect(el.querySelectorAll('app-card')).toHaveLength(4);
    expect(lines()).toHaveLength(4);
    // The view was fitted to the cards straight away, without animating.
    expect(component.viewport().zoom).not.toBe(1);
    expect(frames).toHaveLength(0);
    // Link lines meet each card at the centre of its measured height.
    const p = component.position('musician-1');
    expect(Number(lines()[0].getAttribute('y1'))).toBeCloseTo(p.y + 70);
  });

  it('explains a failed load', async () => {
    http.expectOne('/api/graph').flush('down', { status: 503, statusText: 'Service Unavailable' });
    await settle();
    expect(el.textContent).toContain('Could not load the knowledge base.');
    expect(el.textContent).toContain('Http failure response for /api/graph: 503');
  });

  it('searches cards and jumps to a match with an animation', async () => {
    await load();
    const input = el.querySelector<HTMLInputElement>('input[type=search]')!;
    input.value = 'kind';
    input.dispatchEvent(new Event('input'));
    await settle();
    const matches = el.querySelectorAll<HTMLButtonElement>('.matches button');
    expect([...matches].map((b) => b.textContent?.trim())).toEqual(['Kind of Blue']);
    expect(el.querySelectorAll('.node.dim')).toHaveLength(3);
    // Links that touch no match fade out.
    expect([...lines()].map((l) => l.getAttribute('opacity'))).toEqual(['0.06', '0.06', '0.45', '0.45']);

    matches[0].click();
    runFrames(150);
    expect(component.viewport().zoom).toBeLessThan(1);
    runFrames(600);
    expect(component.viewport().zoom).toBe(1);
    expect(frames).toHaveLength(0);
    await settle();
    expect(component.selectedId()).toBe('album-1');
    expect(el.querySelector('app-detail-panel')?.textContent).toContain('Kind of Blue');

    input.value = 'zzz';
    input.dispatchEvent(new Event('input'));
    await settle();
    expect(el.textContent).toContain('No matches');
  });

  it('selects a card on click, highlights its links and closes the panel', async () => {
    await load();
    component.onPointerDown(pointer(el.querySelector('[data-id="musician-2"] app-card')));
    // A wobble under the click tolerance is still a click.
    component.onPointerMove(pointer(null, 2, 1));
    component.onPointerUp();
    await settle();
    expect(component.selectedId()).toBe('musician-2');
    expect(el.querySelector('.node.focus')?.getAttribute('data-id')).toBe('musician-2');
    expect(el.querySelectorAll('.node.dim')).toHaveLength(1);
    const labels = [...el.querySelectorAll('.edge-label')].map((l) => l.textContent?.trim());
    expect(labels[0]).toBe('Kind of Blue');
    expect(labels[1]).toHaveLength(58);
    expect(labels[1]).toMatch(/…$/);

    el.querySelector<HTMLButtonElement>('.close')!.click();
    await settle();
    expect(el.querySelector('app-detail-panel')).toBeNull();
  });

  it('drags a card without selecting it, pans the background and clears selection on a pane click', async () => {
    await load();
    const zoom = component.viewport().zoom;
    const before = component.position('band-1');
    component.onPointerDown(pointer(el.querySelector('[data-id="band-1"]'), 10, 10));
    component.onPointerMove(pointer(null, 60, 30));
    component.onPointerUp();
    expect(component.position('band-1').x).toBeCloseTo(before.x + 50 / zoom);
    expect(component.selectedId()).toBeNull();

    const view = component.viewport();
    component.onPointerDown(pointer(el.querySelector('.pane'), 0, 0));
    component.onPointerMove(pointer(null, 40, -20));
    component.onPointerUp();
    expect(component.viewport()).toEqual({ ...view, x: view.x + 40, y: view.y - 20 });

    component.selectedId.set('band-1');
    component.onPointerDown(pointer(el.querySelector('.pane')));
    component.onPointerUp();
    expect(component.selectedId()).toBeNull();
  });

  it('ignores other buttons, presses on the toolbar and stray pointer events', async () => {
    await load();
    component.selectedId.set('band-1');
    component.onPointerDown(pointer(el.querySelector('.pane'), 0, 0, 2));
    component.onPointerUp();
    component.onPointerDown(pointer(el.querySelector('.toolbar h1')));
    component.onPointerMove(pointer(null, 50, 50));
    component.onPointerUp();
    component.onMinimapPointerDown(pointer(el.querySelector('.minimap'), 0, 0, 1));
    component.onPointerUp();
    expect(component.selectedId()).toBe('band-1');
  });

  it('pans the view by dragging the minimap; a click on it changes nothing', async () => {
    await load();
    component.selectedId.set('band-1');
    const view = component.viewport();
    const k = component.minimap().scale * view.zoom;
    component.onMinimapPointerDown(pointer(el.querySelector('.minimap'), 0, 0));
    component.onPointerMove(pointer(null, 10, 5));
    component.onPointerUp();
    expect(component.viewport().x).toBeCloseTo(view.x - 10 * k);
    expect(component.viewport().y).toBeCloseTo(view.y - 5 * k);

    component.onMinimapPointerDown(pointer(el.querySelector('.minimap')));
    component.onPointerUp();
    expect(component.selectedId()).toBe('band-1');
  });

  it('zooms with the buttons and the wheel, within limits', async () => {
    await load();
    const start = component.viewport().zoom;
    el.querySelector<HTMLButtonElement>('[aria-label="Zoom in"]')!.click();
    runFrames(200);
    expect(component.viewport().zoom).toBeCloseTo(start * 1.2);
    el.querySelector<HTMLButtonElement>('[aria-label="Zoom out"]')!.click();
    runFrames(200);
    expect(component.viewport().zoom).toBeCloseTo(start);

    // Scrolling up over the canvas zooms in about the pointer.
    const onCanvas = wheel(canvas(), -100);
    component.onWheel(onCanvas);
    expect(onCanvas.preventDefault).toHaveBeenCalled();
    expect(component.viewport().zoom).toBeCloseTo(start * Math.exp(0.2));

    // Line-mode scrolling over the minimap zooms about the canvas centre, capped at MAX_ZOOM.
    component.onWheel(wheel(el.querySelector('.minimap')!, -1000, 1));
    expect(component.viewport().zoom).toBe(MAX_ZOOM);

    // The toolbar scrolls itself instead.
    const onToolbar = wheel(el.querySelector('.toolbar h1')!, -100);
    component.onWheel(onToolbar);
    expect(onToolbar.preventDefault).not.toHaveBeenCalled();
    expect(component.viewport().zoom).toBe(MAX_ZOOM);

    el.querySelector<HTMLButtonElement>('[aria-label="Fit view"]')!.click();
    runFrames(300);
    expect(component.viewport().zoom).toBeCloseTo(start);
  });

  it('follows the canvas size', async () => {
    await load();
    const before = component.minimap().viewBox;
    width = 1200;
    resize();
    expect(component.minimap().viewBox).not.toBe(before);
  });

  it('hides card and link types with the filters, and fits nothing when every card is hidden', async () => {
    await load();
    const boxes = el.querySelectorAll<HTMLInputElement>('.filters input');
    boxes[1].click(); // Bands
    await settle();
    expect(el.querySelectorAll('app-card')).toHaveLength(3);
    expect(lines()).toHaveLength(2);
    boxes[4].click(); // Played with
    await settle();
    expect(lines()).toHaveLength(1);
    boxes[1].click(); // Bands back on
    await settle();
    expect(el.querySelectorAll('app-card')).toHaveLength(4);

    for (const i of [0, 1, 2, 3]) boxes[i].click();
    await settle();
    expect(el.querySelectorAll('app-card')).toHaveLength(0);
    const view = component.viewport();
    component.fitView();
    expect(frames).toHaveLength(0);
    expect(component.viewport()).toEqual(view);
  });
});
