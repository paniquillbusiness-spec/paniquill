import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="section center">
      <div class="container">
        <h1>Page not found</h1>
        <p>That page does not exist, but your calm space is one click away.</p>
        <a routerLink="/" class="btn">Back to home</a>
      </div>
    </section>
  `,
})
export class NotFoundPage {}
