import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE } from '../site';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="section section--peach">
      <div class="container container--narrow stack">
        <h1>Careers at Paniquill</h1>
        <p class="lead">We are a small team building gentle tools for anxiety care. There are no open roles listed right now.</p>
        <p>If you would like to work with us, write to <a [href]="'mailto:' + site.email">{{ site.email }}</a> and tell us a little about yourself. Therapists can also reach us through the collaboration form.</p>
        <div class="row"><a routerLink="/collaborate" class="btn">Collaborate with us</a><a routerLink="/contact" class="btn btn--ghost">Contact us</a></div>
      </div>
    </section>
  `,
})
export class CareersPage { readonly site = SITE; }
