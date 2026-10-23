import { BadRequestException, Body, Controller, Get, Param, Post, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { buildInvoice } from './invoice';
import { CurrentUser, JwtAuthGuard } from '../auth/guards';
import { User } from '../users/user.entity';
import { IsString } from 'class-validator';
import { CreateOrderDto } from './orders.dto';
import { OrdersService } from './orders.service';

class VerifyDto { @IsString() razorpay_order_id: string; @IsString() razorpay_payment_id: string; @IsString() razorpay_signature: string; }

@Controller('orders')
@UseGuards(JwtAuthGuard)
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post()
  create(@CurrentUser() user: User, @Body() dto: CreateOrderDto) {
    return this.orders.create(user, dto);
  }

  @Get('mine')
  mine(@CurrentUser() user: User) {
    return this.orders.mine(user);
  }

  @Get(':id')
  one(@CurrentUser() user: User, @Param('id') id: string) {
    return this.orders.getMine(user, id);
  }

  @Get(':id/invoice')
  async invoice(@CurrentUser() user: User, @Param('id') id: string, @Res() res: Response) {
    const o = await this.orders.getMine(user, id);
    if (!['paid', 'shipped', 'delivered'].includes(o.status)) throw new BadRequestException('An invoice is available once the order is paid');
    const pdf = await buildInvoice(o as any, { name: user.name, email: user.email });
    res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="paniquill-invoice-${o.id.slice(0, 8)}.pdf"`, 'Cache-Control': 'private, no-store' });
    res.send(pdf);
  }

  @Post(':id/pay')
  pay(@CurrentUser() user: User, @Param('id') id: string) {
    return this.orders.startPayment(user, id);
  }

  @Post(':id/verify')
  verify(@CurrentUser() user: User, @Param('id') id: string, @Body() b: VerifyDto) {
    return this.orders.verifyPayment(user, id, b.razorpay_order_id, b.razorpay_payment_id, b.razorpay_signature);
  }
}
