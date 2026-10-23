import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/user.entity';
import { UsersModule } from '../users/users.module';
import { HubAccessGuard } from './hub-access.guard';
import { HubController } from './hub.controller';
import { HubPromptsAdminController } from './hub-prompts.admin';
import { HubPrompt, MoodEntry, MeterResult, PromptEntry, Reminder } from './hub.entities';
import { HubService } from './hub.service';

@Module({
  imports: [UsersModule, TypeOrmModule.forFeature([MeterResult, PromptEntry, MoodEntry, Reminder, User, HubPrompt])],
  controllers: [HubController, HubPromptsAdminController],
  providers: [HubAccessGuard, HubService],
  exports: [HubAccessGuard, HubService],
})
export class HubModule {}
