import { Body, Controller, Delete, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { IsIn, IsOptional, IsString, Length } from 'class-validator';
import { JwtAuthGuard, RequirePerm, Roles, RolesGuard } from '../auth/guards';
import { PROMPT_CATEGORIES } from './hub.content';
import { HubService } from './hub.service';

const STATUSES = ['draft', 'approved', 'archived'] as const;
class PromptDto {
  @IsIn(PROMPT_CATEGORIES as unknown as string[]) category: string;
  @IsString() @Length(5, 400) text: string;
  @IsOptional() @IsIn(STATUSES as unknown as string[]) status?: 'draft' | 'approved' | 'archived';
}
class PromptPatchDto {
  @IsOptional() @IsIn(PROMPT_CATEGORIES as unknown as string[]) category?: string;
  @IsOptional() @IsString() @Length(5, 400) text?: string;
  @IsOptional() @IsIn(STATUSES as unknown as string[]) status?: 'draft' | 'approved' | 'archived';
}
class ApproveAllDto { @IsOptional() @IsIn(PROMPT_CATEGORIES as unknown as string[]) category?: string }

/** Admin > Hub prompts: review drafted prompts, edit them, approve or archive. Members only ever see approved ones. */
@Controller('admin/hub-prompts')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
@RequirePerm('content')
export class HubPromptsAdminController {
  constructor(private readonly hub: HubService) {}
  @Get() list() { return this.hub.hubPrompts.find({ order: { category: 'ASC', sortOrder: 'ASC', createdAt: 'ASC' } }); }
  @Get('categories') categories() { return PROMPT_CATEGORIES; }
  @Post() async create(@Body() d: PromptDto) {
    const r = await this.hub.hubPrompts.save(this.hub.hubPrompts.create({ category: d.category, text: d.text.replace(/<[^>]*>/g, '').trim(), status: d.status ?? 'draft', sortOrder: 9999 }));
    await this.hub.refreshPrompts(); return r;
  }
  @Patch(':id') async update(@Param('id', ParseUUIDPipe) id: string, @Body() d: PromptPatchDto) {
    const r = await this.hub.hubPrompts.findOne({ where: { id } }); if (!r) throw new NotFoundException('Prompt not found');
    Object.assign(r, { ...d, text: d.text ? d.text.replace(/<[^>]*>/g, '').trim() : r.text });
    await this.hub.hubPrompts.save(r); await this.hub.refreshPrompts(); return r;
  }
  @Post('approve-all') async approveAll(@Body() d: ApproveAllDto) {
    await this.hub.hubPrompts.update(d.category ? { status: 'draft', category: d.category } : { status: 'draft' }, { status: 'approved' });
    await this.hub.refreshPrompts(); return { ok: true };
  }
  @Delete(':id') async remove(@Param('id', ParseUUIDPipe) id: string) { await this.hub.hubPrompts.delete(id); await this.hub.refreshPrompts(); return { ok: true }; }
}
