import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="hero">
      <div class="container">
        <h1>Therapy That Listens<br>And Understands</h1>
        <p>Healing starts when you feel safe and supported. Paniquill connects you with certified therapists and gentle tools to ease anxiety and stress at your pace.</p>
        <a routerLink="/contact" class="btn btn--ghost">Find My Therapist</a>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <h2>Your Path To Healing, Simplified</h2>
        <div class="grid grid--3">
          @for (s of steps; track s.title) {
            <article class="card"><h3>{{ s.title }}</h3><p>{{ s.text }}</p></article>
          }
        </div>
      </div>
    </section>

    <section class="section section--peach">
      <div class="container">
        <h2 class="center">Why People Trust Paniquill</h2>
        <div class="grid grid--4">
          @for (t of trust; track t.title) {
            <article class="card card--navy"><h3>{{ t.title }}</h3><p>{{ t.text }}</p></article>
          }
        </div>
      </div>
    </section>

    <section class="section center">
      <div class="container">
        <h2>Meet The Minds And Hearts Behind Your Healing</h2>
        <p class="muted">Therapist profiles, filters and online booking arrive in the next phase. For now, tell us what you need and we will match you personally.</p>
        <a routerLink="/contact" class="btn">Book My Session</a>
      </div>
    </section>
  `,
  styles: [`.hero { background: linear-gradient(120deg, #efd9c9, #d6c3b3); padding: clamp(60px, 10vw, 130px) 0; } .hero p { max-width: 52ch; }`],
})
export class TherapyPage {
  readonly steps = [
    { title: 'Tell Us How You Feel', text: 'Answer a few mindful questions to help our team understand your needs.' },
    { title: 'Find Your Therapist', text: 'We pair you with the right expert based on your goals and comfort level.' },
    { title: 'Begin Your Journey', text: 'Choose your slot, connect securely and start finding calm, one session at a time.' },
  ];
  readonly trust = [
    { title: 'Certified Experts', text: 'Handpicked therapists specialising in anxiety and emotional regulation.' },
    { title: 'Tailored Support', text: 'Every session adapts to your story and comfort zone.' },
    { title: 'Confidential & Secure', text: 'Private sessions, always safe.' },
    { title: 'Holistic Healing', text: 'We blend mindfulness, journaling and therapy for deep emotional clarity.' },
  ];
}
