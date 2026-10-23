import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingModule } from '../booking/booking.module';
import { ProductsModule } from '../products/products.module';
import { Order } from './order.entity';
import { PaymentsController } from '../payments/payments.controller';
import { PaymentsModule } from '../payments/payments.module';
import { SettingsModule } from '../settings/settings';
import { PlansModule } from '../plans/plans';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [TypeOrmModule.forFeature([Order]), ProductsModule, PaymentsModule, PlansModule, SettingsModule, BookingModule],
  controllers: [OrdersController, PaymentsController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
