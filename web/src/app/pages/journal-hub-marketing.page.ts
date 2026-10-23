import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="section section--peach">
      <div class="container split">
        <div class="stack">
          <h1>Journal Hub</h1>
          <p class="lead">Gentle self-care tools that sit beside your Paniquill journal. Check in with yourself, reflect on a prompt, and notice how your week is going.</p>
          <div class="row"><a routerLink="/signup" class="btn">Start your 7-day free trial</a><a routerLink="/login" class="btn btn--ghost">I already have an account</a></div>
        </div>
        <img class="pic" src="/images/home/find-help.webp" alt="A woman relaxing with a journal" loading="eager">
      </div>
    </section>
    <section class="section">
      <div class="container stack stack--lg">
        <h2 class="center">What is inside</h2>
        <div class="grid grid--4">
          @for (t of tools; track t.name) { <article class="card stack"><h3>{{ t.name }}</h3><p class="m0">{{ t.text }}</p></article> }
        </div>
        <p class="notice center">The Anxiety Meter is a self-check, not a diagnosis. Your entries are private to you.</p>
      </div>
    </section>
  `,
  styles: [`.pic { width: 100%; aspect-ratio: 4/3; object-fit: cover; border-radius: var(--radius); } .m0 { margin: 0; } h3 { font-size: 1.3rem; margin: 0; }`],
})
export class JournalHubMarketingPage {
  readonly tools = [
    { name: 'Anxiety Meter Test', text: 'A short private check-in (GAD-7) to understand how you have been feeling.' },
    { name: 'Sample Journal Pages', text: 'Peek inside the 90-day journal and try a prompt.' },
    { name: 'Reflection Prompts', text: 'One gentle question a day to write about.' },
    { name: 'Mood Mirror', text: 'Name what you feel and watch your week take shape.' },
  ];
}
