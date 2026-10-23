import { Column, CreateDateColumn, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { User } from '../users/user.entity';

export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled';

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
  country?: string;
}

export interface GiftOptions { message: string; recipient: Address | null; hidePrices: boolean }

@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true, eager: false })
  user: User | null;

  @Column({ type: 'jsonb' })
  items: OrderItem[];

  /** The buyer's address (billing). For gifts, the box goes to gift.recipient instead. */
  @Column({ type: 'jsonb' })
  address: Address;

  @Column({ type: 'jsonb', nullable: true })
  gift: GiftOptions | null;

  @Column({ type: 'int' })
  totalPaise: number;

  @Column({ type: 'int', default: 0 }) subtotalPaise: number;
  @Column({ type: 'int', default: 0 }) discountPaise: number;
  @Column({ type: 'int', default: 0 }) gstPaise: number;
  @Column({ type: 'varchar', nullable: true }) couponCode: string | null;
  @Column({ type: 'varchar', nullable: true }) carrier: string | null;
  @Column({ type: 'varchar', nullable: true }) trackingId: string | null;

  @Column({ type: 'varchar', default: 'pending' })
  status: OrderStatus;

  /** Razorpay payment id, set once the payment is verified. */
  @Column({ type: 'varchar', nullable: true })
  paymentRef: string | null;

  /** Razorpay order id created for this order. */
  @Column({ type: 'varchar', nullable: true })
  gatewayOrderId: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  paidAt: Date | null;

  /** Set when the admin marks the order delivered (starts the 7-day returns window and allows reviews). */
  @Column({ type: 'timestamptz', nullable: true })
  deliveredAt: Date | null;

  /** Money returned to the customer (a full refund cancels the order and puts the items back in stock). */
  @Column({ type: 'int', default: 0 }) refundedPaise: number;
  @Column({ type: 'varchar', nullable: true }) refundRef: string | null;
  @Column({ type: 'timestamptz', nullable: true }) refundedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
