import Link from 'next/link';
import Image from 'next/image';
import Icon from './Icon';
import { rupees } from '@/lib/api';

// Heading where one phrase is set in terracotta italic, like the designs.
export function Title({ as: Tag = 'h2', className = 'h2', text, it, ...rest }) {
  if (!it || !text.includes(it)) return <Tag className={className} {...rest}>{text}</Tag>;
  const [a, b] = text.split(it);
  return <Tag className={className} {...rest}>{a}<em className="it">{it}</em>{b}</Tag>;
}

export function SectionHead({ eyebrow, title, it, sub, right, center, as }) {
  return (
    <div className={center ? 'stack gap-12 center' : 'head-row'} style={center ? { marginBottom: 40, textAlign: 'center' } : undefined}>
      <div className={`stack gap-12 ${center ? 'center' : ''} max-760`}>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <Title as={as} text={title} it={it} />
        {sub && <p className="body-l soft">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function Btn({ href, children, kind = 'primary', arrow = true, className = '', ...rest }) {
  const cls = `btn btn-${kind} ${className}`;
  const inner = <>{children}{arrow && <Icon name="arrow" />}</>;
  return href ? <Link href={href} className={cls} {...rest}>{inner}</Link> : <button className={cls} {...rest}>{inner}</button>;
}

export function TextLink({ href, children }) {
  return <Link href={href} className="link">{children}<Icon name="arrow" /></Link>;
}

export function Crumbs({ items }) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      {items.map(([l, h], i) => (
        <span key={l} className="row gap-8">{h ? <Link href={h}>{l}</Link> : <span>{l}</span>}{i < items.length - 1 && <span aria-hidden="true">/</span>}</span>
      ))}
    </nav>
  );
}

export function Photo({ src, alt = '', ratio = '4 / 3', priority, sizes = '(max-width: 1024px) 100vw, 50vw', className = '', radius }) {
  return (
    <div className={`photo ${className}`} style={{ aspectRatio: ratio, borderRadius: radius }}>
      <Image src={src} alt={alt} fill sizes={sizes} priority={priority} style={{ objectFit: 'cover' }} />
    </div>
  );
}

export function SafetyNote({ children, className = '' }) {
  return (
    <div className={`note ${className}`} role="note">
      <Icon name="heart" />
      <p>{children || 'This is a self check, not a diagnosis. If you feel unsafe or in distress, please contact someone you trust or a helpline right away. Tele-MANAS: 14416 / 1800-891-4416 (24×7 India)'}</p>
    </div>
  );
}

export function ProductCard({ p }) {
  const badge = p.badge || (p.slug === 'careinabox' ? 'Perfect gift' : null);
  return (
    <Link href={`/shop/${p.slug}`} className="pcard">
      <div className="pcard-img">
        <Image src={p.images[0]} alt={p.name} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" />
        {badge && <span className="pill pcard-badge">{badge}</span>}
      </div>
      <div className="row between gap-12" style={{ alignItems: 'flex-start' }}>
        <h3 className="h3">{p.name}</h3>
        <span className="h4" style={{ fontWeight: 500 }}>{rupees(p.price)}</span>
      </div>
      <p className="small soft">{p.tagline}</p>
    </Link>
  );
}

export function TherapistCard({ t }) {
  const initials = t.name.split(' ').map((x) => x[0]).join('').slice(0, 2);
  return (
    <div className="tcard">
      <Link href={`/therapy/${t.slug}`} className="tcard-img" aria-label={`${t.name}, view profile`}>
        {t.photo ? <Image src={t.photo} alt={t.name} fill sizes="(max-width: 640px) 100vw, 25vw" /> : <span className="tcard-initials"><b>{initials}</b></span>}
      </Link>
      <div className="tcard-body">
        <h3>{t.name}</h3>
        <p className="small muted">{t.qualification}</p>
        <div className="tcard-chips">{t.specialities.slice(0, 2).map((x) => <span key={x}>{x}</span>)}</div>
        <div className="tcard-meta"><span><Icon name="clock" />50 min</span><span><Icon name="users" />Video</span></div>
        <b className="tcard-fee">{t.price ? rupees(t.price) : '₹1,500'} per session</b>
        <Link href={`/therapy/${t.slug}#book`} className="btn btn-primary btn-block">Book a session<Icon name="arrow" /></Link>
        <Link href={`/therapy/${t.slug}`} className="link">View profile <Icon name="arrow" /></Link>
      </div>
    </div>
  );
}

export function PostCard({ p }) {
  return (
    <Link href={`/blog/${p.slug}`} className="postcard">
      <div className="postcard-img"><Image src={p.cover || '/img/chaiNote.webp'} alt="" fill sizes="(max-width: 640px) 100vw, 33vw" /></div>
      {p.category && <span className="post-cat">{p.category}</span>}
      <h3 className="h3">{p.title}</h3>
      <p className="small muted row gap-8">{p.minutes || 5} min read <Icon name="arrow" size={14} /></p>
    </Link>
  );
}

// Banner with paper grain and a watermark word, so every page header feels hand made.
export function Banner({ word, bg = 'bg-sand', dark, children, className = '' }) {
  return (
    <section className={`craft ${bg} ${dark ? 'on-dark' : ''} ${className}`}>
      <div className="wrap banner">{children}</div>
      {word && <span className="watermark" aria-hidden="true">{word}</span>}
    </section>
  );
}

export function AnimatedCheck() {
  return (
    <span className="pq-check-wrap" aria-hidden="true">
      <svg className="pq-check-svg" viewBox="0 0 52 52">
        <circle className="pq-check-ring" cx="26" cy="26" r="23" />
        <path className="pq-check-path" d="M15 27.5 L22.5 35 L37.5 18.5" />
      </svg>
    </span>
  );
}

// Reusable circular spinner matching Paniquill's warm palette (terracotta on sand/ivory, apricot on plum).
export function CircleLoader({ label = '', size = 28, dark = false, inline = false, className = '' }) {
  return (
    <div
      className={`pq-loader ${inline ? 'pq-loader--inline' : ''} ${dark ? 'pq-loader--dark' : ''} ${className}`}
      role="status"
      aria-live="polite"
      aria-label={label || 'Loading'}
    >
      <span
        className="pq-spinner"
        style={{ width: size, height: size, borderWidth: Math.max(2, Math.round(size / 10)) }}
        aria-hidden="true"
      />
      {label && <span className="pq-loader-label">{label}</span>}
    </div>
  );
}
