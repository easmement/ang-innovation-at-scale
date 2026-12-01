# Jazz Knowledge Base (Angular)

An Angular version of the jazz knowledge base in `innovation-at-scale`. It uses the same Spring Boot +
SQLite backend; only the frontend is different. Jazz musicians, bands, albums and festivals/venues are
shown as cards on a canvas. Link lines connect musicians to the bands they played in, the albums they
recorded on and the venues they performed at, and connect musicians who played together.

```
┌──────────────────────────────┐   /api/*    ┌──────────────────────────────┐   JDBC   ┌──────────────┐
│ frontend-angular             │ ──────────▶ │ backend-springboot           │ ───────▶ │ jazz-kb.db   │
│ Angular 22 · signals         │   proxied   │ Spring Boot 4.2 · JPA        │          │ SQLite file  │
│ d3-force layout · :4200      │             │ REST + GET /api/graph · :8080│          │              │
└──────────────────────────────┘             └──────────────────────────────┘          └──────────────┘
```

## Run it

You need Java 25+, Maven 3.9+ and Node 20+.

```powershell
.\dev.ps1
```

That opens two windows: the API on http://localhost:8080 and the UI on http://localhost:4200.
To run them yourself:

```powershell
cd backend-springboot; mvn spring-boot:run
```

```powershell
cd frontend-angular; npm install; npm start
```

The first backend start creates `backend-springboot/jazz-kb.db` and loads the seed data. Delete that
file to start over from the seed. Set `JAZZ_KB_DB` to use a different database file. Set `JAZZ_KB_API_URL`
for the frontend if the API is not on `http://localhost:8080`; [proxy.conf.mjs](frontend-angular/proxy.conf.mjs) reads it.

## Using the UI

- **Drag** cards to move them. Scroll to zoom, and drag the background to pan. The minimap
  (bottom right) can also be dragged, and the buttons at the bottom left zoom and fit the view.
- **Click** a card to highlight its links and open the detail panel. The panel shows all of the
  card's properties, its performance dates and its connections grouped by type. Click a connection to jump to that card.
- **Search** by name, instrument or style, then click a result to jump to it.
- **Filter** card types and link types with the checkboxes.

## How it maps to the Next.js version

| Next.js (`frontend-nextjs`) | Angular (`frontend-angular`) |
| --- | --- |
| `src/lib/graph.ts` | [src/app/lib/graph.ts](frontend-angular/src/app/lib/graph.ts): same types, d3-force layout and formatters |
| `fetchGraph()` | [GraphApiService](frontend-angular/src/app/lib/graph-api.service.ts) (`HttpClient`) |
| `JazzGraph.tsx` + React Flow | [JazzGraphComponent](frontend-angular/src/app/jazz-graph/jazz-graph.component.ts): its own pan/zoom canvas, SVG link lines, minimap and zoom controls |
| `CardNode.tsx` | [CardComponent](frontend-angular/src/app/card/card.component.ts) |
| `DetailPanel.tsx` | [DetailPanelComponent](frontend-angular/src/app/detail-panel/detail-panel.component.ts) |
| `next.config.ts` rewrites | [proxy.conf.mjs](frontend-angular/proxy.conf.mjs) (Angular dev-server proxy) |
| `globals.css` + `JazzGraph.module.css` | [src/styles.css](frontend-angular/src/styles.css) |

State is held in Angular signals. All components use `OnPush` and the app is zoneless.

## Backend

[backend-springboot](backend-springboot) is the same as the Next.js project's backend, with one change:
the CORS origin is now `http://localhost:4200`. The data model, link types and API are the same:

| Method | Path | |
| --- | --- | --- |
| GET | `/api/graph` | every card (`nodes`) and link (`edges`) for the network view |
| GET, POST | `/api/{collection}` | list or create |
| GET, PUT, DELETE | `/api/{collection}/{id}` | read, replace or delete one row |

Collections: `musicians`, `bands`, `albums`, `venues`, `performances`, `band-members`,
`album-credits`, `performance-musicians`.

## Checks

```powershell
cd backend-springboot; mvn verify
```

```powershell
cd frontend-angular; npm run build
```

```powershell
cd frontend-angular; npm test
```

`npm run test:coverage` runs the Vitest tests once (through the Angular `unit-test` builder) and writes
`frontend-angular/coverage/frontend-angular/lcov.info`. The run fails if line or branch coverage drops
below 100% (`coverageThresholds` in [angular.json](frontend-angular/angular.json)).

## Code quality (SonarQube)

The frontend is analyzed by a local SonarQube server at http://localhost:9000 as the project
`ang-innovation-at-scale-frontend` ([sonar-project.properties](frontend-angular/sonar-project.properties)).
Create a User Token in SonarQube (My Account → Security) and store it in the `SONAR_TOKEN` environment variable. Then run:

```powershell
cd frontend-angular; npm run sonar
```

This runs the tests with coverage first, then sends the analysis and `lcov.info` to SonarQube.

### Frontend

<!-- sonar-frontend:start -->
**Quality gate: Passed** (analyzed 2026-12-01; [dashboard](http://localhost:9000/dashboard?id=ang-innovation-at-scale-frontend), which needs the local SonarQube server)

| Area | Result | Rating |
|---|---|---|
| Reliability | 0 bugs | A |
| Security | 0 vulnerabilities | A |
| Security review | 0 hotspots | A |
| Maintainability | 0 code smells, 0 min debt | A |
| Coverage | 100.0% (lines 100.0%, branches 100.0%) | |
| Duplications | 0.0% | |
| Size | 1,324 lines of code, cognitive complexity 89 | |

No open issues.
<!-- sonar-frontend:end -->

### Issues found and fixed

The first scan passed the quality gate, but with 2 code smells and 85.1% coverage (lines 86.7%, branches 82.6%).

| Issue | Where | Fix |
|---|---|---|
| `typescript:S1874` 'withFetch' is deprecated (×2) | `src/app/app.config.ts` | Removed `withFetch()`. `HttpClient` uses the Fetch API by default in Angular 22. |
| `typescript:S1874` 'statusText' is deprecated (found after the first fix) | `src/app/jazz-graph/jazz-graph.component.ts` | The load error now shows `HttpErrorResponse.message`, which still includes the status code and text. |
| Uncovered canvas code: zoom buttons, wheel zoom, minimap drag, view animation, resize, fit view | `jazz-graph.component.ts` | Added tests. jsdom has no layout, `ResizeObserver` or animation frames, so the spec stubs `clientWidth`/`offsetHeight`, `ResizeObserver` and `requestAnimationFrame`, then steps the animation frames itself. |
| Defensive branches that cannot run (`?.` on a view query that always exists, `?? {x: 0, y: 0}` for a card that is always laid out, zero-size checks, non-HTTP errors) | `jazz-graph.component.ts` | Removed. A required `viewChild` and non-null assertions now state what is always true. |
| Untested app shell | `src/app/app.ts`, `app.config.ts` | Added `app.spec.ts`, which renders `App` with the real `appConfig` providers. |

### Coverage notes

- `src/main.ts` only bootstraps the app. It is left out of coverage (`coverageExclude` in angular.json,
  `sonar.coverage.exclusions` in sonar-project.properties).
- Vitest reports functions at 99.05% (105/106) and statements at 99.8%. The one uncovered function is not
  in our source: it is the `() => []` constructor-parameter callback that the Angular compiler adds in
  `setClassMetadata` for `JazzGraphComponent`, the only component with a constructor. Only JIT
  metadata tooling calls it. SonarQube measures coverage by lines and branches, which are both 100%,
  so the 100% gate applies to lines and branches only.
