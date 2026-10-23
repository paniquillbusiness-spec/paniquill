import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';

/** The only file that talks to Razorpay. Amounts are in paise. No SDK needed: just their REST API. */
@Injectable()
export class PaymentsService {
  private readonly log = new Logger('Payments');
  constructor(private readonly config: ConfigService) {}

  get keyId() { return this.config.get<string>('RAZORPAY_KEY_ID') ?? ''; }
  private get keySecret() { return this.config.get<string>('RAZORPAY_KEY_SECRET') ?? ''; }
  /** Overridable only so tests can use a stand-in server. */
  private get base() { return this.config.get<string>('RAZORPAY_API_URL') ?? 'https://api.razorpay.com/v1'; }
  get configured() { return !!this.keyId && !!this.keySecret; }

  async createOrder(amountPaise: number, receipt: string): Promise<{ id: string }> {
    if (!this.configured) throw new ServiceUnavailableException('Online payments are not switched on yet.');
    let res: Response;
    try {
      res = await fetch(`${this.base}/orders`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Basic ' + Buffer.from(`${this.keyId}:${this.keySecret}`).toString('base64') },
        body: JSON.stringify({ amount: amountPaise, currency: 'INR', receipt: receipt.slice(0, 40) }),
      });
    } catch (e) {
      this.log.error(`Razorpay unreachable: ${(e as Error).message}`);
      throw new ServiceUnavailableException('The payment service is not reachable right now. Please try again in a moment.');
    }
    if (!res.ok) { this.log.error(`Razorpay order failed: ${res.status}`); throw new BadRequestException('Could not start the payment. Please try again.'); }
    return (await res.json()) as { id: string };
  }

  /** Refunds (all or part of) a captured payment. Returns the refund id. */
  async refund(paymentId: string, amountPaise: number): Promise<string> {
    if (!this.configured) throw new ServiceUnavailableException('Online payments are not switched on yet.');
    let res: Response;
    try {
      res = await fetch(`${this.base}/payments/${encodeURIComponent(paymentId)}/refund`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Basic ' + Buffer.from(`${this.keyId}:${this.keySecret}`).toString('base64') },
        body: JSON.stringify({ amount: amountPaise }),
      });
    } catch (e) {
      this.log.error(`Razorpay unreachable for refund: ${(e as Error).message}`);
      throw new ServiceUnavailableException('The refund could not be sent right now. Please try again in a moment.');
    }
    if (!res.ok) { this.log.error(`Razorpay refund failed: ${res.status}`); throw new BadRequestException('The refund could not be processed. Please contact support.'); }
    return ((await res.json()) as { id: string }).id;
  }

  private safeEqual(a: string, b: string) {
    const x = Buffer.from(a), y = Buffer.from(b);
    return x.length === y.length && timingSafeEqual(x, y);
  }

  /** Checkout signature: HMAC-SHA256 of "order_id|payment_id" with the key secret. */
  verifyCheckout(orderId: string, paymentId: string, signature: string) {
    if (!this.configured) return false;
    return this.safeEqual(createHmac('sha256', this.keySecret).update(`${orderId}|${paymentId}`).digest('hex'), signature);
  }

  /** Webhook signature: HMAC-SHA256 of the raw request body with the webhook secret. */
  verifyWebhook(rawBody: Buffer | undefined, signature: string | undefined) {
    const secret = this.config.get<string>('RAZORPAY_WEBHOOK_SECRET');
    if (!secret || !rawBody || !signature) return false;
    return this.safeEqual(createHmac('sha256', secret).update(rawBody).digest('hex'), signature);
  }
}
