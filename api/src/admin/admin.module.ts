import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Order } from '../orders/order.entity';
import { ContactModule } from '../contact/contact.module';
import { OrdersModule } from '../orders/orders.module';
import { ProductsModule } from '../products/products.module';
import { UsersModule } from '../users/users.module';
import { AdminController } from './admin.controller';

@Module({
  imports: [UsersModule, OrdersModule, ProductsModule, ContactModule, TypeOrmModule.forFeature([Order])],
  controllers: [AdminController],
})
export class AdminModule {}
