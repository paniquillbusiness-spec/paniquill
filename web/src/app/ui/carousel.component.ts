import { AfterViewInit, Component, ElementRef, Input, OnDestroy, ViewChild, signal } from '@angular/core';

/**
 * On phones: a swipeable row with dots. On desktop: a normal grid with `cols` columns.
 * Put the cards inside as direct children.
 */
@Component({
  selector: 'pq-carousel',
  standalone: true,
  template: `
    <div class="track snap" #track tabindex="0" role="group" [attr.aria-label]="label" (scroll)="onScroll()" [style.--cols]="cols">
      <ng-content />
    </div>
    @if (count() > 1) {
      <div class="dots" role="tablist" [attr.aria-label]="label + ' pages'">
        @for (d of dotsArr(); track d) {
          <button type="button" role="tab" [class.on]="d === index()" [attr.aria-selected]="d === index()" [attr.aria-label]="'Go to item ' + (d + 1)" (click)="go(d)"></button>
        }
      </div>
    }
  `,
  styles: [`
    :host { display: block; }
    @media (min-width: 861px) {
      .track { display: grid; grid-template-columns: repeat(var(--cols, 3), minmax(0, 1fr)); overflow: visible; gap: clamp(16px, 2vw, 28px); }
      .track > ::ng-deep * { flex: none; }
      .dots { display: none; }
    }
    .track:focus-visible { outline-offset: 6px; }
  `],
})
export class CarouselComponent implements AfterViewInit, OnDestroy {
  @Input() cols = 3;
  @Input() label = 'Carousel';
  @ViewChild('track', { static: true }) track!: ElementRef<HTMLElement>;
  readonly count = signal(0);
  readonly index = signal(0);
  private mo?: MutationObserver;

  dotsArr() { return Array.from({ length: this.count() }, (_, i) => i); }

  ngAfterViewInit() {
    const update = () => this.count.set(this.track.nativeElement.children.length);
    update();
    if (typeof MutationObserver !== 'undefined') {
      this.mo = new MutationObserver(update);
      this.mo.observe(this.track.nativeElement, { childList: true });
    }
  }
  ngOnDestroy() { this.mo?.disconnect(); }

  onScroll() {
    const el = this.track.nativeElement;
    const first = el.children[0] as HTMLElement | undefined;
    if (!first) return;
    const step = first.offsetWidth + 16;
    this.index.set(Math.min(this.count() - 1, Math.max(0, Math.round(el.scrollLeft / step))));
  }

  go(i: number) {
    const el = this.track.nativeElement;
    const child = el.children[i] as HTMLElement | undefined;
    if (child) el.scrollTo({ left: child.offsetLeft - el.offsetLeft, behavior: 'smooth' });
  }
}
