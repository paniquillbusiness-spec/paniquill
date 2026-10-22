import { Injectable, computed, effect, signal } from '@angular/core';
import { Product } from './models';

export interface CartLine {
  productId: string;
  slug: string;
  name: string;
  unitPaise: number;
  mrpPaise: number;
  qty: number;
}

const KEY = 'paniquill_cart';

@Injectable({ providedIn: 'root' })
export class CartService {
  readonly lines = signal<CartLine[]>(this.load());
  readonly count = computed(() => this.lines().reduce((n, l) => n + l.qty, 0));
  readonly total = computed(() => this.lines().reduce((n, l) => n + l.unitPaise * l.qty, 0));
  readonly mrpTotal = computed(() => this.lines().reduce((n, l) => n + l.mrpPaise * l.qty, 0));

  constructor() {
    effect(() => {
      try { localStorage.setItem(KEY, JSON.stringify(this.lines())); } catch { /* storage unavailable */ }
    });
  }

  add(p: Product, qty = 1) {
    this.lines.update((ls) => {
      const existing = ls.find((l) => l.productId === p.id);
      if (existing) return ls.map((l) => (l === existing ? { ...l, qty: Math.min(20, l.qty + qty) } : l));
      return [...ls, { productId: p.id, slug: p.slug, name: p.name, unitPaise: p.pricePaise, mrpPaise: p.mrpPaise, qty }];
    });
  }

  setQty(productId: string, qty: number) {
    if (qty < 1) return this.remove(productId);
    this.lines.update((ls) => ls.map((l) => (l.productId === productId ? { ...l, qty: Math.min(20, qty) } : l)));
  }

  remove(productId: string) {
    this.lines.update((ls) => ls.filter((l) => l.productId !== productId));
  }

  clear() {
    this.lines.set([]);
  }

  private load(): CartLine[] {
    try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
  }
}
