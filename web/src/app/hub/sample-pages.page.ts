import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HubHero, HubNext } from './hub-frame';

const P = '/images/product/';

/** Sample Journal Pages (Figma Final Version "Sample Journal Pages" 2957:482). Photos are of the real journal. */
@Component({
  standalone: true,
  imports: [RouterLink, FormsModule, HubHero, HubNext],
  template: `
    <pq-hub-hero eyebrow="See inside" title="Peek inside the journal" text="Flip through pages from the 90-day Paniquill journal and try a prompt yourself." [chips]="['90 days']" photo="/images/journal-hub/journal-open.webp" />

    <section class="container tool">
      <div class="viewer">
        <img class="page" [src]="pages[i()].src" [alt]="pages[i()].alt">
        <div class="side">
          <p class="eyebrow-s">Page {{ i() + 1 }} of {{ pages.length }}</p>
          <h2>Inside the journal</h2>
          <p class="desc">{{ pages[i()].alt }}.</p>
          <div class="thumbs" role="group" aria-label="Choose a page">
            @for (p of pages; track p.src; let k = $index) {
              <button type="button" [class.on]="k === i()" (click)="i.set(k)" [attr.aria-label]="'Show page ' + (k + 1)" [attr.aria-pressed]="k === i()"><img [src]="p.src" alt=""></button>
            }
          </div>
          <div class="row">
            <button type="button" class="btn btn--ghost" (click)="go(-1)" [disabled]="i() === 0">Previous</button>
            <button type="button" class="btn" (click)="go(1)" [disabled]="i() === pages.length - 1">Next</button>
          </div>
        </div>
      </div>

      <div class="try">
        <h2>Try one prompt</h2>
        <p class="q">“{{ prompt }}”</p>
        <label class="sr-only" for="try">Your answer (not saved)</label>
        <textarea id="try" [(ngModel)]="text" name="t" rows="4" placeholder="Start writing here… (this box is not saved)"></textarea>
        <div class="row"><a routerLink="/shop/anxiety-management-journal" class="btn">Want 90 days of these? Get the journal</a><a routerLink="/hub/reflection-prompts" class="btn btn--ghost">Save your writing in Reflection Prompts</a></div>
      </div>

      <h2 class="sec-h">What is inside the 90 days</h2>
      <div class="months">
        @for (t of themes; track t) { <article><p class="m">Month {{ $index + 1 }}</p><h3>{{ t }}</h3></article> }
      </div>
    </section>

    <pq-hub-next current="sample" />
  `,
  styles: [`
    .tool { padding-block: clamp(32px, 3.5vw, 50px) 0; display: grid; gap: 28px; }
    .viewer { display: grid; grid-template-columns: minmax(0, 760fr) minmax(0, 480fr); gap: clamp(24px, 3vw, 40px); align-items: center; }
    .page { width: 100%; aspect-ratio: 760/458; object-fit: cover; border-radius: 12px; }
    .side { display: grid; gap: 12px; justify-items: start; }
    .eyebrow-s { margin: 0; font-weight: 500; font-size: .7rem; text-transform: uppercase; color: var(--navy); }
    .side h2 { margin: 0; font-size: 2rem; } .desc { margin: 0; color: var(--navy); font-size: .9rem; }
    .thumbs { display: flex; gap: 8px; flex-wrap: wrap; }
    .thumbs button { all: unset; cursor: pointer; width: 72px; height: 50px; border-radius: 8px; overflow: hidden; outline-offset: 2px; }
    .thumbs button.on { outline: 2px solid var(--navy); } .thumbs button:focus-visible { outline: 3px solid #2f6fd0; }
    .thumbs img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .try { background: var(--peach); border-radius: 20px; padding: clamp(22px, 2.6vw, 38px) clamp(20px, 2.6vw, 40px); display: grid; gap: 12px; margin-top: 30px; }
    .try h2 { margin: 0; font-size: 1.5rem; } .q { margin: 0; font-style: italic; font-weight: 500; color: var(--navy); }
    .try textarea { background: #fff; border: 1px solid var(--rose); border-radius: 12px; min-height: 140px; }
    .sec-h { margin: 30px 0 0; font-size: clamp(1.6rem, 2.2vw, 2rem); }
    .months { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px; }
    .months article { background: var(--peach); border-radius: 12px; padding: 22px 30px; }
    .months .m { margin: 0 0 6px; font-size: .75rem; color: var(--navy); } .months h3 { margin: 0; font-size: 1.3rem; }
    @media (max-width: 860px) { .viewer, .months { grid-template-columns: minmax(0, 1fr); } }
  `],
})
export class SamplePagesPage {
  readonly pages = [
    { src: P + 'journal-t4.webp', alt: 'An illustrated page with a calm green landscape and space to write' },
    { src: P + 'journal-peek2.webp', alt: 'The Mood Mosaic worksheet for colouring how each week felt' },
    { src: P + 'journal-t3.webp', alt: 'A prompt page with gentle questions and lines to write on' },
    { src: P + 'journal-t5.webp', alt: 'A colourful reflection page with a tree illustration' },
  ];
  readonly i = signal(0);
  prompt = 'What is one thing your mind keeps circling back to today?';
  text = '';
  readonly themes = ['Mindfulness Techniques', 'Deepening Connection to the Present Moment', 'Finding Peace Through Acceptance and Surrender'];
  go(d: number) { this.i.set(Math.max(0, Math.min(this.pages.length - 1, this.i() + d))); }
}
