import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put, Query, Res, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ConfigService } from '@nestjs/config';
import { Response } from 'express';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsInt, IsOptional, IsString, Length, Max, MaxLength, Min } from 'class-validator';
import { CurrentUser, JwtAuthGuard } from '../auth/guards';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { HubAccessGuard } from './hub-access.guard';
import { GAD7_ANSWERS, GAD7_QUESTIONS, MOODS, PROMPT_CATEGORIES } from './hub.content';
import { HubService } from './hub.service';

class MeterDto { @IsArray() @ArrayMinSize(7) @ArrayMaxSize(7) @IsInt({ each: true }) @Min(0, { each: true }) @Max(3, { each: true }) answers: number[]; }
class EntryDto { @IsString() @MaxLength(40) category: string; @IsString() @MaxLength(400) prompt: string; @IsString() @Length(1, 8000) text: string; }
class MoodDto { @IsString() mood: string; @IsInt() @Min(1) @Max(5) intensity: number; @IsOptional() @IsString() @MaxLength(500) note?: string; }
class ReminderDto { @IsBoolean() enabled: boolean; @IsString() time: string; @IsString() @MaxLength(60) timezone: string; }

@Controller('hub')
export class HubController {
  constructor(private readonly users: UsersService, private readonly hub: HubService, private readonly config: ConfigService) {}

  /** Always available to logged-in users, so the site can show "X days left" or the upgrade prompt. */
  @UseGuards(JwtAuthGuard)
  @Get('status')
  status(@CurrentUser() user: User) { return this.users.access(user); }

  /** One-click unsubscribe link inside reminder emails (no login needed). */
  @Get('reminder/unsubscribe')
  async unsub(@Query('u') u: string, @Query('t') t: string, @Res() res: Response) {
    const ok = await this.hub.unsubscribe(u ?? '', t ?? '');
    res.redirect(`${this.config.get<string>('PUBLIC_URL') ?? 'http://localhost:4200'}/newsletter/${ok ? 'reminders-off' : 'invalid'}`);
  }

  @UseGuards(JwtAuthGuard, HubAccessGuard)
  @Get('tools')
  tools() {
    return [
      { key: 'anxiety-meter', name: 'Anxiety Meter Test', ready: true },
      { key: 'sample-pages', name: 'Sample Journal Pages', ready: true },
      { key: 'reflection-prompts', name: 'Reflection Prompts', ready: true },
      { key: 'mood-mirror', name: 'Mood Mirror', ready: true },
    ];
  }

  @UseGuards(JwtAuthGuard, HubAccessGuard) @Get('meter/questions') questions() { return { questions: GAD7_QUESTIONS, answers: GAD7_ANSWERS }; }
  @UseGuards(JwtAuthGuard, HubAccessGuard) @Throttle({ default: { limit: 20, ttl: 60_000 } }) @Post('meter') meter(@CurrentUser() u: User, @Body() b: MeterDto) { return this.hub.submitMeter(u, b.answers); }
  @UseGuards(JwtAuthGuard, HubAccessGuard) @Get('meter/history') meterHistory(@CurrentUser() u: User) { return this.hub.meterHistory(u); }
  @UseGuards(JwtAuthGuard, HubAccessGuard) @Delete('meter/:id') delMeter(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.hub.deleteMeter(u, id); }

  @UseGuards(JwtAuthGuard, HubAccessGuard) @Get('prompts/today') today(@Query('category') c = 'Mindfulness', @Query('n') n = '0') { return { categories: PROMPT_CATEGORIES, ...this.hub.today(c, Number(n) || 0) }; }
  @UseGuards(JwtAuthGuard, HubAccessGuard) @Post('prompts/entries') saveEntry(@CurrentUser() u: User, @Body() b: EntryDto) { return this.hub.saveEntry(u, b.category, b.prompt, b.text); }
  @UseGuards(JwtAuthGuard, HubAccessGuard) @Get('prompts/entries') entries(@CurrentUser() u: User) { return this.hub.listEntries(u); }
  @UseGuards(JwtAuthGuard, HubAccessGuard) @Delete('prompts/entries/:id') delEntry(@CurrentUser() u: User, @Param('id') id: string) { return this.hub.deleteEntry(u, id); }

  @UseGuards(JwtAuthGuard, HubAccessGuard) @Get('mood/moods') moodList() { return MOODS; }
  @UseGuards(JwtAuthGuard, HubAccessGuard) @Post('mood') mood(@CurrentUser() u: User, @Body() b: MoodDto) { return this.hub.saveMood(u, b.mood, b.intensity, b.note ?? ''); }
  @UseGuards(JwtAuthGuard, HubAccessGuard) @Get('mood/week') week(@CurrentUser() u: User) { return this.hub.moodWeek(u); }

  @UseGuards(JwtAuthGuard, HubAccessGuard) @Get('reminder') getReminder(@CurrentUser() u: User) { return this.hub.getReminder(u); }
  @UseGuards(JwtAuthGuard, HubAccessGuard) @Put('reminder') setReminder(@CurrentUser() u: User, @Body() b: ReminderDto) { return this.hub.setReminder(u, b.enabled, b.time, b.timezone); }
}
