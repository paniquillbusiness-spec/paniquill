import { Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentUser, JwtAuthGuard } from '../auth/guards';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { HubAccessGuard } from './hub-access.guard';

@Controller('hub')
@UseGuards(JwtAuthGuard)
export class HubController {
  constructor(private readonly users: UsersService) {}

  /** Always available to logged-in users, so the site can show "X days left" or the upgrade prompt. */
  @Get('status')
  status(@CurrentUser() user: User) {
    return this.users.access(user);
  }

  /** Example of a trial-gated endpoint. The four tools (phase 2/3) will sit behind this same guard. */
  @UseGuards(HubAccessGuard)
  @Get('tools')
  tools() {
    return [
      { key: 'anxiety-meter', name: 'Anxiety Meter Test', ready: false },
      { key: 'sample-pages', name: 'Sample Journal Pages', ready: false },
      { key: 'reflection-prompts', name: 'Reflection Prompts', ready: false },
      { key: 'mood-mirror', name: 'Mood Mirror', ready: false },
    ];
  }
}
