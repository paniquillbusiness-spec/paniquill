import { BadRequestException, Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Query, Res, UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, In, Repository } from 'typeorm';
import { JwtAuthGuard, Roles, RolesGuard, RequirePerm } from '../auth/guards';
import { Product } from '../products/product.entity';
import { BlogPost } from './blog-post.entity';
import { BlogDto, ReorderDto, TherapistDto } from './cms.dto';
import { readMinutes, renderMarkdown, slugify } from './content.util';
import { Therapist } from './therapist.entity';

/** Never expose the login link or the private video-call link on public pages. */
function publicTherapist(t: Therapist) {
  const { userId: _u, meetingLink: _m, ...rest } = t;
  return rest;
}

/** Public therapist directory. Only active profiles are returned. */
@Controller('therapists')
export class TherapistsController {
  constructor(@InjectRepository(Therapist) private readonly repo: Repository<Therapist>) {}

  @Get() async list() { return (await this.repo.find({ where: { active: true }, order: { sortOrder: 'ASC', name: 'ASC' } })).map(publicTherapist); }

  @Get(':slug')
  async one(@Param('slug') slug: string) {
    const t = await this.repo.findOne({ where: { slug, active: true } });
    if (!t) throw new NotFoundException('Therapist not found');
    return publicTherapist(t);
  }
}

/** Public blog. Only published posts are returned; drafts never leave the admin API. */
@Controller('blog')
export class BlogController {
  constructor(@InjectRepository(BlogPost) private readonly repo: Repository<BlogPost>) {}

  private readonly card = ['id', 'title', 'slug', 'category', 'coverImage', 'coverAlt', 'excerpt', 'publishedAt', 'readMinutes', 'authorName'] as const;

  @Get('categories')
  async categories() {
    const rows = await this.repo.createQueryBuilder('p').select('p.category', 'category').addSelect('COUNT(*)', 'count')
      .where("p.status = 'published'").groupBy('p.category').orderBy('p.category').getRawMany<{ category: string; count: string }>();
    return rows.map((r) => ({ category: r.category, count: Number(r.count) }));
  }

  @Get()
  async list(@Query('category') category?: string, @Query('q') q?: string, @Query('page') page = '1', @Query('limit') limit = '9') {
    const take = Math.min(24, Math.max(1, Number(limit) || 9));
    const skip = (Math.max(1, Number(page) || 1) - 1) * take;
    const where: Record<string, unknown> = { status: 'published' };
    if (category) where['category'] = category;
    const base = q?.trim() ? [{ ...where, title: ILike(`%${q.trim().slice(0, 60)}%`) }, { ...where, excerpt: ILike(`%${q.trim().slice(0, 60)}%`) }] : where;
    const [items, total] = await this.repo.findAndCount({ where: base, order: { publishedAt: 'DESC' }, take, skip, select: [...this.card] });
    return { items, total, page: Math.floor(skip / take) + 1, pages: Math.max(1, Math.ceil(total / take)) };
  }

  @Get(':slug')
  async one(@Param('slug') slug: string) {
    const post = await this.repo.findOne({ where: { slug, status: 'published' } });
    if (!post) throw new NotFoundException('Post not found');
    const related = await this.repo.find({ where: { status: 'published' }, order: { publishedAt: 'DESC' }, take: 4, select: [...this.card] });
    const { body: _md, ...publicPost } = post;
    return { post: publicPost, related: related.filter((r) => r.id !== post.id).slice(0, 3) };
  }
}

@Controller('search')
export class SearchController {
  constructor(
    @InjectRepository(Product) private readonly products: Repository<Product>,
    @InjectRepository(BlogPost) private readonly posts: Repository<BlogPost>,
    @InjectRepository(Therapist) private readonly therapists: Repository<Therapist>,
  ) {}

  @Get()
  async search(@Query('q') raw = '') {
    const q = raw.trim().slice(0, 60);
    if (q.length < 2) return [];
    const like = ILike(`%${q}%`);
    const [p, b, t] = await Promise.all([
      this.products.find({ where: [{ active: true, name: like }, { active: true, tagline: like }], take: 5 }),
      this.posts.find({ where: [{ status: 'published', title: like }, { status: 'published', excerpt: like }], take: 5, order: { publishedAt: 'DESC' } }),
      this.therapists.find({ where: [{ active: true, name: like }, { active: true, credentials: like }], take: 5 }),
    ]);
    return [
      ...p.map((x) => ({ type: 'Shop', title: x.name, subtitle: x.tagline, url: `/shop/${x.slug}` })),
      ...t.map((x) => ({ type: 'Therapist', title: x.name, subtitle: x.credentials, url: `/therapy/${x.slug}` })),
      ...b.map((x) => ({ type: 'Blog', title: x.title, subtitle: x.category, url: `/blog/${x.slug}` })),
    ];
  }
}

/** Admin screens for therapists and blog posts (the admin pages themselves are built in Milestone 6). */
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
@RequirePerm('content')
export class CmsAdminController {
  constructor(
    @InjectRepository(Therapist) private readonly therapists: Repository<Therapist>,
    @InjectRepository(BlogPost) private readonly posts: Repository<BlogPost>,
  ) {}

  // ---- therapists ----
  @Get('therapists') listTherapists() { return this.therapists.find({ order: { sortOrder: 'ASC', name: 'ASC' } }); }

