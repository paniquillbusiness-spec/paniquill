import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { SITE } from './site';

declare global { interface Window { Razorpay?: new (o: unknown) => { open(): void; on(ev: string, cb: () => void): void } } }

export interface Start { keyId: string; gatewayOrderId: string; amountPaise: number; planOrderId?: string; bookingId?: string }
export type PayResult = 'paid' | 'failed' | 'cancelled';

/** Opens Razorpay's checkout for an existing order. The server computes the amount and verifies the result. */
@Injectable({ providedIn: 'root' })
export class PayService {
  private readonly http = inject(HttpClient);

  private loadScript(): Promise<void> {
    if (window.Razorpay) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://checkout.razorpay.com/v1/checkout.js';
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Could not load the payment window. Check your connection and try again.'));
      document.head.appendChild(s);
    });
  }

  pay(orderId: string, who: { name: string; email: string; phone: string }): Promise<PayResult> {
    return this.run(`${SITE.apiBase}/orders/${orderId}/pay`, () => `${SITE.apiBase}/orders/${orderId}/verify`, who);
  }

  /** Buys a Journal Hub plan. */
  payPlan(planId: string, who: { name: string; email: string; phone: string }): Promise<PayResult> {
    return this.run(`${SITE.apiBase}/plans/${planId}/buy`, (s) => `${SITE.apiBase}/plans/orders/${s.planOrderId}/verify`, who);
  }

  /** Opens the payment window for a booking that the server has already created and priced. */
  payStarted(start: Start, verifyUrl: string, who: { name: string; email: string; phone: string }): Promise<PayResult> {
    return this.open(start, () => verifyUrl, who);
  }

  private async run(startUrl: string, verifyUrl: (s: Start) => string, who: { name: string; email: string; phone: string }): Promise<PayResult> {
    const start = await new Promise<Start>((res, rej) =>
      this.http.post<Start>(startUrl, {}).subscribe({
        next: res,
        error: (e) => rej(new Error(e.error?.message || 'Could not start the payment.')),
      }));
    return this.open(start, verifyUrl, who);
  }

  private async open(start: Start, verifyUrl: (s: Start) => string, who: { name: string; email: string; phone: string }): Promise<PayResult> {
    await this.loadScript();
    return new Promise<PayResult>((resolve) => {
      const rz = new window.Razorpay!({
        key: start.keyId,
        order_id: start.gatewayOrderId,
        amount: start.amountPaise,
        currency: 'INR',
        name: 'Paniquill',
        description: 'Your order',
        prefill: { name: who.name, email: who.email, contact: who.phone },
        theme: { color: '#003366' },
        handler: (r: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          this.http.post<unknown>(verifyUrl(start), r).subscribe({ next: () => resolve('paid'), error: () => resolve('failed') });
        },
        modal: { ondismiss: () => resolve('cancelled') },
      });
      rz.on('payment.failed', () => resolve('failed'));
      rz.open();
    });
  }
}
