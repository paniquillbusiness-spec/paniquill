import { Component, computed, signal } from '@angular/core';

interface Post { title: string; category: string; excerpt: string; date: string; minutes: number }

@Component({
  standalone: true,
  template: `
    <section class="section section--peach">
      <div class="container">
        <h1>Healing thoughts, shared with you</h1>
        <p>A safe space to pause, reflect and grow. Explore stories, tools and gentle reminders for your healing journey.</p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="row chips">
          @for (c of categories; track c) {
            <button type="button" class="btn btn--sm" [class.btn--ghost]="active() !== c" (click)="active.set(c)">{{ c }}</button>
          }
        </div>
        <p></p>
        <div class="grid grid--3">
          @for (p of visible(); track p.title) {
            <article class="card stack">
              <div class="img-ph">Add a cover photo</div>
              <p class="eyebrow">{{ p.category }}</p>
              <h3>{{ p.title }}</h3>
              <p class="muted">{{ p.excerpt }}</p>
              <p class="muted small">{{ p.date }} · {{ p.minutes }} min read</p>
            </article>
          }
        </div>
        <!-- Phase 2: move posts to the database so you can write them from the admin page. -->
      </div>
    </section>
  `,
  styles: [`.small { font-size: .85rem; margin: 0; } .chips { gap: 8px; }`],
})
export class BlogPage {
  readonly categories = ['All Posts', 'Anxiety & Overthinking', 'Self-Love', 'Mindfulness', 'Healing & Growth', 'Relationships', 'Stories'];
  readonly active = signal('All Posts');
  // Sample posts taken from the design. Replace with real articles.
  readonly posts: Post[] = [
    { title: 'How to Quiet Overthinking at Night', category: 'Anxiety & Overthinking', excerpt: 'Simple, science-backed ways to calm your mind, release the noise and finally get the rest you deserve.', date: 'June 22, 2026', minutes: 6 },
    { title: '15 Gentle Reminders for Hard Days', category: 'Self-Love', excerpt: 'Small truths to hold on to when everything feels heavy.', date: 'June 22, 2026', minutes: 6 },
    { title: 'The Power of Slowing Down', category: 'Mindfulness', excerpt: 'Why pausing is a skill, and how to practise it.', date: 'June 26, 2026', minutes: 5 },
    { title: 'Healing is Not Linear', category: 'Healing & Growth', excerpt: 'And that is okay.', date: 'July 15, 2026', minutes: 7 },
    { title: 'How to Set Boundaries Without Guilt', category: 'Relationships', excerpt: 'Protecting your peace without pushing people away.', date: 'July 20, 2026', minutes: 5 },
    { title: 'A Letter to You on the Hard Days', category: 'Stories', excerpt: 'A few kind words for a difficult moment.', date: 'Aug 10, 2026', minutes: 4 },
  ];
  readonly visible = computed(() => (this.active() === 'All Posts' ? this.posts : this.posts.filter((p) => p.category === this.active())));
}
