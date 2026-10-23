import { BadRequestException, Body, Controller, Delete, Get, Injectable, Module, Param, Patch, Post, Put, UseGuards } from '@nestjs/common';
import { COUNTRIES, COUNTRY_CODES } from '../common/countries';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Column, CreateDateColumn, Entity, PrimaryColumn, PrimaryGeneratedColumn, Repository } from 'typeorm';
import { Throttle } from '@nestjs/throttler';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { JwtAuthGuard, Roles, RolesGuard, RequirePerm } from '../auth/guards';

@Entity('settings')
export class Setting {
  @PrimaryColumn() key: string;
  @Column({ type: 'text' }) value: string;
}

@Entity('coupons')
export class Coupon {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ unique: true }) code: string;
  /** Either a percentage off or a fixed amount off (paise). */
  @Column({ type: 'int', default: 0 }) percentOff: number;
  @Column({ type: 'int', default: 0 }) amountOffPaise: number;
  @Column({ default: true }) active: boolean;
  @Column({ type: 'int', nullable: true }) maxUses: number | null;
  @Column({ type: 'int', default: 0 }) used: number;
  @Column({ type: 'timestamptz', nullable: true }) expiresAt: Date | null;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

export class SettingsDto {
  @IsBoolean() gstEnabled: boolean;
  @IsInt() @Min(0) @Max(40) gstPercent: number;
}
export class ShipCountriesDto { @IsArray() @ArrayMaxSize(50) @IsIn(COUNTRY_CODES, { each: true }) codes: string[] }
export class QuoteDto {
  @IsOptional() @IsString() @Length(0, 30) code?: string;
  @IsInt() @Min(0) @Max(100_000_000) subtotalPaise: number;
}
export class CouponDto {
  @IsString() @Length(3, 30) code: string;
  @IsOptional() @IsInt() @Min(0) @Max(100) percentOff?: number;
  @IsOptional() @IsInt() @Min(0) amountOffPaise?: number;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsInt() @Min(1) maxUses?: number;
  @IsOptional() @IsString() expiresAt?: string;
}

@Injectable()
export class SettingsService {
  constructor(@InjectRepository(Setting) private readonly repo: Repository<Setting>, @InjectRepository(Coupon) readonly coupons: Repository<Coupon>) {}

  /** GST is OFF unless the admin switches it on. */
  async tax() {
    const rows = await this.repo.find();
    const m = new Map(rows.map((r) => [r.key, r.value]));
    return { gstEnabled: m.get('gstEnabled') === 'true', gstPercent: Number(m.get('gstPercent') ?? 0) };
  }
  /** Countries we ship to (Admin > Settings). India only unless the owner switches more on. */
  async shipCountries(): Promise<string[]> {
    const row = await this.repo.findOne({ where: { key: 'shipCountries' } });
    const list = (row?.value ?? 'IN').split(',').map((c) => c.trim()).filter((c) => COUNTRY_CODES.includes(c));
    return list.length ? list : ['IN'];
  }
  async setShipCountries(codes: string[]) {
    const list = [...new Set(codes.filter((c) => COUNTRY_CODES.includes(c)))];
    await this.repo.save({ key: 'shipCountries', value: (list.length ? list : ['IN']).join(',') });
    return this.shipCountries();
  }
  async setTax(d: SettingsDto) {
    await this.repo.save([{ key: 'gstEnabled', value: String(d.gstEnabled) }, { key: 'gstPercent', value: String(d.gstPercent) }]);
    return this.tax();
  }

  /** Works out the discount for a code; throws a friendly error if it cannot be used. */
  async priceCoupon(code: string, subtotalPaise: number) {
    const c = await this.coupons.findOne({ where: { code: code.trim().toUpperCase() } });
    if (!c || !c.active || (c.expiresAt && c.expiresAt < new Date()) || (c.maxUses !== null && c.used >= c.maxUses)) throw new BadRequestException('That discount code is not valid');
    const off = c.percentOff > 0 ? Math.round((subtotalPaise * c.percentOff) / 100) : c.amountOffPaise;
    return { coupon: c, discountPaise: Math.min(off, subtotalPaise) };
  }
  async useCouponByCode(code: string) { await this.coupons.increment({ code }, 'used', 1); }

  /** Preview used by the checkout page; the real price is always worked out again when the order is created. */
  async quote(code: string | undefined, subtotalPaise: number) {
    let discountPaise = 0;
    let couponCode: string | null = null;
    if (code) { const r = await this.priceCoupon(code, subtotalPaise); discountPaise = r.discountPaise; couponCode = r.coupon.code; }
    const tax = await this.tax();
    const gstPaise = tax.gstEnabled ? Math.round(((subtotalPaise - discountPaise) * tax.gstPercent) / 100) : 0;
    return { subtotalPaise, discountPaise, gstPaise, totalPaise: subtotalPaise - discountPaise + gstPaise, couponCode, gstPercent: tax.gstEnabled ? tax.gstPercent : 0 };
  }
}

@Controller('settings')
export class PublicSettingsController {
  constructor(private readonly svc: SettingsService) {}
  @Get('public') async pub() { const allowed = await this.svc.shipCountries(); return { ...(await this.svc.tax()), shipCountries: COUNTRIES.filter((c) => allowed.includes(c.code)) }; }
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('quote') quote(@Body() d: QuoteDto) { return this.svc.quote(d.code?.trim() || undefined, d.subtotalPaise); }
}

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
@RequirePerm('full')
export class SettingsAdminController {
  constructor(private readonly svc: SettingsService) {}
  @Get('settings') get() { return this.svc.tax(); }
  @Put('settings') put(@Body() d: SettingsDto) { return this.svc.setTax(d); }
  @Get('ship-countries') async ships() { return { all: COUNTRIES, on: await this.svc.shipCountries() }; }
  @Put('ship-countries') setShips(@Body() d: ShipCountriesDto) { return this.svc.setShipCountries(d.codes); }
  @Get('coupons') list() { return this.svc.coupons.find({ order: { createdAt: 'DESC' } }); }
  @Post('coupons') create(@Body() d: CouponDto) {
    if (!d.percentOff && !d.amountOffPaise) throw new BadRequestException('Set a percentage or an amount off');
    return this.svc.coupons.save(this.svc.coupons.create({ code: d.code.trim().toUpperCase(), percentOff: d.percentOff ?? 0, amountOffPaise: d.percentOff ? 0 : d.amountOffPaise ?? 0, active: d.active ?? true, maxUses: d.maxUses ?? null, expiresAt: d.expiresAt ? new Date(d.expiresAt) : null }));
  }
  @Patch('coupons/:id') async patch(@Param('id') id: string, @Body() d: { active?: boolean }) { await this.svc.coupons.update(id, { active: !!d.active }); return this.svc.coupons.findOneByOrFail({ id }); }
  @Delete('coupons/:id') async del(@Param('id') id: string) { await this.svc.coupons.delete(id); return { ok: true }; }
}

@Module({
  imports: [TypeOrmModule.forFeature([Setting, Coupon])],
  controllers: [PublicSettingsController, SettingsAdminController],
  providers: [SettingsService],
  exports: [SettingsService],
})
export class SettingsModule {}
