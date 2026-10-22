import { Body, Controller, Post } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Throttle } from '@nestjs/throttler';
import { IsEmail, IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { Repository } from 'typeorm';
import { ContactMessage } from './contact-message.entity';

export class ContactDto {
  @IsIn(['general', 'therapy', 'orders', 'collaboration']) topic: string;
  @IsString() @Length(2, 80) name: string;
  @IsEmail() email: string;
  @IsOptional() @IsString() @MaxLength(20) phone?: string;
  @IsString() @Length(5, 3000) message: string;
}

@Controller('contact')
export class ContactController {
  constructor(@InjectRepository(ContactMessage) private readonly repo: Repository<ContactMessage>) {}

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post()
  async send(@Body() dto: ContactDto) {
    await this.repo.save(this.repo.create({ ...dto, phone: dto.phone ?? null }));
    return { ok: true };
  }
}
