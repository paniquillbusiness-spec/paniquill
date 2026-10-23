import { Body, Controller, Delete, Get, Module, NotFoundException, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Throttle } from '@nestjs/throttler';
import { Equals, IsBoolean, IsEmail, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Min } from 'class-validator';
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, Repository } from 'typeorm';
import { JwtAuthGuard, RequirePerm, Roles, RolesGuard } from '../auth/guards';
import { MailService } from '../mail/mail.service';

/** An open role, added by the owner (or Content staff) in Admin > Careers. */
@Entity('job_roles')
export class JobRole {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'varchar', length: 120 }) title: string;
  @Column({ type: 'varchar', length: 80, default: '' }) team: string;
  @Column({ type: 'varchar', length: 80, default: '' }) location: string;
  @Column({ type: 'varchar', length: 60, default: '' }) type: string;
  @Column({ type: 'text', default: '' }) description: string;
  @Column({ default: true }) active: boolean;
  @Column({ type: 'int', default: 0 }) sortOrder: number;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

/** A job application or "say hello" note from the Careers page. */
@Entity('job_applications')
export class JobApplication {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'uuid', nullable: true }) roleId: string | null;
  @Column({ type: 'varchar', length: 120 }) roleTitle: string;
  @Column({ type: 'varchar', length: 80 }) name: string;
  @Column({ type: 'varchar', length: 160 }) email: string;
  @Column({ type: 'varchar', length: 300, nullable: true }) link: string | null;
  @Column({ type: 'text' }) note: string;
  @Column({ default: false }) handled: boolean;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

export class RoleDto {
  @IsString() @Length(2, 120) title: string;
  @IsOptional() @IsString() @Length(0, 80) team?: string;
  @IsOptional() @IsString() @Length(0, 80) location?: string;
  @IsOptional() @IsString() @Length(0, 60) type?: string;
  @IsOptional() @IsString() @Length(0, 4000) description?: string;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsInt() @Min(0) sortOrder?: number;
}
export class ApplyDto {
  @IsOptional() @IsUUID() roleId?: string;
  @IsString() @Length(2, 80) name: string;
  @IsEmail() email: string;
  @IsOptional() @IsString() @Length(0, 300) @Matches(/^(https?:\/\/\S+)?$/, { message: 'Please enter a link starting with https://' }) link?: string;
  @IsString() @Length(10, 3000) note: string;
  @Equals(true, { message: 'Please agree to us storing your details' }) consent: boolean;
}
class HandledDto { @IsBoolean() handled: boolean }

const plain = (s = '') => s.replace(/<[^>]*>/g, '').trim();
const pub = (r: JobRole) => ({ id: r.id, title: r.title, team: r.team, location: r.location, type: r.type, description: r.description });

@Controller('careers')
export class CareersController {
  constructor(
    @InjectRepository(JobRole) private readonly roles: Repository<JobRole>,
    @InjectRepository(JobApplication) private readonly apps: Repository<JobApplication>,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  @Get('roles') async list() { return (await this.roles.find({ where: { active: true }, order: { sortOrder: 'ASC', createdAt: 'DESC' } })).map(pub); }

  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Post('apply') async apply(@Body() d: ApplyDto) {
    const role = d.roleId ? await this.roles.findOne({ where: { id: d.roleId, active: true } }) : null;
    if (d.roleId && !role) throw new NotFoundException('That role is no longer open');
    await this.apps.save(this.apps.create({ roleId: role?.id ?? null, roleTitle: role?.title ?? 'General', name: plain(d.name), email: d.email.trim().toLowerCase(), link: d.link?.trim() || null, note: plain(d.note) }));
    const to = this.config.get<string>('ADMIN_EMAIL');
    if (to) await this.mail.send({ to, subject: `New application: ${role?.title ?? 'General'}`, html: `<p>${plain(d.name)} applied for <strong>${role?.title ?? 'General'}</strong>. Read it in Admin &gt; Messages.</p>`, text: `New application from ${plain(d.name)}. See Admin > Messages.` }).catch(() => false);
    return { ok: true };
  }
}

@Controller('admin/careers')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class CareersAdminController {
  constructor(@InjectRepository(JobRole) private readonly roles: Repository<JobRole>, @InjectRepository(JobApplication) private readonly apps: Repository<JobApplication>) {}

  @RequirePerm('content') @Get('roles') allRoles() { return this.roles.find({ order: { sortOrder: 'ASC', createdAt: 'DESC' } }); }
  @RequirePerm('content') @Post('roles') create(@Body() d: RoleDto) { return this.roles.save(this.roles.create({ ...d, title: plain(d.title), description: plain(d.description) })); }
  @RequirePerm('content') @Patch('roles/:id') async update(@Param('id', ParseUUIDPipe) id: string, @Body() d: RoleDto) {
    const r = await this.roles.findOne({ where: { id } }); if (!r) throw new NotFoundException('Role not found');
    Object.assign(r, d, { title: plain(d.title), description: plain(d.description ?? r.description) }); return this.roles.save(r);
  }
  @RequirePerm('content') @Delete('roles/:id') async remove(@Param('id', ParseUUIDPipe) id: string) { await this.roles.delete(id); return { ok: true }; }

  @RequirePerm('support') @Get('applications') applications() { return this.apps.find({ order: { createdAt: 'DESC' }, take: 300 }); }
  @RequirePerm('support') @Patch('applications/:id') async handled(@Param('id', ParseUUIDPipe) id: string, @Body() d: HandledDto) { await this.apps.update(id, { handled: d.handled }); return { ok: true }; }
  @RequirePerm('support') @Delete('applications/:id') async delApp(@Param('id', ParseUUIDPipe) id: string) { await this.apps.delete(id); return { ok: true }; }
}

@Module({
  imports: [TypeOrmModule.forFeature([JobRole, JobApplication])],
  controllers: [CareersController, CareersAdminController],
})
export class CareersModule {}
