import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Repository } from 'typeorm';
import { JwtAuthGuard, Roles, RolesGuard, RequirePerm } from '../auth/guards';
import { ContactMessage } from '../contact/contact-message.entity';
import { OrderStatus } from '../orders/order.entity';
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
  ) {}

  @RequirePerm('any') @Get('stats')
  async stats() {
    const [users, orders, revenuePaise, messages] = await Promise.all([
      this.users.count(),
      this.orders.count(),
      this.orders.revenuePaise(),
      this.messages.count(),
    ]);
    return { users, orders, revenuePaise, messages };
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
