import { Column, CreateDateColumn, Entity, Index, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { User } from '../users/user.entity';

/** Every private field lives inside `enc` (AES-GCM). Only plain "when" and "who" columns are readable by the database. */
@Entity('hub_meter_results')
export class MeterResult {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @ManyToOne(() => User, { onDelete: 'CASCADE' }) user: User;
  @Column({ type: 'text' }) enc: string; // { answers, score, band }
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

@Entity('hub_prompt_entries')
export class PromptEntry {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @ManyToOne(() => User, { onDelete: 'CASCADE' }) user: User;
  @Column({ type: 'text' }) enc: string; // { category, prompt, text }
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

@Entity('hub_mood_entries')
export class MoodEntry {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @ManyToOne(() => User, { onDelete: 'CASCADE' }) user: User;
  @Column({ type: 'text' }) enc: string; // { mood, intensity, note }
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

@Entity('hub_reminders')
export class Reminder {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @ManyToOne(() => User, { onDelete: 'CASCADE' }) user: User;
  @Column({ default: false }) enabled: boolean;
  /** Local time as HH:MM, in `timezone`. */
  @Column({ type: 'varchar', default: '20:00' }) time: string;
  @Column({ type: 'varchar', default: 'Asia/Kolkata' }) timezone: string;
  @Column({ type: 'varchar', nullable: true }) lastSentOn: string | null;
}
