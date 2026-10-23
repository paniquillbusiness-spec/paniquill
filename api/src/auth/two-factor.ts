import { BadRequestException, Body, Controller, Injectable, Post, UnauthorizedException, UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import { IsJWT, IsOptional, IsString, Length } from 'class-validator';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import * as QRCode from 'qrcode';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { CryptoService } from '../common/crypto.service';
import { newSecret, otpauthUrl, verifyCode } from '../common/totp';
import { CurrentUser, JwtAuthGuard } from './guards';

export class MfaLoginDto {
  @IsJWT() mfaToken: string;
  @IsString() @Length(6, 12) code: string;
}
export class CodeDto { @IsString() @Length(6, 6) code: string }
export class DisableDto { @IsString() @Length(1, 200) password: string; @IsOptional() @IsString() @Length(6, 12) code?: string }

const sha = (s: string) => createHash('sha256').update(s.trim().toLowerCase()).digest('hex');

/** 2-step verification with an authenticator app (admin, staff and therapist accounts). */
@Injectable()
export class TwoFactorService {
  constructor(
    @InjectRepository(User) private readonly repo: Repository<User>,
    private readonly users: UsersService,
    private readonly crypto: CryptoService,
    private readonly jwt: JwtService,
  ) {}

  private withSecrets(id: string) {
    return this.repo.createQueryBuilder('u').addSelect(['u.totpSecretEnc', 'u.backupCodeHashes', 'u.passwordHash']).where('u.id = :id', { id }).getOne();
  }

  /** Short-lived ticket that only allows the second step of login (never accepted as a normal session). */
  ticket(userId: string) { return this.jwt.sign({ sub: userId, mfa: true }, { expiresIn: '5m' }); }

  /** Checks a 6-digit app code, or a one-time backup code (which is then used up). */
  async check(user: User, code: string): Promise<boolean> {
    const full = await this.withSecrets(user.id);
    if (!full?.totpSecretEnc) return false;
    const secret = this.crypto.decrypt<string>(full.totpSecretEnc);
    if (verifyCode(secret, code)) return true;
    const h = sha(code); const list = full.backupCodeHashes ?? [];
    if (list.includes(h)) { await this.repo.update(user.id, { backupCodeHashes: list.filter((x) => x !== h) }); return true; }
    return false;
  }

  async completeLogin(d: MfaLoginDto) {
    let payload: { sub: string; mfa?: boolean };
    try { payload = this.jwt.verify(d.mfaToken); } catch { throw new UnauthorizedException('This sign-in has expired. Please log in again.'); }
    if (!payload.mfa) throw new UnauthorizedException();
    const user = await this.users.findById(payload.sub);
    if (!user || !user.totpEnabled || !(await this.check(user, d.code))) throw new UnauthorizedException('That code is not right. Please try again.');
    return { accessToken: this.jwt.sign({ sub: user.id }), user: this.users.toPublic(user) };
  }

  async setup(user: User) {
    if (user.role === 'user') throw new BadRequestException('2-step verification is for team accounts');
    if (user.totpEnabled) throw new BadRequestException('2-step verification is already on');
    const secret = newSecret();
    await this.repo.update(user.id, { totpSecretEnc: this.crypto.encrypt(secret) });
    const url = otpauthUrl(secret, user.email);
    return { secret, otpauthUrl: url, qr: await QRCode.toDataURL(url, { margin: 1, width: 220 }) };
  }

  async enable(user: User, code: string) {
    const full = await this.withSecrets(user.id);
    if (!full?.totpSecretEnc) throw new BadRequestException('Start the set-up first');
    if (!verifyCode(this.crypto.decrypt<string>(full.totpSecretEnc), code)) throw new BadRequestException('That code is not right. Check the time on your phone and try again.');
    const codes = Array.from({ length: 8 }, () => randomBytes(5).toString('hex'));
    await this.repo.update(user.id, { totpEnabled: true, backupCodeHashes: codes.map(sha) });
    return { backupCodes: codes };
  }

  async disable(user: User, d: DisableDto) {
    const full = await this.withSecrets(user.id);
    if (!full || !(await bcrypt.compare(d.password, full.passwordHash))) throw new UnauthorizedException('Incorrect password');
    if (full.totpEnabled && !(d.code && (await this.check(user, d.code)))) throw new UnauthorizedException('Enter a current code from your app (or a backup code)');
    await this.repo.update(user.id, { totpEnabled: false, totpSecretEnc: null, backupCodeHashes: null });
    return { ok: true };
  }
}

@Controller('auth')
export class TwoFactorController {
  constructor(private readonly tf: TwoFactorService) {}

  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  @Post('mfa') mfa(@Body() d: MfaLoginDto) { return this.tf.completeLogin(d); }

  @UseGuards(JwtAuthGuard) @Post('2fa/setup') setup(@CurrentUser() u: User) { return this.tf.setup(u); }
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  @UseGuards(JwtAuthGuard) @Post('2fa/enable') enable(@CurrentUser() u: User, @Body() d: CodeDto) { return this.tf.enable(u, d.code); }
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  @UseGuards(JwtAuthGuard) @Post('2fa/disable') disable(@CurrentUser() u: User, @Body() d: DisableDto) { return this.tf.disable(u, d); }
}
