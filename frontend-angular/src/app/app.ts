import { ChangeDetectionStrategy, Component } from '@angular/core';
import { JazzGraphComponent } from './jazz-graph/jazz-graph.component';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JazzGraphComponent],
  template: `<main><app-jazz-graph /></main>`,
})
export class App {}
