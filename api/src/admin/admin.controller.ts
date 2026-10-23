import { Body, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { buildPackingSlip } from '../orders/invoice';
import { InjectRepository } from '@nestjs/typeorm';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Repository } from 'typeorm';
import { CurrentUser, JwtAuthGuard, Roles, RolesGuard, RequirePerm } from '../auth/guards';
import { User } from '../users/user.entity';
import { ContactMessage } from '../contact/contact-message.entity';
import { Order, OrderStatus } from '../orders/order.entity';
import { OrdersService } from '../orders/orders.service';
import { UpdateProductDto, UpsertProductDto } from '../products/products.dto';
import { ProductsService } from '../products/products.service';
import { UsersService } from '../users/users.service';

class SetStatusDto {
  @IsIn(['pending', 'paid', 'shipped', 'delivered', 'cancelled']) status: OrderStatus;
  @IsOptional() @IsString() carrier?: string;
  @IsOptional() @IsString() trackingId?: string;
}
class GrantDto { @IsInt() @Min(1) @Max(3650) days: number; }
class HandledDto { @IsBoolean() handled: boolean; }

/**
 * Admin API. It deliberately has no endpoint that returns journal entries,
 * mood check-ins or chat history: private writing stays private from staff.
 */
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class AdminController {
  constructor(
    private readonly users: UsersService,
    private readonly orders: OrdersService,
    private readonly products: ProductsService,
    @InjectRepository(ContactMessage) private readonly messages: Repository<ContactMessage>,
    @InjectRepository(Order) private readonly orderRepo: Repository<Order>,
  ) {}

  /** Dashboard numbers. Counts only, never private journal content. Money figures only for the owner, full and orders staff. */
  @RequirePerm('any') @Get('stats')
  async stats(@CurrentUser() me: User) {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const weekStart = new Date(now); weekStart.setHours(0, 0, 0, 0); weekStart.setDate(weekStart.getDate() - 6);
    const q = (sql: string, params: unknown[] = []) => this.orderRepo.query(sql, params);
    const [users, orders, revenuePaise, messages, monthRow, plansRow, trialRow, week, toShipRow, newMsgRow, lowRow, latest] = await Promise.all([
      this.users.count(), this.orders.count(), this.orders.revenuePaise(), this.messages.count(),
      q(`SELECT COUNT(*)::int n FROM orders WHERE "createdAt" >= $1 AND status IN ('paid','shipped','delivered')`, [monthStart]),
      q(`SELECT COUNT(*)::int n FROM users WHERE "planActiveUntil" > now()`),
      q(`SELECT COUNT(*)::int n FROM users WHERE "trialEndsAt" > now() AND ("planActiveUntil" IS NULL OR "planActiveUntil" <= now()) AND role = 'user'`),
      q(`SELECT to_char("createdAt" AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') d, COUNT(*)::int n FROM orders WHERE "createdAt" >= $1 AND status IN ('paid','shipped','delivered') GROUP BY 1`, [weekStart]),
      q(`SELECT COUNT(*)::int n FROM orders WHERE status = 'paid'`),
      q(`SELECT COUNT(*)::int n FROM contact_messages WHERE handled = false`).catch(() => [{ n: 0 }]),
      q(`SELECT COUNT(*)::int n FROM products WHERE active = true AND stock <= 5`),
      this.orderRepo.find({ relations: { user: true }, order: { createdAt: 'DESC' }, take: 5 }),
    ]);
    const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(weekStart); d.setDate(d.getDate() + i); const key = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); return { day: key, orders: week.find((w: any) => w.d === key)?.n ?? 0 }; });
    const money = me.role === 'admin' || ['full', 'orders'].includes(me.staffRole ?? '');
    return {
      users, orders, messages, revenuePaise: money ? revenuePaise : null,
      ordersThisMonth: monthRow[0].n, activePlans: plansRow[0].n, trialUsers: trialRow[0].n, last7: days,
      attention: { toShip: toShipRow[0].n, newMessages: newMsgRow[0].n, lowStock: lowRow[0].n },
      latest: latest.map((o) => ({ id: o.id, createdAt: o.createdAt, customer: o.user?.name ?? o.address?.name ?? 'Customer', items: o.items.map((i) => i.name).join(', '), totalPaise: money ? o.totalPaise : null, status: o.status })),
    };
  }

  @RequirePerm('orders') @Get('orders')
  async listOrders() {
    const rows = await this.orders.listAll();
    return rows.map((o) => ({ ...o, user: o.user ? { id: o.user.id, name: o.user.name, email: o.user.email } : null }));
  }

  @RequirePerm('orders') @Patch('orders/:id/status')
  setStatus(@Param('id') id: string, @Body() dto: SetStatusDto) {
    return this.orders.setStatus(id, dto.status, { carrier: dto.carrier, trackingId: dto.trackingId });
  }

  /** Packing slip for the parcel (no prices if the gift buyer asked to hide them). */
  @RequirePerm('orders') @Get('orders/:id/packing-slip')
  async slip(@Param('id', ParseUUIDPipe) id: string, @Res() res: Response) {
    const o = await this.orderRepo.findOne({ where: { id } });
    if (!o) throw new NotFoundException('Order not found');
    const pdf = await buildPackingSlip(o);
    res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="packing-slip-${o.id.slice(0, 8)}.pdf"`, 'Cache-Control': 'private, no-store' });
    res.send(pdf);
  }

  @RequirePerm('orders') @Post('orders/:id/refund')
  refund(@Param('id') id: string) {
    return this.orders.refund(id);
  }

  @RequirePerm('full') @Get('users')
  async listUsers() {
    const rows = await this.users.findAll();
    return rows.map((u) => this.users.toPublic(u));
  }

  /** Gives a member extra free days (for example a special case or a refund). */
  @RequirePerm('full') @Post('users/:id/grant-days')
  async grant(@Param('id') id: string, @Body() dto: GrantDto) {
    await this.users.extendPlan(id, dto.days);
    return { ok: true };
  }

  @RequirePerm('content') @Get('products')
  listProducts() {
    return this.products.listAll();
  }

  @RequirePerm('content') @Post('products')
  createProduct(@Body() dto: UpsertProductDto) {
    return this.products.create(dto);
  }

  @RequirePerm('content') @Patch('products/:id')
  updateProduct(@Param('id') id: string, @Body() dto: UpdateProductDto) {
    return this.products.update(id, dto);
  }

  @RequirePerm('support') @Patch('messages/:id')
  async markHandled(@Param('id') id: string, @Body() dto: HandledDto) {
    await this.messages.update(id, { handled: dto.handled });
    return this.messages.findOneByOrFail({ id });
  }

  @RequirePerm('support') @Get('messages')
  listMessages() {
    return this.messages.find({ order: { createdAt: 'DESC' }, take: 200 });
  }
}
