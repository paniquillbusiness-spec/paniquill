import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="section section--peach center">
      <div class="container stack" style="justify-items:center">
        <p class="eyebrow">Error 404</p>
        <h1>This page took a deep breath and wandered off</h1>
        <p>That page does not exist, but your calm space is one click away.</p>
        <div class="row" style="justify-content:center"><a routerLink="/" class="btn">Back to home</a><a routerLink="/contact" class="btn btn--ghost">Contact us</a></div>
      </div>
    </section>
  `,
})
export class NotFoundPage {}
