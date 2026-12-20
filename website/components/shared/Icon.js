// Small stroke icon set drawn for Paniquill. Usage: <Icon name="arrow" />
const P = {
  arrow: 'M4 10h11M11 5l5 5-5 5',
  back: 'M16 10H5M9 5l-5 5 5 5',
  bag: 'M5 7h10l-1 10H6L5 7zM7.5 7V5.5a2.5 2.5 0 0 1 5 0V7',
  user: 'M10 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3.5 17.5c1-3 3.6-4.5 6.5-4.5s5.5 1.5 6.5 4.5',
  search: 'M9 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM13.5 13.5 17 17',
  menu: 'M3 6h14M3 10h14M3 14h14',
  close: 'M5 5l10 10M15 5 5 15',
  heart: 'M10 16.5s-6-3.6-6-8A3.4 3.4 0 0 1 10 6.2 3.4 3.4 0 0 1 16 8.5c0 4.4-6 8-6 8z',
  sparkle: 'M10 2.5c.6 3.6 1.9 4.9 5.5 5.5-3.6.6-4.9 1.9-5.5 5.5-.6-3.6-1.9-4.9-5.5-5.5 3.6-.6 4.9-1.9 5.5-5.5zM15.5 13l.6 1.9 1.9.6-1.9.6-.6 1.9-.6-1.9-1.9-.6 1.9-.6z',
  truck: 'M2.5 5.5h9v8h-9zM11.5 8.5h3l2.5 2.5v2.5h-5.5M5.5 16a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM14 16a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  lock: 'M5.5 9h9v8h-9zM7.5 9V6.5a2.5 2.5 0 0 1 5 0V9',
  shield: 'M10 2.5 16 5v4.5c0 4-2.6 6.6-6 8-3.4-1.4-6-4-6-8V5l6-2.5zM7.5 10l2 2 3.5-3.5',
  book: 'M3 4.5c2.5-1 5-1 7 .5v11c-2-1.5-4.5-1.5-7-.5v-11zM17 4.5c-2.5-1-5-1-7 .5v11c2-1.5 4.5-1.5 7-.5v-11z',
  feather: 'M15.5 4.5c-4-1-9 2-10 9l-1.5 3M6.5 12.5h5M15.5 4.5c.5 4-2 8-6 8',
  clock: 'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM10 6v4l2.5 2',
  chat: 'M4 4.5h12v8.5H9l-3.5 3v-3H4z',
  users: 'M7.5 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2.5 16.5c.7-2.6 2.6-4 5-4s4.3 1.4 5 4M13.5 4a2.6 2.6 0 0 1 0 5M15 12.6c1.5.5 2.4 1.7 2.8 3.4',
  gauge: 'M3.5 14a6.5 6.5 0 1 1 13 0M10 14l3-4.5',
  mirror: 'M10 13a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM10 13v4M7 17h6',
  mail: 'M3 5h14v10H3zM3 5.5l7 5.5 7-5.5',
  phone: 'M5 3h3l1.5 4-2 1.3a9 9 0 0 0 4.2 4.2L13 10.5l4 1.5v3a2 2 0 0 1-2 2A13 13 0 0 1 3 5a2 2 0 0 1 2-2z',
  plus: 'M10 4v12M4 10h12',
  minus: 'M4 10h12',
  check: 'M4.5 10.5 8 14l7.5-8',
  insta: 'M6 3h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM10 13.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM14.3 5.8h.01',
  pin: 'M10 17.5s5.5-5 5.5-9.5a5.5 5.5 0 0 0-11 0c0 4.5 5.5 9.5 5.5 9.5zM10 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  gift: 'M3 8h14v3H3zM4.5 11h11v6h-11zM10 8v9M10 8S8.8 3.5 6.6 4.4C5 5 6.2 8 10 8zM10 8s1.2-4.5 3.4-3.6C15 5 13.8 8 10 8z',
  play: 'M7 5l8 5-8 5z',
  refresh: 'M16 10a6 6 0 1 1-1.8-4.3M16 4v3.5h-3.5'
};

export default function Icon({ name, size = 18, className, strokeWidth = 1.6, title }) {
  const d = P[name];
  if (!d) return null;
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden={title ? undefined : true} role={title ? 'img' : undefined}>
      {title ? <title>{title}</title> : null}
      <path d={d} />
    </svg>
  );
}
