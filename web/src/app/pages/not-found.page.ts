import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** 404 (Figma Final Version "New / 404" 3004:790). */
@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="nf">
      <div class="container in">
        <h1><span class="big">404</span><span class="sub">This page took a deep breath and wandered off</span></h1>
        <p>Let us help you find your way back.</p>
        <div class="row"><a routerLink="/" class="btn">Back to home</a><a routerLink="/shop" class="btn btn--ghost">Shop</a></div>
      </div>
    </section>
  `,
  styles: [`
    .nf { background: var(--peach); padding-block: clamp(80px, 10vw, 150px) clamp(80px, 9vw, 130px); }
    .in { display: grid; justify-items: center; text-align: center; gap: 14px; }
    h1 { margin: 0; display: grid; gap: 18px; }
    .big { font-size: clamp(4rem, 7vw, 6rem); line-height: 1; }
    .sub { font-size: clamp(1.4rem, 2.2vw, 2rem); }
    p { margin: 0; color: var(--muted); }
    .row { justify-content: center; margin-top: 8px; }
  `],
})
export class NotFoundPage {}
