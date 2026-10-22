import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { HubAccessGuard } from './hub-access.guard';
import { HubController } from './hub.controller';

@Module({
  imports: [UsersModule],
  controllers: [HubController],
  providers: [HubAccessGuard],
  exports: [HubAccessGuard],
})
export class HubModule {}
