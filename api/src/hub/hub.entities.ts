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

/**
 * Reflection prompts. Drafted prompts start as "draft" and only "approved" ones are ever shown to members
 * (the owner approves them in Admin > Hub prompts; a licensed therapist should review them first).
 */
@Entity('hub_prompts')
export class HubPrompt {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @Column({ type: 'varchar', length: 40 }) category: string;
  @Column({ type: 'varchar', length: 400 }) text: string;
  @Index() @Column({ type: 'varchar', default: 'draft' }) status: 'draft' | 'approved' | 'archived';
  @Column({ type: 'int', default: 0 }) sortOrder: number;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
