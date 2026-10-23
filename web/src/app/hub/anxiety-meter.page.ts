import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { SITE } from '../site';
import { HubApi, apiMessage } from './hub-api';
import { HubHero, HubNext } from './hub-frame';

interface Result { score: number; band: string; max: number; explanation: string; suggestTherapy: boolean; disclaimer: string }

/** Anxiety Meter (GAD-7). Figma Final Version "Anxiety Meter Test" 2957:254. Score and band come only from the server's plain code. */
@Component({
  standalone: true,
  imports: [RouterLink, HubHero, HubNext],
  template: `
    <pq-hub-hero eyebrow="Self-check · 2 minutes" title="How is your anxiety right now?" text="A quick, private check-in based on the GAD-7, a widely used screening. Your answers are saved privately to your account, and only you can see them." [chips]="['2 minutes', '7 questions', '100% private']" />

    <section class="container tool">
      @if (result(); as r) {
        <div class="card-w result" aria-live="polite">
          <p class="eyebrow-s">Your result</p>
          <h2 class="cap">{{ r.band }} anxiety</h2>
          <p class="score">{{ r.score }} <small>out of {{ r.max }}</small></p>
          <ol class="gauge" aria-label="Levels">
            @for (b of bands; track b.key) { <li [class.on]="b.key === r.band.toLowerCase()" [style.--c]="b.color"><span></span>{{ b.name }}</li> }
          </ol>
          <p>{{ r.explanation }}</p>
          <p class="disc">{{ r.disclaimer }}</p>
          <p class="help">@if (site.helpline.number) { <strong>Need to talk to someone now?</strong> {{ site.helpline.name }}: {{ site.helpline.number }} } @else { If you feel unsafe or in distress, please contact someone you trust or your local emergency services right now. }</p>
          <div class="row">
            @if (r.suggestTherapy) { <a routerLink="/therapy" class="btn">Talk to a therapist</a> }
            <a routerLink="/hub/progress" class="btn btn--ghost">See my progress</a>
            <button class="btn btn--ghost" type="button" (click)="start()">Take it again</button>
          </div>
        </div>
      } @else if (qs().length) {
        <div class="card-w">
          <p class="count">Question {{ step() + 1 }} of {{ qs().length }}</p>
          <div class="bar" role="progressbar" [attr.aria-valuenow]="step() + 1" aria-valuemin="1" [attr.aria-valuemax]="qs().length"><span [style.width.%]="(step() + 1) / qs().length * 100"></span></div>
          <fieldset><legend class="q">Over the last 2 weeks, how often have you been bothered by: {{ lower(qs()[step()]) }}?</legend>
            @for (a of ans(); track $index) {
              <label class="opt" [class.on]="answers[step()] === $index"><input type="radio" name="a" [value]="$index" [checked]="answers[step()] === $index" (change)="pick($index)"><span>{{ a }}</span></label>
            }
          </fieldset>
          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
          <div class="nav">
            <button class="btn btn--ghost" type="button" (click)="back()" [disabled]="step() === 0">Back</button>
            <button class="btn" type="button" (click)="next()" [disabled]="answers[step()] === undefined || busy()" [class.is-loading]="busy()">{{ step() === qs().length - 1 ? 'See my result' : 'Next' }}</button>
          </div>
        </div>

        <p class="eyebrow-s center ex-h">What the result looks like</p>
        <div class="example">
          <h2>One of four levels</h2>
          <ol class="gauge" aria-hidden="true">@for (b of bands; track b.key) { <li [style.--c]="b.color"><span></span>{{ b.name }}</li> }</ol>
          <p>After the last question you will see your score out of 21, which level it falls in, and a few gentle next steps.</p>
          <p class="disc">This is a self-check, not a diagnosis.</p>
        </div>
      } @else if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      } @else { <p class="muted center">Loading…</p> }
    </section>

    <pq-hub-next current="meter" />
  `,
  styles: [`
    .tool { padding-block: clamp(36px, 4.4vw, 63px) 0; display: grid; justify-items: center; }
    .card-w { width: min(100%, 610px); background: #fff; border: 1px solid var(--rose); border-radius: 20px; box-shadow: 0 6px 20px rgba(0,0,0,.06); padding: clamp(22px, 2.2vw, 32px) clamp(20px, 2.2vw, 32px); display: grid; gap: 14px; }
    .count { margin: 0; font-size: .8rem; color: var(--navy); }
    .bar { height: 6px; background: var(--peach); border-radius: 999px; overflow: hidden; } .bar span { display: block; height: 100%; background: var(--navy); border-radius: 999px; transition: width .3s; }
    fieldset { border: 0; padding: 0; margin: 6px 0 0; display: grid; gap: 14px; }
    .q { font: 700 1.5rem/1.35 var(--font-head); color: var(--navy); margin-bottom: 10px; padding: 0; }
    .opt { display: flex; gap: 14px; align-items: center; padding: 0 18px; border: 1px solid var(--rose); border-radius: 8px; cursor: pointer; min-height: 48px; transition: background .15s; }
    .opt input { width: 18px; height: 18px; accent-color: var(--navy); margin: 0; }
    .opt:hover { background: #fbf5f0; } .opt.on { background: var(--peach); border-color: #e5c9b8; }
    .nav { display: flex; justify-content: space-between; margin-top: 6px; }
    .eyebrow-s { margin: 0; font-weight: 500; font-size: .75rem; text-transform: uppercase; color: var(--navy); }
    .ex-h { margin-top: 70px; margin-bottom: 14px; }
    .example, .result { width: min(100%, 610px); }
    .example { background: var(--peach); border-radius: 20px; padding: 28px 32px; display: grid; gap: 12px; }
    .example h2, .result h2 { margin: 0; font-size: 1.75rem; }
    .example p, .result p { margin: 0; color: var(--navy); font-size: .9rem; }
    .gauge { list-style: none; margin: 4px 0; padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; font-size: .7rem; color: var(--navy); }
    .gauge span { display: block; height: 6px; border-radius: 999px; background: var(--c); margin-bottom: 4px; }
    .gauge li.on { font-weight: 700; } .gauge li.on span { height: 10px; outline: 2px solid var(--navy); }
    .score { font: 700 3rem var(--font-head); } .score small { font: 400 1rem var(--font-body); color: var(--muted); }
    .disc { font-style: italic; font-weight: 600; }
    .help { background: #fff; border-radius: 12px; padding: 12px 16px; border: 1px solid var(--rose); }
    .result .row { margin-top: 6px; }
  `],
})
export class AnxietyMeterPage {
  private readonly api = inject(HubApi);
  readonly site = SITE;
  readonly bands = [
    { key: 'minimal', name: 'Minimal', color: '#d6d2b0' },
    { key: 'mild', name: 'Mild', color: '#f3cfa0' },
    { key: 'moderate', name: 'Moderate', color: '#e9cfc4' },
    { key: 'severe', name: 'Severe', color: '#003366' },
  ];
  readonly step = signal(0); readonly qs = signal<string[]>([]); readonly ans = signal<string[]>([]);
  readonly result = signal<Result | null>(null); readonly busy = signal(false); readonly error = signal('');
  answers: number[] = [];
  constructor() { this.start(); }
  lower(q: string) { return q ? q.charAt(0).toLowerCase() + q.slice(1).replace(/[.?]$/, '') : ''; }
  start() {
    this.result.set(null); this.answers = []; this.error.set(''); this.step.set(0);
    this.api.get<{ questions: string[]; answers: string[] }>('meter/questions').subscribe({
      next: (r) => { this.qs.set(r.questions); this.ans.set(r.answers); },
      error: (e: HttpErrorResponse) => { if (e.status !== 402) this.error.set(apiMessage(e)); },
    });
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
