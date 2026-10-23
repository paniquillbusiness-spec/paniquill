import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/** A therapist profile. Added and edited by the owner in Admin. Nothing is seeded: never invent therapists. */
@Entity('therapists')
export class Therapist {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() name: string;
  @Column({ unique: true }) slug: string;
  @Column({ type: 'varchar', nullable: true }) photoUrl: string | null;
  @Column({ type: 'varchar', nullable: true }) photoAlt: string | null;
  @Column({ type: 'varchar', default: '' }) credentials: string;
  @Column({ type: 'int', nullable: true }) yearsExperience: number | null;
  @Column('text', { array: true, default: [] }) expertise: string[];
  @Column('text', { array: true, default: [] }) languages: string[];
  @Column({ type: 'varchar', default: 'Online' }) sessionMode: string;
  /** Price of one session in paise; null until the owner sets it. */
  @Column({ type: 'int', nullable: true }) feePaise: number | null;
  @Column({ type: 'int', nullable: true }) sessionMinutes: number | null;
  @Column({ type: 'text', default: '' }) shortBio: string;
  @Column({ type: 'text', default: '' }) fullBio: string;
  @Column({ type: 'text', default: '' }) qualifications: string;
  /** Login account of this therapist (role 'therapist'), created by the admin. */
  @Column({ type: 'uuid', nullable: true }) userId: string | null;
  /** A standing video-call link (Google Meet / Zoom) used when a session has no link of its own. */
  @Column({ type: 'varchar', nullable: true }) meetingLink: string | null;
  @Column({ default: true }) discoveryEnabled: boolean;
  @Column({ default: true }) active: boolean;
  @Column({ type: 'int', default: 0 }) sortOrder: number;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
}
