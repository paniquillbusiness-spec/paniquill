import { BadRequestException, Body, Controller, Headers, HttpCode, Post, Req, RawBodyRequest } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Request } from 'express';
import { BookingService } from '../booking/booking.service';
import { OrdersService } from '../orders/orders.service';
import { PlansService } from '../plans/plans';
import { PaymentsService } from './payments.service';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService, private readonly orders: OrdersService, private readonly plans: PlansService, private readonly bookings: BookingService) {}

  /** Razorpay calls this when a payment succeeds, even if the customer closed the browser. */
  @SkipThrottle()
  @HttpCode(200)
  @Post('webhook')
  async webhook(@Req() req: RawBodyRequest<Request>, @Headers('x-razorpay-signature') sig: string | undefined, @Body() body: any) {
    if (!this.payments.verifyWebhook(req.rawBody, sig)) throw new BadRequestException('Bad signature');
    const entity = body?.payload?.payment?.entity;
    if ((body?.event === 'payment.captured' || body?.event === 'order.paid') && entity?.order_id && entity?.id) {
      const oid = entity.order_id as string; const pid = entity.id as string;
      if (!(await this.plans.markPaidByGatewayOrder(oid, pid)) && !(await this.bookings.markPaidByGatewayOrder(oid, pid))) await this.orders.markPaidByGatewayOrder(oid, pid);
    }
    return { ok: true };
  }
}
