'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';

const CartCtx = createContext(null);
const AuthCtx = createContext(null);
const SiteSettingsCtx = createContext({
  seller_name: 'Paniquill',
  site_email: 'support@paniquill.com',
  site_phone: '',
  support_hours: 'Mon–Sat, 10am–6pm IST',
  helpline_name: 'Tele-MANAS',
  helpline_number: '14416 / 1800-891-4416',
});
const KEY = 'pq_cart_v1';

// Browser storage can be missing or blocked, so every read and write is guarded.
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
const save = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* ignore */ } };

export function Providers({ children }) {
  const [items, setItems] = useState([]);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState(undefined);
  const [siteSettings, setSiteSettings] = useState({
    seller_name: 'Paniquill',
    site_email: 'support@paniquill.com',
    site_phone: '',
    support_hours: 'Mon–Sat, 10am–6pm IST',
    helpline_name: 'Tele-MANAS',
    helpline_number: '14416 / 1800-891-4416',
  });

  useEffect(() => { setItems(load()); setReady(true); }, []);
  useEffect(() => { if (ready) save(items); }, [items, ready]);
  useEffect(() => {
    fetch('/api/settings/public', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d && typeof d === 'object') setSiteSettings((prev) => ({ ...prev, ...d })); })
      .catch(() => {});
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const r = await fetch('/api/auth/session', { credentials: 'include', cache: 'no-store' });
      if (r.status === 401 || r.status === 403) { setUser(null); return null; }
      if (!r.ok) { setUser((prev) => (prev === undefined ? null : prev)); return null; }
      const d = await r.json();
      const u = d.user || null;
      setUser(u);
      return u;
    } catch {
      setUser((prev) => (prev === undefined ? null : prev));
      return null;
    }
  }, []);
  useEffect(() => {
    refreshUser();
    // Keep 15-min access cookie fresh while user stays active in the tab
    const id = setInterval(() => { if (!document.hidden) refreshUser(); }, 12 * 60 * 1000);
    return () => clearInterval(id);
  }, [refreshUser]);

  const cart = useMemo(() => ({
    items, ready,
    count: items.reduce((s, i) => s + i.qty, 0),
    add: (slug, qty = 1) => setItems((cur) => {
      const f = cur.find((i) => i.slug === slug);
      return f ? cur.map((i) => (i.slug === slug ? { ...i, qty: Math.min(10, i.qty + qty) } : i)) : [...cur, { slug, qty }];
    }),
    set: (slug, qty) => setItems((cur) => (qty <= 0 ? cur.filter((i) => i.slug !== slug) : cur.map((i) => (i.slug === slug ? { ...i, qty: Math.min(10, qty) } : i)))),
    clear: () => setItems([])
  }), [items, ready]);

  return (
    <SiteSettingsCtx.Provider value={siteSettings}>
      <AuthCtx.Provider value={{ user, setUser, refreshUser }}>
        <CartCtx.Provider value={cart}>
          <Reveal />
          {children}
        </CartCtx.Provider>
      </AuthCtx.Provider>
    </SiteSettingsCtx.Provider>
  );
}

export const useCart = () => useContext(CartCtx);
export const useAuth = () => useContext(AuthCtx);
export const useSiteSettings = () => useContext(SiteSettingsCtx);

// Fades sections in as they scroll into view, including async Server Component content that streams in.
function Reveal() {
  const path = usePathname();
  useEffect(() => {
    const els = document.querySelectorAll('.reveal:not(.in)');
    if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }),
      { rootMargin: '0px 0px 40px 0px', threshold: 0.01 }
    );
    const observeAll = (root = document) => {
      root.querySelectorAll('.reveal:not(.in)').forEach((el) => io.observe(el));
    };
    observeAll();
    const mo = new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node.nodeType !== 1) continue;
          if (node.classList?.contains('reveal') && !node.classList.contains('in')) io.observe(node);
          observeAll(node);
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, [path]);
  return null;
}
