import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import type { Graph } from './graph';

/**
 * Talks to the Spring Boot API. The browser only ever calls /api on the Angular
 * dev server, which proxies to the backend (proxy.conf.mjs), so no CORS setup is needed.
 */
@Injectable({ providedIn: 'root' })
export class GraphApiService {
  private readonly http = inject(HttpClient);

  getGraph(): Observable<Graph> {
    return this.http.get<Graph>('/api/graph');
  }
}
