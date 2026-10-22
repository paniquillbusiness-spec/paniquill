import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { User } from './user.entity';

export interface Access {
  status: 'trial' | 'active' | 'expired';
  hasHubAccess: boolean;
  daysLeft: number;
  trialEndsAt: Date;
  planActiveUntil: Date | null;
}

const DAY_MS = 86_400_000;

@Injectable()
export class UsersService implements OnModuleInit {
  constructor(
    @InjectRepository(User) private readonly repo: Repository<User>,
    private readonly config: ConfigService,
  ) {}

  /** Creates the first admin from ADMIN_EMAIL / ADMIN_PASSWORD if it does not exist. */
  async onModuleInit() {
    const email = this.config.get<string>('ADMIN_EMAIL');
    const password = this.config.get<string>('ADMIN_PASSWORD');
    if (!email || !password) return;
    if (await this.findByEmail(email)) return;
    await this.create({
      email,
      name: 'Admin',
      role: 'admin',
      passwordHash: await bcrypt.hash(password, 12),
    });
  }

  findByEmail(email: string) {
    return this.repo.findOne({ where: { email: email.toLowerCase() } });
  }

  /** Only for login: the one place that needs the password hash. */
  findByEmailWithHash(email: string) {
    return this.repo
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.email = :email', { email: email.toLowerCase() })
      .getOne();
  }

  findById(id: string) {
    return this.repo.findOne({ where: { id } });
  }

  findAll() {
    return this.repo.find({ order: { createdAt: 'DESC' } });
  }

  count() {
    return this.repo.count();
  }

  create(data: Pick<User, 'email' | 'name' | 'passwordHash'> & Partial<User>) {
    const trialDays = Number(this.config.get('TRIAL_DAYS') ?? 7);
    const user = this.repo.create({
      role: 'user',
      planActiveUntil: null,
      ...data,
      email: data.email.toLowerCase(),
      trialEndsAt: new Date(Date.now() + trialDays * DAY_MS),
    });
    return this.repo.save(user);
  }

  /** Journal Hub access rule: inside the free trial, or inside a paid period. */
  access(user: User): Access {
    const now = Date.now();
    const trialEnd = new Date(user.trialEndsAt).getTime();
    const planEnd = user.planActiveUntil ? new Date(user.planActiveUntil).getTime() : 0;
    const onPlan = planEnd > now;
    const onTrial = trialEnd > now;
    const end = Math.max(trialEnd, planEnd);
    return {
      status: onPlan ? 'active' : onTrial ? 'trial' : 'expired',
      hasHubAccess: onPlan || onTrial,
      daysLeft: Math.max(0, Math.ceil((end - now) / DAY_MS)),
      trialEndsAt: user.trialEndsAt,
      planActiveUntil: user.planActiveUntil,
    };
  }

  toPublic(user: User) {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      access: this.access(user),
    };
  }
}
