import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { AuthUser, ContactMessage, Order, Product } from '../models';
import { SITE, rupees } from '../site';

type Tab = 'orders' | 'users' | 'products' | 'messages';

@Component({
  standalone: true,
  imports: [DatePipe],
  template: `
    <section class="section">
      <div class="container">
        <h1>Admin</h1>

        @if (stats(); as s) {
          <div class="grid grid--4">
            <div class="card"><p class="muted">Users</p><h2>{{ s.users }}</h2></div>
            <div class="card"><p class="muted">Orders</p><h2>{{ s.orders }}</h2></div>
            <div class="card"><p class="muted">Revenue (paid/shipped)</p><h2>{{ rupees(s.revenuePaise) }}</h2></div>
            <div class="card"><p class="muted">Messages</p><h2>{{ s.messages }}</h2></div>
          </div>
        }

        <p></p>
        <div class="row">
          @for (t of tabs; track t) {
            <button type="button" class="btn btn--sm" [class.btn--ghost]="tab() !== t" (click)="open(t)">{{ t }}</button>
          }
        </div>
        @if (error()) { <p class="error">{{ error() }}</p> }
        <p class="muted small">Private journal entries, moods and chats are never shown here.</p>

        <div class="table-wrap">
          @switch (tab()) {
            @case ('orders') {
              <table>
                <tr><th>Date</th><th>Customer</th><th>Items</th><th>Total</th><th>Ship to</th><th>Status</th></tr>
                @for (o of orders(); track o.id) {
                  <tr>
                    <td>{{ o.createdAt | date: 'medium' }}</td>
                    <td>{{ o.user?.name }}<br><span class="muted">{{ o.user?.email }}</span></td>
                    <td>@for (i of o.items; track i.productId) { {{ i.qty }} × {{ i.name }}<br> }</td>
                    <td>{{ rupees(o.totalPaise) }}</td>
                    <td>{{ o.address.name }}, {{ o.address.line1 }}, {{ o.address.city }}, {{ o.address.state }} {{ o.address.pincode }}<br>{{ o.address.phone }}</td>
                    <td>
                      <select [value]="o.status" (change)="setStatus(o, $event)">
                        @for (s of statuses; track s) { <option [value]="s" [selected]="s === o.status">{{ s }}</option> }
                      </select>
                    </td>
                  </tr>
                }
              </table>
            }
            @case ('users') {
              <table>
                <tr><th>Name</th><th>Email</th><th>Role</th><th>Hub access</th></tr>
                @for (u of users(); track u.id) {
                  <tr><td>{{ u.name }}</td><td>{{ u.email }}</td><td>{{ u.role }}</td>
                    <td>{{ u.access.status }} ({{ u.access.daysLeft }} days left)</td></tr>
                }
              </table>
            }
            @case ('products') {
              <table>
                <tr><th>Name</th><th>Price</th><th>MRP</th><th>Stock</th><th>Active</th></tr>
                @for (p of products(); track p.id) {
                  <tr><td>{{ p.name }}</td><td>{{ rupees(p.pricePaise) }}</td><td>{{ rupees(p.mrpPaise) }}</td><td>{{ p.stock }}</td><td>{{ p.active ? 'Yes' : 'No' }}</td></tr>
                }
              </table>
              <p class="muted small">Editing products from this screen comes next. The API already supports it (PATCH /api/products/:id).</p>
            }
            @case ('messages') {
              <table>
                <tr><th>Date</th><th>Topic</th><th>From</th><th>Message</th></tr>
                @for (m of messages(); track m.id) {
                  <tr><td>{{ m.createdAt | date: 'medium' }}</td><td>{{ m.topic }}</td>
                    <td>{{ m.name }}<br>{{ m.email }}<br>{{ m.phone }}</td><td>{{ m.message }}</td></tr>
                }
              </table>
            }
          }
        </div>
      </div>
    </section>
  `,
  styles: [`.small { font-size: .85rem; } .btn { text-transform: capitalize; }`],
})
export class AdminPage {
  private readonly http = inject(HttpClient);
  readonly rupees = rupees;
  readonly tabs: Tab[] = ['orders', 'users', 'products', 'messages'];
  readonly statuses = ['pending', 'paid', 'shipped', 'cancelled'];
  readonly tab = signal<Tab>('orders');
  readonly error = signal('');
  readonly stats = signal<{ users: number; orders: number; revenuePaise: number; messages: number } | null>(null);
  readonly orders = signal<Order[]>([]);
  readonly users = signal<AuthUser[]>([]);
  readonly products = signal<Product[]>([]);
  readonly messages = signal<ContactMessage[]>([]);

  constructor() {
    this.get('stats', this.stats);
    this.open('orders');
  }

  open(t: Tab) {
    this.tab.set(t);
    switch (t) {
      case 'orders': this.get<Order[]>('orders', this.orders); break;
      case 'users': this.get<AuthUser[]>('users', this.users); break;
      case 'products': this.get<Product[]>('products', this.products); break;
      case 'messages': this.get<ContactMessage[]>('messages', this.messages); break;
    }
  }

  setStatus(o: Order, e: Event) {
    const status = (e.target as HTMLSelectElement).value;
    this.http.patch(`${SITE.apiBase}/admin/orders/${o.id}/status`, { status }).subscribe({
      next: () => this.orders.update((list) => list.map((x) => (x.id === o.id ? { ...x, status: status as Order['status'] } : x))),
      error: () => this.error.set('Could not update the order status.'),
    });
  }

  private get<T>(path: string, target: { set(v: T): void }) {
    this.error.set('');
    this.http.get<T>(`${SITE.apiBase}/admin/${path}`).subscribe({
      next: (v) => target.set(v),
      error: () => this.error.set('Could not load data from the server.'),
    });
  }
}
