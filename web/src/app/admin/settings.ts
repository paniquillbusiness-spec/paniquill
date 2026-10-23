import { Component, inject, signal } from '@angular/core';
import { AdminApi } from './admin-api';
import { rupees } from '../site';

@Component({
  standalone: true,
  template: `
    <div class="adm-head"><h2>Settings</h2></div>
    <form class="adm-form card card--white ships" (submit)="$event.preventDefault(); saveShips()">
      <h3>Shipping countries</h3>
      <p class="muted">Where customers can have orders delivered. India only at launch; switch more on when you are ready to ship there. Shipping stays free.</p>
      <div class="cgrid">
        @for (c of allCountries(); track c.code) { <label class="check"><input type="checkbox" [checked]="ships().includes(c.code)" (change)="toggleShip(c.code)" [disabled]="c.code === 'IN'"> <span>{{ c.name }}</span></label> }
      </div>
      <div><button class="btn" type="submit">Save shipping countries</button></div>
    </form>
    <form class="adm-form card card--white" (submit)="$event.preventDefault(); saveTax(g.checked, +p.value)">
      <h3>GST</h3>
      <p class="muted">Leave GST off until you are registered. When on, GST is added at checkout on top of the discounted price.</p>
      <label class="check"><input #g type="checkbox" [checked]="gst().gstEnabled"> <span>Charge GST</span></label>
      <label class="field"><span>GST percent</span><input #p type="number" min="0" max="40" [value]="gst().gstPercent"></label>
      <div><button class="btn" type="submit">Save GST settings</button></div>
    </form>

    <div class="adm-head" style="margin-top:40px"><h2>Discount codes</h2></div>
    <p class="muted">There is no discount unless you create a code here. The server works out the discount; customers cannot change it.</p>
    <div class="table-wrap">
      <table class="adm-table">
        <thead><tr><th>Code</th><th>Discount</th><th>Used</th><th>Expires</th><th>Status</th><th></th></tr></thead>
        <tbody>
        @for (c of coupons(); track c.id) {
          <tr>
            <td><strong>{{ c.code }}</strong></td>
            <td>{{ c.percentOff ? c.percentOff + '%' : rupees(c.amountOffPaise) }}</td>
            <td>{{ c.used }}{{ c.maxUses ? ' / ' + c.maxUses : '' }}</td>
            <td>{{ c.expiresAt ? c.expiresAt.slice(0, 10) : 'No end date' }}</td>
            <td>{{ c.active ? 'On' : 'Off' }}</td>
            <td><div class="row">
              <button type="button" class="btn btn--sm btn--ghost" (click)="toggle(c)">{{ c.active ? 'Turn off' : 'Turn on' }}</button>
              <button type="button" class="btn btn--sm btn--danger" (click)="remove(c)">Delete</button></div></td>
          </tr>
        } @empty { <tr><td colspan="6" class="muted">No codes yet.</td></tr> }
        </tbody>
      </table>
    </div>
    <form class="adm-form card card--white" style="margin-top:16px" #f (submit)="$event.preventDefault(); add(cd.value, pc.value, am.value, mx.value, ex.value); f.reset()">
      <h3>New code</h3>
      <div class="two">
        <label class="field"><span>Code</span><input #cd required minlength="3" maxlength="30" autocapitalize="characters"></label>
        <label class="field"><span>Percent off</span><input #pc type="number" min="0" max="100"></label>
        <label class="field"><span>Or rupees off</span><input #am type="number" min="0"></label>
        <label class="field"><span>Max uses</span><input #mx type="number" min="1"></label>
        <label class="field"><span>Ends on</span><input #ex type="date"></label>
      </div>
      <div><button class="btn" type="submit">Create code</button></div>
    </form>
  `,
  styles: [`.ships { margin-bottom: 24px; } .cgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 4px 16px; }`],
})
export class SettingsAdmin {
  private readonly api = inject(AdminApi);
  readonly gst = signal({ gstEnabled: false, gstPercent: 0 });
  readonly coupons = signal<any[]>([]);
  readonly allCountries = signal<{ code: string; name: string }[]>([]); readonly ships = signal<string[]>(['IN']);
  toggleShip(c: string) { this.ships.update((l) => (l.includes(c) ? l.filter((x) => x !== c) : [...l, c])); }
  saveShips() { this.api.put<string[]>('ship-countries', { codes: this.ships() }).subscribe({ next: (r) => { this.ships.set(r); this.api.ok('Shipping countries saved.'); }, error: (e) => this.api.fail(e) }); }
  readonly rupees = rupees;
  constructor() {
    this.api.get<any>('settings').subscribe({ next: (r) => this.gst.set(r), error: (e) => this.api.fail(e) });
    this.loadCoupons();
    this.api.get<{ all: { code: string; name: string }[]; on: string[] }>('ship-countries').subscribe({ next: (r) => { this.allCountries.set(r.all); this.ships.set(r.on); }, error: (e) => this.api.fail(e) });
  }
  loadCoupons() { this.api.get<any[]>('coupons').subscribe({ next: (r) => this.coupons.set(r), error: (e) => this.api.fail(e) }); }
  saveTax(gstEnabled: boolean, gstPercent: number) {
    this.api.put<any>('settings', { gstEnabled, gstPercent: Math.round(gstPercent) || 0 }).subscribe({ next: (r) => { this.gst.set(r); this.api.ok('Settings saved.'); }, error: (e) => this.api.fail(e) });
  }
  add(code: string, pc: string, am: string, mx: string, ex: string) {
    const body: any = { code };
    if (+pc > 0) body.percentOff = Math.round(+pc); else body.amountOffPaise = Math.round(+am * 100);
    if (+mx > 0) body.maxUses = Math.round(+mx);
    if (ex) body.expiresAt = ex + 'T23:59:59+05:30';
    this.api.post('coupons', body).subscribe({ next: () => { this.api.ok('Code created.'); this.loadCoupons(); }, error: (e) => this.api.fail(e) });
  }
  toggle(c: any) { this.api.patch(`coupons/${c.id}`, { active: !c.active }).subscribe({ next: () => this.loadCoupons(), error: (e) => this.api.fail(e) }); }
  remove(c: any) {
    if (!confirm(`Delete code ${c.code}?`)) return;
    this.api.del(`coupons/${c.id}`).subscribe({ next: () => { this.api.ok('Code deleted.'); this.loadCoupons(); }, error: (e) => this.api.fail(e) });
  }
}
