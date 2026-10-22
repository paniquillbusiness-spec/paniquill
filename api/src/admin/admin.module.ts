import { Module } from '@nestjs/common';
import { ContactModule } from '../contact/contact.module';
import { OrdersModule } from '../orders/orders.module';
import { ProductsModule } from '../products/products.module';
import { UsersModule } from '../users/users.module';
import { AdminController } from './admin.controller';

@Module({
  imports: [UsersModule, OrdersModule, ProductsModule, ContactModule],
  controllers: [AdminController],
})
export class AdminModule {}
