import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsIn } from 'class-validator';
import { Repository } from 'typeorm';
import { JwtAuthGuard, Roles, RolesGuard } from '../auth/guards';
import { ContactMessage } from '../contact/contact-message.entity';
import { OrderStatus } from '../orders/order.entity';
import { OrdersService } from '../orders/orders.service';
import { ProductsService } from '../products/products.service';
import { UsersService } from '../users/users.service';

class SetStatusDto {
  @IsIn(['pending', 'paid', 'shipped', 'cancelled']) status: OrderStatus;
}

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

  @Get('stats')
  async stats() {
    const [users, orders, revenuePaise, messages] = await Promise.all([
      this.users.count(),
      this.orders.count(),
      this.orders.revenuePaise(),
      this.messages.count(),
    ]);
    return { users, orders, revenuePaise, messages };
  }

  @Get('orders')
  async listOrders() {
    const rows = await this.orders.listAll();
    return rows.map((o) => ({ ...o, user: o.user ? { id: o.user.id, name: o.user.name, email: o.user.email } : null }));
  }

  @Patch('orders/:id/status')
  setStatus(@Param('id') id: string, @Body() dto: SetStatusDto) {
    return this.orders.setStatus(id, dto.status);
  }

  @Get('users')
  async listUsers() {
    const rows = await this.users.findAll();
    return rows.map((u) => this.users.toPublic(u));
  }

  @Get('products')
  listProducts() {
    return this.products.listAll();
  }

  @Get('messages')
  listMessages() {
    return this.messages.find({ order: { createdAt: 'DESC' }, take: 200 });
  }
}
