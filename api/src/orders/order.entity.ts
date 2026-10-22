import { Column, CreateDateColumn, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { User } from '../users/user.entity';

export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'cancelled';

export interface OrderItem {
  productId: string;
  name: string;
  qty: number;
  unitPaise: number;
}

export interface Address {
  name: string;
  phone: string;
  line1: string;
  city: string;
  state: string;
  pincode: string;
}

@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true, eager: false })
  user: User | null;

  @Column({ type: 'jsonb' })
  items: OrderItem[];

  @Column({ type: 'jsonb' })
  address: Address;

  @Column({ type: 'int' })
  totalPaise: number;

  @Column({ type: 'varchar', default: 'pending' })
  status: OrderStatus;

  /** Filled in phase 2 by the payment provider. */
  @Column({ type: 'varchar', nullable: true })
  paymentRef: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
