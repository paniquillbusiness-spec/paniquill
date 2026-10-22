import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('products')
export class Product {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  slug: string;

  @Column()
  name: string;

  @Column()
  tagline: string;

  @Column({ type: 'text' })
  description: string;

  /** Selling price in paise (1 rupee = 100 paise), so there are no floating point errors. */
  @Column({ type: 'int' })
  pricePaise: number;

  /** Original price (MRP) in paise, shown crossed out. */
  @Column({ type: 'int' })
  mrpPaise: number;

  @Column({ type: 'int', default: 0 })
  stock: number;

  @Column({ type: 'simple-array', default: '' })
  images: string[];

  @Column({ default: true })
  active: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
