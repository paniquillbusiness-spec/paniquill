
import { Injectable, inject, DOCUMENT } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

/** Sets the page title and the text/picture shown in Google results and when the page is shared. */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly doc = inject(DOCUMENT);

  /** Call once real page content (a product, an article, a therapist) has loaded. */
  set(opts: { title: string; description?: string; image?: string | null; type?: 'website' | 'article' | 'product' }) {
    const full = opts.title.includes('Paniquill') ? opts.title : `${opts.title} | Paniquill`;
    this.title.setTitle(full);
    this.meta.updateTag({ property: 'og:title', content: full });
    if (opts.description) {
      const d = opts.description.replace(/\s+/g, ' ').trim().slice(0, 300);
      this.meta.updateTag({ name: 'description', content: d });
      this.meta.updateTag({ property: 'og:description', content: d });
    }
    if (opts.image) this.meta.updateTag({ property: 'og:image', content: this.absolute(opts.image) });
    this.meta.updateTag({ property: 'og:type', content: opts.type ?? 'website' });
  }

  /** Called on every page change: the web address of the page, and whether search engines may list it. */
  onNavigate(path: string, isPrivate: boolean) {
    const url = this.absolute(path.split('?')[0].split('#')[0] || '/');
    this.meta.updateTag({ property: 'og:url', content: url });
    this.meta.updateTag({ property: 'og:site_name', content: 'Paniquill' });
    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    let link = this.doc.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) { link = this.doc.createElement('link'); link.rel = 'canonical'; this.doc.head.appendChild(link); }
    link.href = url;
    if (isPrivate) this.meta.updateTag({ name: 'robots', content: 'noindex, nofollow' });
    else this.meta.removeTag("name='robots'");
    const t = this.title.getTitle();
    this.meta.updateTag({ property: 'og:title', content: t });
  }

  /** Loads the visitor counter only if the site owner switched it on (see ANALYTICS_* in .env). */
  async loadAnalytics() {
    try {
      const cfg = await (await fetch('/analytics-config.json')).json() as { provider?: string; src?: string; id?: string };
      if (!cfg.provider || !cfg.src || !cfg.id || /^(localhost|127\.)/.test(location.hostname)) return;
      const s = this.doc.createElement('script');
      s.defer = true; s.src = cfg.src;
      if (cfg.provider === 'umami') s.setAttribute('data-website-id', cfg.id); else s.setAttribute('data-domain', cfg.id);
      this.doc.head.appendChild(s);
    } catch { /* analytics is optional */ }
  }

  private absolute(path: string) {
    if (/^https?:\/\//.test(path)) return path;
    const origin = this.doc.location?.origin ?? '';
    return origin + (path.startsWith('/') ? path : '/' + path);
  }
}
