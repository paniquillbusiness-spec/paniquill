import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="section section--peach">
      <div class="container split">
        <div>
          <h1>Turning Panic Into Pages, And Pages Into Peace</h1>
          <p>Paniquill blends gentle technology, human understanding and mindful journaling to help you slow down, reflect and breathe a little easier.</p>
          <a routerLink="/therapy" class="btn">Explore Therapy</a>
        </div>
        <div class="img-ph big">Add a photo of the team or community</div>
      </div>
    </section>

    <section class="section">
      <div class="container split">
        <div class="img-ph big">Add a photo of the author with the journal</div>
        <div>
          <h2>Our Story</h2>
          <p>Paniquill began as a heartfelt attempt to make anxiety management feel gentler, more personal and more human. It is more than just journaling: it is about slowing down, reflecting and finding calm amid chaos.</p>
          <p>Through guided prompts and mindful exercises, Paniquill helps you:</p>
          <ul>
            <li>Understand your emotional triggers</li>
            <li>Build self-awareness and acceptance</li>
            <li>Track your moods and patterns over time</li>
            <li>Cultivate mindfulness and emotional balance</li>
          </ul>
        </div>
      </div>
    </section>

    <section class="section section--cream">
      <div class="container">
        <h2>Mission</h2>
        <p>Our mission is to provide a structured and supportive journaling experience that empowers individuals to build lasting habits of mindfulness, reflection and emotional regulation, while spreading awareness about the importance of mental health and holistic well-being.</p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <h2>Our Approach: Science Meets Soul</h2>
        <div class="grid grid--3">
          <article class="card"><h3>Reflect</h3><p>Guided journaling tools for self-awareness.</p></article>
          <article class="card"><h3>Reframe</h3><p>CBT-inspired prompts and reflections.</p></article>
          <article class="card"><h3>Reconnect</h3><p>Therapy and digital companions for ongoing support.</p></article>
        </div>
      </div>
    </section>

    <section class="section section--peach center">
      <div class="container">
        <h2>Begin Your Calm Journey Today</h2>
        <div class="row" style="justify-content:center">
          <a routerLink="/hub" class="btn">Start Journaling</a>
          <a routerLink="/therapy" class="btn btn--ghost">Book A Therapy Session</a>
        </div>
      </div>
    </section>
  `,
  styles: [`.big { min-height: 320px; }`],
})
export class AboutPage {}
