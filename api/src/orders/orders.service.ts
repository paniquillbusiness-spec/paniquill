import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { postcodeOk } from '../common/countries';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProductsService } from '../products/products.service';
import { User } from '../users/user.entity';
import { PaymentsService } from '../payments/payments.service';
import { SettingsService } from '../settings/settings';
import { ConfigService } from '@nestjs/config';
import { MailService } from '../mail/mail.service';
import { Order, OrderStatus } from './order.entity';
import { CreateOrderDto } from './orders.dto';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order) private readonly repo: Repository<Order>,
    private readonly products: ProductsService,
    private readonly payments: PaymentsService,
    private readonly settings: SettingsService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  async getMine(user: User, id: string) {
    const o = await this.repo.findOne({ where: { id, user: { id: user.id } } });
    if (!o) throw new NotFoundException('Order not found');
    return o;
  }

  /** Step 1 of paying: ask Razorpay for an order for the amount WE calculated. */
  async startPayment(user: User, id: string) {
    const o = await this.getMine(user, id);
    if (o.status !== 'pending') throw new BadRequestException('This order is not waiting for payment');
    if (!o.gatewayOrderId) {
      const g = await this.payments.createOrder(o.totalPaise, o.id);
      o.gatewayOrderId = g.id;
      await this.repo.save(o);
    }
    return { keyId: this.payments.keyId, gatewayOrderId: o.gatewayOrderId, amountPaise: o.totalPaise, orderId: o.id };
  }

  /** Step 2: the browser reports success; we only believe it if the signature checks out. */
  async verifyPayment(user: User, id: string, gatewayOrderId: string, paymentId: string, signature: string) {
    const o = await this.getMine(user, id);
    if (!o.gatewayOrderId || o.gatewayOrderId !== gatewayOrderId || !this.payments.verifyCheckout(gatewayOrderId, paymentId, signature)) {
      throw new BadRequestException('We could not verify this payment');
    }
    return this.markPaid(o, paymentId);
  }

  async markPaidByGatewayOrder(gatewayOrderId: string, paymentId: string) {
    const o = await this.repo.findOne({ where: { gatewayOrderId }, relations: { user: true } });
    if (o) await this.markPaid(o, paymentId);
  }

  /** Safe to call twice (verify + webhook): only the first call changes anything. */
  private async markPaid(o: Order, paymentId: string) {
    const res = await this.repo.createQueryBuilder().update(Order).set({ status: 'paid', paymentRef: paymentId, paidAt: new Date() }).where("id = :id AND status = 'pending'", { id: o.id }).execute();
    const fresh = await this.repo.findOneOrFail({ where: { id: o.id }, relations: { user: true } });
    if (res.affected) {
      await this.products.decrementStock(fresh.items);
      if (fresh.couponCode) await this.settings.useCouponByCode(fresh.couponCode);
      if (fresh.user?.email) {
        const lines = fresh.items.map((i) => `${i.qty} x ${i.name}`).join('<br>');
        await this.mail.send({
          to: fresh.user.email,
          subject: `Your Paniquill order ${fresh.id.slice(0, 8)} is confirmed`,
          html: `<p>Hi ${fresh.user.name},</p><p>Thank you, your payment was received.</p><p>${lines}</p><p>Total: Rs ${(fresh.totalPaise / 100).toLocaleString('en-IN')}</p><p>We will email you again when it ships.</p>`,
        });
      }
      // Tell the shop owner so a new order is never missed.
      const admin = this.config.get<string>('ADMIN_EMAIL');
      if (admin) {
        const lines = fresh.items.map((i) => `${i.qty} x ${i.name}`).join('<br>');
        await this.mail.send({
          to: admin,
          subject: `New paid order ${fresh.id.slice(0, 8)}: Rs ${(fresh.totalPaise / 100).toLocaleString('en-IN')}`,
          html: `<p>A new order was paid.</p><p>${lines}</p><p>Open the Orders page in the admin area to add shipping details.</p>`,
        }).catch(() => false);
      }
    }
    const { user: _u, ...publicOrder } = fresh;
    return publicOrder;
  }

  /** Prices always come from the database, never from the browser. */
  async create(user: User, dto: CreateOrderDto) {
    const ids = [...new Set(dto.items.map((i) => i.productId))];
    const found = await this.products.findManyByIds(ids);
    const byId = new Map(found.map((p) => [p.id, p]));

    let total = 0;
    const items = dto.items.map((line) => {
      const p = byId.get(line.productId);
      if (!p || !p.active) throw new BadRequestException('A product in your cart is no longer available');
      if (p.stock < line.qty) throw new BadRequestException(`Only ${p.stock} left of ${p.name}`);
      total += p.pricePaise * line.qty;
      return { productId: p.id, name: p.name, qty: line.qty, unitPaise: p.pricePaise };
    });

    // Shipping countries the owner has switched on; India pincodes must be 6 digits.
    const allowed = await this.settings.shipCountries();
    const checkAddr = (a: { country?: string; pincode: string }, who: string) => {
      a.country = a.country || 'IN';
      if (!allowed.includes(a.country)) throw new BadRequestException(`We do not ship to that country yet${who}`);
      if (!postcodeOk(a.country, a.pincode)) throw new BadRequestException(a.country === 'IN' ? `Enter a valid 6-digit pincode${who}` : `Enter a valid postcode${who}`);
    };
    checkAddr(dto.address, '');
    let gift: { message: string; recipient: typeof dto.address | null; hidePrices: boolean } | null = null;
    if (dto.gift) {
      const boxy = found.some((p) => /box|bundle/.test(p.slug));
      if (!boxy) throw new BadRequestException('Gift options are available with Care in a Box');
      if (dto.gift.recipient) checkAddr(dto.gift.recipient, ' for the gift recipient');
      gift = { message: (dto.gift.message ?? '').replace(/<[^>]*>/g, '').trim(), recipient: dto.gift.recipient ?? null, hidePrices: !!dto.gift.hidePrices };
    }

    // Discount (only if the admin created a code) and GST (only if the admin switched it on): always worked out here on the server.
    const subtotal = total;
    let discount = 0; let couponCode: string | null = null;
    if (dto.couponCode) { const r = await this.settings.priceCoupon(dto.couponCode, subtotal); discount = r.discountPaise; couponCode = r.coupon.code; }
    const tax = await this.settings.tax();
    const gst = tax.gstEnabled ? Math.round(((subtotal - discount) * tax.gstPercent) / 100) : 0;
    return this.repo.save(this.repo.create({ user, items, address: dto.address, gift, subtotalPaise: subtotal, discountPaise: discount, gstPaise: gst, couponCode, totalPaise: subtotal - discount + gst, status: 'pending', paymentRef: null }));
  }

  mine(user: User) {
    return this.repo.find({ where: { user: { id: user.id } }, order: { createdAt: 'DESC' } });
  }

  listAll() {
    return this.repo.find({ relations: { user: true }, order: { createdAt: 'DESC' }, take: 200 });
  }

  count() {
    return this.repo.count();
  }

  async revenuePaise() {
    const row = await this.repo
      .createQueryBuilder('o')
      .select('COALESCE(SUM(o.totalPaise), 0)', 'sum')
      .where("o.status IN ('paid', 'shipped', 'delivered')")
      .getRawOne<{ sum: string }>();
    return Number(row?.sum ?? 0);
  }

  async setStatus(id: string, status: OrderStatus, ship?: { carrier?: string; trackingId?: string }) {
    const order = await this.repo.findOne({ where: { id }, relations: ['user'] });
    if (!order) throw new NotFoundException('Order not found');
    const becameShipped = status === 'shipped' && order.status !== 'shipped';
    if (status === 'delivered' && order.status !== 'delivered') order.deliveredAt = new Date();
    order.status = status;
    if (ship?.carrier !== undefined) order.carrier = ship.carrier || null;
    if (ship?.trackingId !== undefined) order.trackingId = ship.trackingId || null;
    const saved = await this.repo.save(order);
    if (becameShipped && order.user?.email) {
      const track = order.trackingId ? ` Courier: ${order.carrier ?? 'see tracking'}, tracking number ${order.trackingId}.` : '';
      await this.mail.send({ to: order.user.email, subject: 'Your Paniquill order is on its way', html: `<p>Hi ${order.user.name ?? ''},</p><p>Your order has shipped.${track}</p>` }).catch(() => false);
    }
    return saved;
  }

  /** Full refund of a paid order through Razorpay. Cancels the order and returns the items to stock. */
  async refund(id: string) {
    const order = await this.repo.findOne({ where: { id }, relations: ['user'] });
    if (!order) throw new NotFoundException('Order not found');
    if (!['paid', 'shipped', 'delivered'].includes(order.status) || !order.paymentRef) throw new BadRequestException('Only paid orders can be refunded');
    if (order.refundedAt) throw new BadRequestException('This order was already refunded');
    // Claim the refund first so a double click cannot send the money twice.
    const claim = await this.repo.createQueryBuilder().update(Order).set({ refundedAt: new Date() }).where('id = :id AND "refundedAt" IS NULL', { id }).execute();
    if (!claim.affected) throw new BadRequestException('This order was already refunded');
    let refundRef: string;
    try {
      refundRef = await this.payments.refund(order.paymentRef, order.totalPaise);
    } catch (e) {
      await this.repo.update(id, { refundedAt: null });
      throw e;
    }
    await this.repo.update(id, { refundedPaise: order.totalPaise, refundRef, status: 'cancelled' });
    await this.products.incrementStock(order.items);
    if (order.user?.email) {
      await this.mail.send({
        to: order.user.email,
        subject: `Your Paniquill order ${order.id.slice(0, 8)} was refunded`,
        html: `<p>Hi ${order.user.name ?? ''},</p><p>We have refunded Rs ${(order.totalPaise / 100).toLocaleString('en-IN')} to your original payment method. Banks usually take 5 to 7 working days to show it.</p>`,
      }).catch(() => false);
    }
    return this.repo.findOneOrFail({ where: { id } });
  }
}
