import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProductsService } from '../products/products.service';
import { User } from '../users/user.entity';
import { Order, OrderStatus } from './order.entity';
import { CreateOrderDto } from './orders.dto';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order) private readonly repo: Repository<Order>,
    private readonly products: ProductsService,
  ) {}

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

    return this.repo.save(this.repo.create({ user, items, address: dto.address, totalPaise: total, status: 'pending', paymentRef: null }));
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
      .where("o.status IN ('paid', 'shipped')")
      .getRawOne<{ sum: string }>();
    return Number(row?.sum ?? 0);
  }

  async setStatus(id: string, status: OrderStatus) {
    const order = await this.repo.findOne({ where: { id } });
    if (!order) throw new NotFoundException('Order not found');
    order.status = status;
    return this.repo.save(order);
  }
}