  @Post('therapists')
  async createTherapist(@Body() dto: TherapistDto) {
    const slug = await this.uniqueSlug(this.therapists, dto.slug || slugify(dto.name));
    const last = await this.therapists.count();
    return this.therapists.save(this.therapists.create({ ...dto, slug, sortOrder: dto.sortOrder ?? last }));
  }

  @Patch('therapists/:id')
  async updateTherapist(@Param('id') id: string, @Body() dto: Partial<TherapistDto>) {
    const t = await this.therapists.findOne({ where: { id } });
    if (!t) throw new NotFoundException();
    if (dto.slug && dto.slug !== t.slug) dto.slug = await this.uniqueSlug(this.therapists, dto.slug, t.id);
    return this.therapists.save(Object.assign(t, dto));
  }

  @Post('therapists-reorder')
  async reorder(@Body() dto: ReorderDto) {
    const found = await this.therapists.find({ where: { id: In(dto.ids) } });
    await Promise.all(found.map((t) => this.therapists.update(t.id, { sortOrder: dto.ids.indexOf(t.id) })));
    return { ok: true };
  }

  @Delete('therapists/:id')
  async deleteTherapist(@Param('id') id: string) { await this.therapists.delete(id); return { ok: true }; }

  // ---- blog ----
  @Get('blog') listPosts() { return this.posts.find({ order: { updatedAt: 'DESC' } }); }

  @Get('blog/:id')
  async onePost(@Param('id') id: string) {
    const p = await this.posts.findOne({ where: { id } });
    if (!p) throw new NotFoundException();
    return p;
  }

  @Post('blog')
  async createPost(@Body() dto: BlogDto) {
    return this.posts.save(this.applyPost(this.posts.create({ authorName: 'Paniquill Team', category: 'General' }), dto, await this.uniqueSlug(this.posts, dto.slug || slugify(dto.title))));
  }

  @Patch('blog/:id')
  async updatePost(@Param('id') id: string, @Body() dto: Partial<BlogDto>) {
    const p = await this.posts.findOne({ where: { id } });
    if (!p) throw new NotFoundException();
    const slug = dto.slug && dto.slug !== p.slug ? await this.uniqueSlug(this.posts, dto.slug, p.id) : p.slug;
    return this.posts.save(this.applyPost(p, dto, slug));
  }

  @Delete('blog/:id')
  async deletePost(@Param('id') id: string) { await this.posts.delete(id); return { ok: true }; }

  private applyPost(post: BlogPost, dto: Partial<BlogDto>, slug: string): BlogPost {
    Object.assign(post, dto, { slug });
    if (post.coverImage && !post.coverAlt?.trim()) throw new BadRequestException('Please describe the cover image (alt text) for people using screen readers.');
    post.bodyHtml = renderMarkdown(post.body);
    post.readMinutes = readMinutes(post.body);
    if (post.status === 'published' && !post.publishedAt) post.publishedAt = new Date();
    if (post.status === 'draft') post.publishedAt = dto.publishedAt ? new Date(dto.publishedAt) : post.publishedAt;
    if (dto.publishedAt) post.publishedAt = new Date(dto.publishedAt);
    return post;
  }

  private async uniqueSlug<T extends { id: string; slug: string }>(repo: Repository<T>, base: string, selfId?: string): Promise<string> {
    let slug = base, n = 2;
    // eslint-disable-next-line no-await-in-loop
    while (true) {
      const hit = await repo.findOne({ where: { slug } as never });
      if (!hit || hit.id === selfId) return slug;
      slug = `${base}-${n++}`;
    }
  }
}

/** sitemap.xml for search engines. Lists only public pages (never drafts, admin or account pages). */
@Controller('sitemap.xml')
export class SitemapController {
  constructor(
    @InjectRepository(Therapist) private readonly therapists: Repository<Therapist>,
    @InjectRepository(BlogPost) private readonly posts: Repository<BlogPost>,
    @InjectRepository(Product) private readonly products: Repository<Product>,
  ) {}

  @Get()
  async xml(@Res() res: import('express').Response) {
    const base = (process.env.SITE_URL || 'http://localhost:4200').replace(/\/+$/, '');
    const fixed = ['', '/shop', '/therapy', '/blog', '/about', '/contact', '/faq', '/privacy', '/terms', '/shipping-returns', '/collaborate'];
    const [prods, blog, ther] = await Promise.all([
      this.products.find({ where: { active: true }, select: ['slug'] }),
      this.posts.find({ where: { status: 'published' }, select: ['slug', 'publishedAt'] }),
      this.therapists.find({ where: { active: true }, select: ['slug'] }),
    ]);
    const urls: { loc: string; lastmod?: string }[] = [
      ...fixed.map((p) => ({ loc: p })),
      ...prods.map((p) => ({ loc: `/shop/${p.slug}` })),
      ...ther.map((t) => ({ loc: `/therapy/${t.slug}` })),
      ...blog.map((b) => ({ loc: `/blog/${b.slug}`, lastmod: b.publishedAt ? new Date(b.publishedAt).toISOString().slice(0, 10) : undefined })),
    ];
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const body = urls.map((u) => `<url><loc>${esc(base + u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('');
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</urlset>`);
  }
}
