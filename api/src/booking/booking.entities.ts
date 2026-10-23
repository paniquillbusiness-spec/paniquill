import { Column, CreateDateColumn, Entity, Index, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { User } from '../users/user.entity';

export type BookingType = 'session' | 'discovery';
export type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed';

/** Which start times (IST, "HH:MM") a therapist offers on each weekday (0 = Sunday). */
@Entity('therapist_availability')
@Unique(['therapistId', 'weekday'])
export class Availability {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'uuid' }) therapistId: string;
  @Column({ type: 'int' }) weekday: number;
  @Column('text', { array: true, default: [] }) times: string[];
}

@Entity('therapist_days_off')
@Unique(['therapistId', 'date'])
export class DayOff {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'uuid' }) therapistId: string;
  /** IST calendar date, YYYY-MM-DD */
  @Column() date: string;
}

/**
 * A booked slot. Deliberately holds only time, people, type, status and money: no notes and no conversation content.
 * The partial unique index stops two active bookings for the same therapist at the same moment.
 */
@Entity('bookings')
@Index('uniq_active_slot', ['therapistId', 'startsAt'], { unique: true, where: `"status" IN ('pending','confirmed','completed')` })
export class Booking {
  @PrimaryGeneratedColumn('uuid') id: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE', eager: false }) user: User;
  @Column({ type: 'uuid' }) therapistId: string;
  @Column({ type: 'varchar' }) type: BookingType;
  @Column({ type: 'timestamptz' }) startsAt: Date;
  @Column({ type: 'timestamptz' }) endsAt: Date;
  @Column({ type: 'varchar', default: 'pending' }) status: BookingStatus;
  @Column({ type: 'int', default: 0 }) amountPaise: number;
  @Column({ type: 'varchar', nullable: true }) gatewayOrderId: string | null;
  @Column({ type: 'varchar', nullable: true }) paymentRef: string | null;
  @Column({ type: 'timestamptz', nullable: true }) paidAt: Date | null;
  @Column({ type: 'int', default: 0 }) refundedPaise: number;
  @Column({ type: 'varchar', nullable: true }) refundRef: string | null;
  @Column({ type: 'varchar', nullable: true }) meetingLink: string | null;
  @Column({ type: 'int', default: 0 }) rescheduleCount: number;
  @Column({ default: false }) remind24Sent: boolean;
  @Column({ default: false }) remind1Sent: boolean;
  @Column({ type: 'timestamptz', nullable: true }) cancelledAt: Date | null;
  @Column({ type: 'varchar', nullable: true }) cancelledBy: 'user' | 'therapist' | 'admin' | null;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
