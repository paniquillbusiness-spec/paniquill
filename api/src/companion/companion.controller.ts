import { Body, Controller, Delete, Get, Module, Param, Post, UseGuards } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Throttle } from '@nestjs/throttler';
import { IsString, Length } from 'class-validator';
import { CurrentUser, JwtAuthGuard } from '../auth/guards';
import { HubAccessGuard } from '../hub/hub-access.guard';
import { HubModule } from '../hub/hub.module';
import { UsersModule } from '../users/users.module';
import { MoodEntry, PromptEntry } from '../hub/hub.entities';
import { User } from '../users/user.entity';
import { ChatMessage, MemoryItem, MonthlyUsage, SafetyEvent } from './companion.entities';
import { CompanionService } from './companion.service';

class ChatDto { @IsString() @Length(1, 1500) message: string; }

@Controller('companion')
@UseGuards(JwtAuthGuard, HubAccessGuard)
export class CompanionController {
  constructor(private readonly svc: CompanionService) {}
  @Get('status') status() { return { available: this.svc.available }; }
  @Get('history') history(@CurrentUser() u: User) { return this.svc.history(u); }
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  @Post('chat') chat(@CurrentUser() u: User, @Body() b: ChatDto) { return this.svc.chat(u, b.message.trim()); }
  @Post('new') newConversation(@CurrentUser() u: User) { return this.svc.endConversation(u); }
  @Get('memory') memory(@CurrentUser() u: User) { return this.svc.listMemory(u); }
  @Delete('memory') clearMemory(@CurrentUser() u: User) { return this.svc.deleteMemory(u); }
  @Delete('memory/:id') deleteMemory(@CurrentUser() u: User, @Param('id') id: string) { return this.svc.deleteMemory(u, id); }
}

@Module({
  imports: [HubModule, UsersModule, TypeOrmModule.forFeature([ChatMessage, MemoryItem, SafetyEvent, MonthlyUsage, MoodEntry, PromptEntry])],
  controllers: [CompanionController],
  providers: [CompanionService],
  exports: [CompanionService],
})
export class CompanionModule {}
