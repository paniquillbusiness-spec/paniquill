import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { SITE } from '../site';
import { HubApi, apiMessage } from './hub-api';

interface Result { score: number; band: string; max: number; explanation: string; suggestTherapy: boolean; disclaimer: string }

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="section section--peach">
      <div class="container container--narrow stack stack--lg">
        <a routerLink="/hub" class="back small">← Journal Hub</a>
        <h1>Anxiety Meter</h1>
        @if (step() === -1) {
          <p class="lead">Over the last 2 weeks, how often have you been bothered by the following problems? It takes about 2 minutes. Your answers are private to you.</p>
          <p class="notice">This is a self-check, not a diagnosis.</p>
          <button class="btn" type="button" style="justify-self:start" (click)="start()">Begin</button>
        } @else if (result()) {
          @let r = result()!;
          <div class="card card--white stack" aria-live="polite">
            <p class="eyebrow">Your result</p>
            <h2 class="m0 cap">{{ r.band }} anxiety</h2>
            <p class="score">{{ r.score }} <small>out of {{ r.max }}</small></p>
            <div class="bar" role="img" [attr.aria-label]="'Score ' + r.score + ' out of ' + r.max"><span [style.width.%]="r.score / r.max * 100"></span></div>
            <p>{{ r.explanation }}</p>
            <p class="notice">{{ r.disclaimer }}</p>
            @if (r.suggestTherapy) { <a routerLink="/therapy" class="btn" style="justify-self:start">Talk to a therapist</a> }
            @if (site.helpline.number) { <p class="notice notice--warn"><strong>Need to talk to someone now?</strong> {{ site.helpline.name }}: {{ site.helpline.number }}</p> }
            @else { <p class="notice notice--warn">If you ever feel unsafe or in crisis, please contact someone you trust or your local emergency services right away.</p> }
            <button class="btn btn--ghost" type="button" style="justify-self:start" (click)="start()">Take it again</button>
          </div>
        } @else {
          <div class="card card--white stack">
            <p class="muted small m0">Question {{ step() + 1 }} of {{ qs().length }}</p>
            <div class="bar"><span [style.width.%]="(step()) / qs().length * 100"></span></div>
            <fieldset class="stack"><legend class="q">{{ qs()[step()] }}</legend>
              @for (a of ans(); track $index) {
                <label class="opt" [class.on]="answers[step()] === $index"><input type="radio" name="a" [value]="$index" [checked]="answers[step()] === $index" (change)="pick($index)"> {{ a }}</label>
              }
            </fieldset>
            @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
            <div class="row">
              <button class="btn btn--ghost" type="button" (click)="back()" [disabled]="step() === 0">Back</button>
              <button class="btn" type="button" (click)="next()" [disabled]="answers[step()] === undefined || busy()" [class.is-loading]="busy()">{{ step() === qs().length - 1 ? 'See my result' : 'Next' }}</button>
            </div>
          </div>
        }
      </div>
    </section>
  `,
  styles: [`
    .m0 { margin: 0; } .small { font-size: .9rem; } .q { font: 700 1.3rem var(--font-head); margin-bottom: 8px; padding: 0; }
    fieldset { border: 0; padding: 0; margin: 0; } .opt { display: flex; gap: 12px; align-items: center; padding: 12px 16px; border: 1.5px solid var(--rose); border-radius: 12px; cursor: pointer; min-height: 48px; } .opt.on { border-color: var(--navy); background: var(--peach); }
    .bar { height: 10px; background: var(--cream); border-radius: 999px; overflow: hidden; } .bar span { display: block; height: 100%; background: var(--navy); border-radius: 999px; transition: width .3s; }
    .score { font: 700 3rem var(--font-head); margin: 0; } .score small { font: 400 1rem var(--font-body); color: var(--muted); }
  `],
})
export class AnxietyMeterPage {
  private readonly api = inject(HubApi);
  readonly site = SITE;
  readonly step = signal(-1); readonly qs = signal<string[]>([]); readonly ans = signal<string[]>([]);
  readonly result = signal<Result | null>(null); readonly busy = signal(false); readonly error = signal('');
  answers: number[] = [];
  start() {
    this.result.set(null); this.answers = []; this.error.set('');
    this.api.get<{ questions: string[]; answers: string[] }>('meter/questions').subscribe((r) => { this.qs.set(r.questions); this.ans.set(r.answers); this.step.set(0); });
  }
  pick(i: number) { this.answers[this.step()] = i; }
  back() { if (this.step() > 0) this.step.set(this.step() - 1); }
  next() {
    if (this.step() < this.qs().length - 1) { this.step.set(this.step() + 1); return; }
    this.busy.set(true); this.error.set('');
    this.api.post<Result>('meter', { answers: this.answers }).subscribe({
      next: (r) => { this.result.set(r); this.busy.set(false); },
      error: (e: HttpErrorResponse) => { this.error.set(apiMessage(e)); this.busy.set(false); },
    });
  }
}
