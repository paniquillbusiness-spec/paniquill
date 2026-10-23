import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CarouselComponent } from '../ui/carousel.component';

@Component({
  standalone: true,
  imports: [RouterLink, FormsModule, CarouselComponent],
  template: `
    <section class="section section--peach">
      <div class="container stack stack--lg">
        <a routerLink="/hub" class="back small">← Journal Hub</a>
        <h1>Sample Journal Pages</h1>
        <p class="lead">A peek inside the 90-day Paniquill Anxiety Management Journal. Swipe through the pages.</p>
        <pq-carousel [cols]="3" label="Journal pages">
          @for (p of pages; track p) { <figure class="pg img-ph"><span>Journal page {{ p }}<br><small>(real page photo to be added)</small></span></figure> }
        </pq-carousel>
      </div>
    </section>
    <section class="section">
      <div class="container container--narrow stack">
        <h2>Try a prompt</h2>
        <p class="notice">{{ prompt }}</p>
        <label class="field"><span>Write whatever comes to mind (this box is not saved)</span><textarea [(ngModel)]="text" name="t" rows="5"></textarea></label>
        <p class="muted small">Want to keep your writing? Use <a routerLink="/hub/reflection-prompts">Reflection Prompts</a>.</p>
      </div>
    </section>
    <section class="section section--cream">
      <div class="container stack stack--lg">
        <h2 class="center">Three months, three themes</h2>
        <div class="grid grid--3">
          @for (t of themes; track t) { <article class="card card--white stack"><p class="eyebrow m0">Month {{ $index + 1 }}</p><h3 class="m0">{{ t }}</h3></article> }
        </div>
        <p class="center"><a routerLink="/shop/anxiety-management-journal" class="btn">Buy the journal</a></p>
      </div>
    </section>
  `,
  styles: [`.pg { margin: 0; aspect-ratio: 3/4; min-height: 0; } .m0 { margin: 0; } .small { font-size: .9rem; } h3 { font-size: 1.3rem; }`],
})
export class SamplePagesPage {
  readonly pages = [1, 2, 3, 4, 5, 6];
  prompt = 'What is one small thing that would make today feel a little lighter?';
  text = '';
  readonly themes = ['Mindfulness Techniques', 'Deepening Connection to the Present Moment', 'Finding Peace Through Acceptance and Surrender'];
  readonly _ = signal(0);
}
