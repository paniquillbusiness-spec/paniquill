import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Product } from './product.entity';
import { UpsertProductDto } from './products.dto';

@Injectable()
export class ProductsService implements OnModuleInit {
  constructor(@InjectRepository(Product) private readonly repo: Repository<Product>) {}

  /**
   * Starter catalogue. Journal Rs 2,500 and Care In A Box Rs 499 are the confirmed real prices
   * (no discount). The bundle price is a placeholder (journal + box) until decided.
   * This only runs when the products table is empty; it never overwrites existing rows.
   */
  async onModuleInit() {
    if ((await this.repo.count()) > 0) return;
    await this.repo.save([
      this.repo.create({
        slug: 'anxiety-management-journal',
        name: 'Anxiety Management Journal',
        tagline: 'Turning Panic Into Pages',
        description:
          'A 90-day guided journal with thoughtfully designed prompts, worksheets, mindfulness and grounding exercises and reflection pages.',
        pricePaise: 250000,
        mrpPaise: 250000,
        stock: 100,
        images: [],
      }),
      this.repo.create({
        slug: 'care-in-a-box',
        name: 'Care In A Box',
        tagline: 'A Gentle Hug In A Box',
        description: 'A pocket-sized bundle of love, created to brighten days and hearts. A thoughtful gift, or a treat for yourself.',
        pricePaise: 49900,
        mrpPaise: 49900,
        stock: 100,
        images: [],
      }),
      this.repo.create({
        slug: 'complete-healing-bundle',
        name: 'Complete Healing Bundle',
        tagline: 'Journal + Care Box',
        description: 'The perfect combination for your healing journey: the Anxiety Management Journal with a Care In A Box.',
        pricePaise: 299900, // = journal + box, placeholder until you decide a bundle price
        mrpPaise: 299900,
        stock: 100,
        images: [],
      }),
    ]);
  }

  listActive() {
    return this.repo.find({ where: { active: true }, order: { createdAt: 'ASC' } });
  }

  listAll() {
    return this.repo.find({ order: { createdAt: 'ASC' } });
  }

  async bySlug(slug: string) {
    const p = await this.repo.findOne({ where: { slug, active: true } });
    if (!p) throw new NotFoundException('Product not found');
    return p;
  }

  /** Lowers stock after a payment; never goes below zero. */
  async decrementStock(lines: { productId: string; qty: number }[]) {
    for (const l of lines) {
      await this.repo.createQueryBuilder().update().set({ stock: () => `GREATEST(stock - ${Math.floor(l.qty)}, 0)` }).where('id = :id', { id: l.productId }).execute();
    }
  }

  async incrementStock(lines: { productId: string; qty: number }[]) {
    for (const l of lines) {
      await this.repo.createQueryBuilder().update().set({ stock: () => `stock + ${Math.floor(l.qty)}` }).where('id = :id', { id: l.productId }).execute();
    }
  }

  findManyByIds(ids: string[]) {
    return this.repo.find({ where: { id: In(ids) } });
  }

  create(dto: UpsertProductDto) {
    return this.repo.save(this.repo.create({ images: [], ...dto }));
  }

  async update(id: string, dto: Partial<UpsertProductDto>) {
    const p = await this.repo.findOne({ where: { id } });
    if (!p) throw new NotFoundException('Product not found');
    return this.repo.save(Object.assign(p, dto));
  }
}
