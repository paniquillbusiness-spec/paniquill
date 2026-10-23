import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { SITE } from './site';

/** Downloads an invoice PDF (the request carries the login token, so only the order's owner can get it). */
@Injectable({ providedIn: 'root' })
export class InvoiceService {
  private readonly http = inject(HttpClient);
  readonly busy = signal('');
  readonly error = signal('');
  download(orderId: string) {
    this.busy.set(orderId); this.error.set('');
    this.http.get(`${SITE.apiBase}/orders/${orderId}/invoice`, { responseType: 'blob' }).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = `paniquill-invoice-${orderId.slice(0, 8)}.pdf`; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        this.busy.set('');
      },
      error: () => { this.error.set('We could not download the invoice. Please try again.'); this.busy.set(''); },
    });
  }
}
