import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';
import { MailService } from '../mail/mail.service';
import { UsersService } from '../users/users.service';
import { User } from '../users/user.entity';
import { ForgotDto, GoogleDto, LoginDto, ResetDto, SignupDto } from './auth.dto';

@Injectable()
export class AuthService {
  constructor(private readonly users: UsersService, private readonly jwt: JwtService, private readonly mail: MailService, private readonly config: ConfigService) {}

  async signup(dto: SignupDto) {
    if (await this.users.findByEmail(dto.email)) {
      throw new ConflictException('An account with this email already exists');
    }
    const user = await this.users.create({
      email: dto.email,
      name: dto.name.trim(),
      passwordHash: await bcrypt.hash(dto.password, 12),
      consentAt: new Date(),
    });
    return this.session(user.id, this.users.toPublic(user));
  }

  async login(dto: LoginDto) {
    const user = await this.users.findByEmailWithHash(dto.email);
    const ok = user && (await bcrypt.compare(dto.password, user.passwordHash));
    if (!user || !ok) throw new UnauthorizedException('Incorrect email or password');
    return this.signIn(user);
  }

  /** Sign in with Google: we ask Google to check the token, and make sure it was issued for OUR app. */
  async google(dto: GoogleDto) {
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID');
    if (!clientId) throw new BadRequestException('Google sign-in is not switched on');
    let info: { aud?: string; email?: string; email_verified?: string | boolean; name?: string };
    try {
      const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(dto.credential)}`);
      if (!res.ok) throw new Error('bad token');
      info = await res.json();
    } catch {
      throw new UnauthorizedException('Google sign-in failed. Please try again.');
    }
    if (info.aud !== clientId || !info.email || String(info.email_verified) !== 'true') throw new UnauthorizedException('Google sign-in failed. Please try again.');
    let user = await this.users.findByEmail(info.email);
    if (!user) {
      user = await this.users.create({
        email: info.email,
        name: (info.name ?? info.email.split('@')[0]).slice(0, 80),
        passwordHash: await bcrypt.hash(randomBytes(32).toString('hex'), 12),
        consentAt: new Date(),
      });
    }
    return this.signIn(user);
  }

  /** Always answers the same way so nobody can find out which emails have accounts. */
  async forgot(dto: ForgotDto) {
    const user = await this.users.findByEmail(dto.email);
    if (user) {
      const token = randomBytes(32).toString('hex');
      await this.users.setResetToken(user.id, createHash('sha256').update(token).digest('hex'), new Date(Date.now() + 3_600_000));
      const base = this.config.get<string>('PUBLIC_URL') ?? 'http://localhost:4200';
      const link = `${base}/reset-password?token=${token}`;
      await this.mail.send({
        to: user.email,
        subject: 'Reset your Paniquill password',
        html: `<p>Hi ${user.name},</p><p>Use this link to choose a new password. It works for one hour.</p><p><a href="${link}">Reset my password</a></p><p>If you did not ask for this, you can ignore this email.</p>`,
        text: `Reset your Paniquill password (valid for one hour): ${link}`,
      });
    }
    return { ok: true };
  }

  async reset(dto: ResetDto) {
    const user = await this.users.findByResetHash(createHash('sha256').update(dto.token).digest('hex'));
    if (!user || !user.resetExpiresAt || user.resetExpiresAt < new Date()) throw new BadRequestException('This reset link is invalid or has expired. Please ask for a new one.');
    await this.users.setPassword(user.id, await bcrypt.hash(dto.password, 12));
    return { ok: true };
  }

  /** Accounts with 2-step verification get a 5-minute ticket for the code step instead of a session. */
  private signIn(user: User) {
    if (user.totpEnabled) return { mfaRequired: true, mfaToken: this.jwt.sign({ sub: user.id, mfa: true }, { expiresIn: '5m' }) };
    return this.session(user.id, this.users.toPublic(user));
  }

  private session(userId: string, user: ReturnType<UsersService['toPublic']>) {
    return { accessToken: this.jwt.sign({ sub: userId }), user };
  }
}
