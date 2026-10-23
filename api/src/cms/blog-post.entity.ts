import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('blog_posts')
export class BlogPost {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() title: string;
  @Column({ unique: true }) slug: string;
  @Column({ type: 'varchar', default: 'General' }) category: string;
  @Column({ type: 'varchar', nullable: true }) coverImage: string | null;
  @Column({ type: 'varchar', nullable: true }) coverAlt: string | null;
  @Column({ type: 'text', default: '' }) excerpt: string;
  /** What the author typed (Markdown). Used when editing. */
  @Column({ type: 'text', default: '' }) body: string;
  /** Sanitised HTML made from `body` on every save. This is what visitors see. */
  @Column({ type: 'text', default: '' }) bodyHtml: string;
  @Column({ type: 'varchar', default: 'draft' }) status: 'draft' | 'published';
  @Column({ type: 'timestamptz', nullable: true }) publishedAt: Date | null;
  @Column({ type: 'int', default: 1 }) readMinutes: number;
  @Column({ type: 'varchar', default: 'Paniquill Team' }) authorName: string;
  @Column({ type: 'varchar', nullable: true }) seoTitle: string | null;
  @Column({ type: 'varchar', nullable: true }) seoDescription: string | null;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
}
