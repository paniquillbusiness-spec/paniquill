import { BadRequestException, Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { CurrentUser, JwtAuthGuard, Roles, RolesGuard, RequirePerm } from '../auth/guards';
import { MailService } from '../mail/mail.service';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { BookingService } from './booking.service';

class CreateBookingDto {
  @IsUUID() therapistId: string;
  @IsIn(['session', 'discovery']) type: 'session' | 'discovery';
  @IsString() startsAt: string;
}
class VerifyDto { @IsString() razorpay_order_id: string; @IsString() razorpay_payment_id: string; @IsString() razorpay_signature: string }
class RescheduleDto { @IsString() startsAt: string }
class DayDto {
  @IsInt() @Min(0) @Max(6) weekday: number;
  @IsArray() @ArrayMaxSize(24) @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { each: true }) times: string[];
}
class AvailabilityDto { @IsArray() @ArrayMaxSize(7) @ValidateNested({ each: true }) @Type(() => DayDto) days: DayDto[] }
class DayOffDto { @Matches(/^\d{4}-\d{2}-\d{2}$/) date: string }
class MyProfileDto {
  @IsOptional() @IsString() @MaxLength(200) credentials?: string;
  @IsOptional() @IsString() @MaxLength(600) shortBio?: string;
  @IsOptional() @IsString() @MaxLength(8000) fullBio?: string;
  @IsOptional() @IsString() @MaxLength(4000) qualifications?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(12) @IsString({ each: true }) @MaxLength(40, { each: true }) expertise?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(12) @IsString({ each: true }) @MaxLength(40, { each: true }) languages?: string[];
  @IsOptional() @Matches(/^(https?:\/\/|\/)[^\s"'<>]*$/) photoUrl?: string | null;
  @IsOptional() @IsString() @MaxLength(160) photoAlt?: string | null;
  @IsOptional() @Matches(/^https:\/\/[^\s"'<>]*$/) meetingLink?: string | null;
  @IsOptional() @IsBoolean() discoveryEnabled?: boolean;
}
class BookingPatchDto {
  @IsOptional() @Matches(/^https:\/\/[^\s"'<>]*$/) meetingLink?: string | null;
  @IsOptional() @IsBoolean() completed?: boolean;
}
class AdminCancelDto { @IsOptional() @IsBoolean() refund?: boolean }
class AccountDto { @Matches(/^[^\s@]+@[^\s@]+\.[^\s@]+$/) email: string }

/** Open times for a therapist's calendar (public). */
@Controller('therapists')
export class PublicSlotsController {
  constructor(private readonly svc: BookingService) {}
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get(':slug/slots')
  async slots(@Param('slug') slug: string) {
    const t = await this.svc.therapists.findOne({ where: { slug, active: true } });
    if (!t) throw new NotFoundException();
    return { days: await this.svc.openSlots(t), sessionMinutes: t.sessionMinutes ?? 50, feePaise: t.feePaise, discoveryEnabled: t.discoveryEnabled, timezone: 'Asia/Kolkata' };
  }
}

@Controller('bookings')
@UseGuards(JwtAuthGuard)
export class BookingsController {
  constructor(private readonly svc: BookingService) {}
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post() create(@CurrentUser() u: User, @Body() d: CreateBookingDto) { return this.svc.create(u, d.therapistId, d.type, d.startsAt); }
  @Post(':id/verify') verify(@CurrentUser() u: User, @Param('id') id: string, @Body() b: VerifyDto) { return this.svc.verify(u, id, b.razorpay_order_id, b.razorpay_payment_id, b.razorpay_signature); }
  /** The payment window needs the same shape as other purchases: this re-creates nothing, it just reports the pending booking. */
  @Get('mine') mine(@CurrentUser() u: User) { return this.svc.mine(u); }
  @Get('discovery/:therapistId') discovery(@CurrentUser() u: User, @Param('therapistId') id: string) { return this.svc.discoveryUsed(u, id); }
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post(':id/cancel') cancel(@CurrentUser() u: User, @Param('id') id: string) { return this.svc.cancelByUser(u, id); }
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post(':id/reschedule') reschedule(@CurrentUser() u: User, @Param('id') id: string, @Body() d: RescheduleDto) { return this.svc.reschedule(u, id, d.startsAt); }
}

@Controller('therapist')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('therapist')
export class TherapistPortalController {
  constructor(private readonly svc: BookingService) {}
  @Get('me') async me(@CurrentUser() u: User) { return this.svc.therapistFor(u); }
  @Patch('me') async update(@CurrentUser() u: User, @Body() d: MyProfileDto) {
    const t = await this.svc.therapistFor(u);
    Object.assign(t, Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined)));
    return this.svc.therapists.save(t);
  }
  @Get('summary') async summary(@CurrentUser() u: User) { return this.svc.therapistSummary(await this.svc.therapistFor(u)); }
  @Get('bookings') async bookings(@CurrentUser() u: User, @Query('scope') scope = 'upcoming') {
    if (!['today', 'upcoming', 'past'].includes(scope)) throw new BadRequestException('Unknown scope');
    return this.svc.therapistBookings(await this.svc.therapistFor(u), scope as 'today' | 'upcoming' | 'past');
  }
  @Patch('bookings/:id') async patchBooking(@CurrentUser() u: User, @Param('id') id: string, @Body() d: BookingPatchDto) { return this.svc.therapistUpdateBooking(await this.svc.therapistFor(u), id, d); }
  @Post('bookings/:id/cancel') async cancel(@CurrentUser() u: User, @Param('id') id: string) { return this.svc.therapistCancel(await this.svc.therapistFor(u), id); }
  @Get('availability') async getAvail(@CurrentUser() u: User) { return this.svc.getAvailability(await this.svc.therapistFor(u)); }
  @Put('availability') async putAvail(@CurrentUser() u: User, @Body() d: AvailabilityDto) { return this.svc.setAvailability(await this.svc.therapistFor(u), d.days); }
  @Get('days-off') async daysOff(@CurrentUser() u: User) { return this.svc.listDaysOff(await this.svc.therapistFor(u)); }
  @Post('days-off') async addOff(@CurrentUser() u: User, @Body() d: DayOffDto) { return this.svc.addDayOff(await this.svc.therapistFor(u), d.date); }
  @Delete('days-off/:id') async delOff(@CurrentUser() u: User, @Param('id') id: string) { return this.svc.removeDayOff(await this.svc.therapistFor(u), id); }
}

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class BookingsAdminController {
  constructor(private readonly svc: BookingService, private readonly users: UsersService, private readonly mail: MailService, private readonly config: ConfigService) {}
  @RequirePerm('support') @Get('bookings') list() { return this.svc.adminList(); }
  @RequirePerm('support') @Post('bookings/:id/cancel') cancel(@Param('id') id: string, @Body() d: AdminCancelDto) { return this.svc.adminCancel(id, d.refund); }
  @RequirePerm('full') @Get('payouts') payouts(@Query('month') month: string) { return this.svc.payouts(month); }

  /** Creates the therapist's login, links it to the profile and emails an invitation to choose a password. */
  @RequirePerm('content') @Post('therapists/:id/account')
  async account(@Param('id') id: string, @Body() d: AccountDto) {
    const t = await this.svc.therapists.findOne({ where: { id } });
    if (!t) throw new NotFoundException('Therapist not found');
    if (t.userId) throw new BadRequestException('This therapist already has a login');
    const email = d.email.trim().toLowerCase();
    if (await this.users.findByEmail(email)) throw new BadRequestException('An account with this email already exists');
    const user = await this.users.create({ email, name: t.name, passwordHash: await bcrypt.hash(randomBytes(24).toString('hex'), 12), role: 'therapist' });
    t.userId = user.id;
    await this.svc.therapists.save(t);
    const token = randomBytes(32).toString('hex');
    await this.users.setResetToken(user.id, createHash('sha256').update(token).digest('hex'), new Date(Date.now() + 7 * 24 * 3_600_000));
    const link = `${this.config.get<string>('PUBLIC_URL') ?? 'http://localhost:4200'}/reset-password?token=${token}`;
    await this.mail.send({ to: email, subject: 'Your Paniquill therapist account', html: `<p>Hi ${t.name},</p><p>An account was created for you in the Paniquill therapist portal. Choose your password here (the link works for 7 days):</p><p><a href="${link}">Set my password</a></p>`, text: `Set your Paniquill password: ${link}` }).catch(() => false);
    return { ok: true, email };
  }
}
