import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { UsersService } from '../users/users.service';
import { LoginDto, SignupDto } from './auth.dto';

@Injectable()
export class AuthService {
  constructor(private readonly users: UsersService, private readonly jwt: JwtService) {}

  async signup(dto: SignupDto) {
    if (await this.users.findByEmail(dto.email)) {
      throw new ConflictException('An account with this email already exists');
    }
    const user = await this.users.create({
      email: dto.email,
      name: dto.name.trim(),
      passwordHash: await bcrypt.hash(dto.password, 12),
    });
    return this.session(user.id, this.users.toPublic(user));
  }

  async login(dto: LoginDto) {
    const user = await this.users.findByEmailWithHash(dto.email);
    const ok = user && (await bcrypt.compare(dto.password, user.passwordHash));
    if (!user || !ok) throw new UnauthorizedException('Incorrect email or password');
    return this.session(user.id, this.users.toPublic(user));
  }

  private session(userId: string, user: ReturnType<UsersService['toPublic']>) {
    return { accessToken: this.jwt.sign({ sub: userId }), user };
  }
}
