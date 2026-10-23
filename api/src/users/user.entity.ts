import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

export type Role = 'user' | 'admin' | 'therapist';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column()
  name: string;

  /** select:false means the hash is never loaded (or leaked in a response) unless asked for explicitly. */
  @Column({ select: false })
  passwordHash: string;

  /** SHA-256 of the password-reset token we emailed (the token itself is never stored). */
  @Column({ type: 'varchar', nullable: true, select: false })
  resetTokenHash: string | null;

  @Column({ type: 'timestamptz', nullable: true, select: false })
  resetExpiresAt: Date | null;

  /** When the person ticked the privacy/terms/18+ box at signup. */
  @Column({ type: 'timestamptz', nullable: true })
  consentAt: Date | null;

  @Column({ type: 'varchar', default: 'user' })
  role: Role;

  /** The free Journal Hub trial ends here (signup time + TRIAL_DAYS). */
  @Column({ type: 'timestamptz' })
  trialEndsAt: Date;

  /** Set when a paid plan is active (phase 2: updated by the payment webhook). */
  @Column({ type: 'timestamptz', nullable: true })
  planActiveUntil: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
