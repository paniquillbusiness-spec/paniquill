import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/user.entity';
import { UsersModule } from '../users/users.module';
import { HubAccessGuard } from './hub-access.guard';
import { HubController } from './hub.controller';
import { MoodEntry, MeterResult, PromptEntry, Reminder } from './hub.entities';
import { HubService } from './hub.service';

@Module({
  imports: [UsersModule, TypeOrmModule.forFeature([MeterResult, PromptEntry, MoodEntry, Reminder, User])],
  controllers: [HubController],
  providers: [HubAccessGuard, HubService],
  exports: [HubAccessGuard, HubService],
})
export class HubModule {}
