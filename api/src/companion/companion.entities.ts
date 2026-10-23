import { Column, CreateDateColumn, Entity, Index, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { User } from '../users/user.entity';

@Entity('companion_messages')
export class ChatMessage {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @ManyToOne(() => User, { onDelete: 'CASCADE' }) user: User;
  @Column({ type: 'varchar' }) role: 'user' | 'assistant';
  @Column({ type: 'text' }) enc: string; // { text, emotion? }
  @Index() @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

/** Things the companion remembers about one person. They can read and delete all of it. */
@Entity('companion_memories')
export class MemoryItem {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @ManyToOne(() => User, { onDelete: 'CASCADE' }) user: User;
  @Column({ type: 'varchar' }) kind: 'chat_summary';
  @Column({ type: 'text' }) enc: string; // { text }
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

/** Records THAT a safety moment happened. It never stores what the person wrote. */
@Entity('companion_safety_events')
export class SafetyEvent {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @ManyToOne(() => User, { onDelete: 'CASCADE' }) user: User;
  @Column({ type: 'varchar' }) source: 'keyword' | 'model';
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

@Entity('companion_usage')
export class MonthlyUsage {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index({ unique: true }) @Column({ type: 'varchar' }) month: string; // YYYY-MM
  @Column({ type: 'int', default: 0 }) tokens: number;
}
