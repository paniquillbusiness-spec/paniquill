import { Component, Input, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';

/** Peach banner at the top of every Hub tool page (Figma Final Version tool frames). */
@Component({
  selector: 'pq-hub-hero',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="hero">
      <div class="container in">
        <div class="txt">
          <p class="top"><a routerLink="/hub">← Journal Hub</a>
            @if (auth.user()?.access; as a) {
              <span class="days">@if (a.status === 'trial') { {{ a.daysLeft }} day{{ a.daysLeft === 1 ? '' : 's' }} left in your free trial } @else if (a.status === 'active') { Plan active } @else { Trial ended }</span>
            }
          </p>
          <p class="eyebrow">{{ eyebrow }}</p>
          <h1>{{ title }}</h1>
          <p class="lead">{{ text }}</p>
          @if (chips.length) { <ul class="chips">@for (c of chips; track c) { <li>{{ c }}</li> }</ul> }
        </div>
        @if (photo) { <img class="photo" [src]="photo" alt=""> } @else { <div class="photo" aria-hidden="true"></div> }
      </div>
    </section>
  `,
  styles: [`
    .hero { background: var(--peach); padding-block: clamp(28px, 4.4vw, 63px) clamp(28px, 2.2vw, 32px); }
    .in { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 518px); gap: clamp(24px, 5vw, 80px); align-items: center; }
    .top { display: flex; gap: 18px; flex-wrap: wrap; align-items: center; margin: 0 0 6px; font-size: .85rem; }
    .top a { min-height: 44px; display: inline-flex; align-items: center; }
    .days { background: #fff; border-radius: 999px; padding: 4px 12px; color: var(--navy); }
    .eyebrow { margin: 0 0 12px; font-weight: 500; font-size: .75rem; letter-spacing: .02em; text-transform: uppercase; color: var(--navy); }
    h1 { margin: 0 0 14px; font-size: clamp(2.1rem, 3.3vw, 3rem); }
    .lead { margin: 0 0 14px; color: var(--navy); max-width: 680px; }
    .chips { list-style: none; margin: 0; padding: 0; display: flex; gap: 10px; flex-wrap: wrap; }
    .chips li { border: 1.5px solid var(--navy); border-radius: 999px; padding: 4px 16px; font-size: .8rem; color: var(--navy); }
    .photo { background: var(--grey); border-radius: 12px; aspect-ratio: 518/338; width: 100%; object-fit: cover; }
    @media (max-width: 860px) { .in { grid-template-columns: minmax(0, 1fr); } .photo, .chips { display: none; } .hero { padding-block: 18px 20px; } h1 { font-size: 1.9rem; margin-bottom: 8px; } .lead { font-size: .95rem; margin: 0; } }
  `],
})
export class HubHero {
  readonly auth = inject(AuthService);
  @Input() eyebrow = '';
  @Input() title = '';
  @Input() text = '';
  @Input() chips: string[] = [];
  /** Optional real photo; otherwise a grey block marks where the owner's photo will go. */
  @Input() photo = '';
}

/** "Where to go from here" and "More free tools" at the bottom of every Hub tool page. */
@Component({
  selector: 'pq-hub-next',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="container next">
      <h2>Where to go from here</h2>
      <div class="two">
        <article class="navy"><h3>Keep writing with the journal</h3><p>A 90-day guided journal with prompts, worksheets and grounding exercises.</p><a routerLink="/shop/anxiety-management-journal" class="btn btn--light">Explore the journal</a></article>
        <article class="soft"><h3>Talk to a therapist</h3><p>Get matched with a certified therapist in your language and budget.</p><a routerLink="/therapy" class="btn">Match me with a therapist</a></article>
      </div>
      <h2>More free tools</h2>
      <ul class="tools">
        @for (t of tools; track t.link) {
          <li><a [routerLink]="t.link" [class.here]="t.key === current" [attr.aria-current]="t.key === current ? 'page' : null"><strong>{{ t.name }}</strong><span>{{ t.key === current ? 'You are here' : t.text }}</span></a></li>
        }
      </ul>
    </section>
  `,
  styles: [`
    .next { padding-block: clamp(40px, 5vw, 70px) clamp(48px, 5vw, 80px); }
    h2 { font-size: clamp(1.6rem, 2.2vw, 2rem); margin: 0 0 22px; }
    .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 30px; margin-bottom: 56px; }
    .two article { border-radius: 16px; padding: 30px 36px; display: grid; gap: 12px; justify-items: start; align-content: start; }
    .two h3 { margin: 0; font-size: 1.5rem; } .two p { margin: 0 0 6px; font-size: .9rem; }
    .navy { background: var(--navy); color: #fff; } .navy h3 { color: #fff; }
    .soft { background: var(--peach); } .soft p { color: var(--navy); }
    .tools { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 24px; }
    .tools a { display: grid; gap: 6px; background: var(--peach); border-radius: 12px; padding: 18px 28px; text-decoration: none; min-height: 44px; transition: background .15s; }
    .tools a:hover { background: var(--rose); } .tools a.here { background: #f2cd9e; }
    .tools strong { font-family: var(--font-head); font-size: 1.1rem; } .tools span { font-size: .8rem; }
    @media (max-width: 760px) { .two { grid-template-columns: minmax(0, 1fr); } }
  `],
})
export class HubNext {
  @Input() current = '';
  readonly tools = [
    { key: 'meter', name: 'Anxiety Meter Test', text: 'A 2-minute check-in.', link: '/hub/anxiety-meter' },
    { key: 'sample', name: 'Sample Journal Pages', text: 'Peek inside the journal.', link: '/hub/sample-pages' },
    { key: 'prompts', name: 'Reflection Prompts', text: 'One question a day.', link: '/hub/reflection-prompts' },
    { key: 'mood', name: 'Mood Mirror', text: 'Name how you feel.', link: '/hub/mood-mirror' },
    { key: 'progress', name: 'My Progress', text: 'See your check-ins over time.', link: '/hub/progress' },
  ];
}
