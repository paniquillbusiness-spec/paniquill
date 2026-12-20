'use client';
import { createContext, useContext, useEffect, useState } from 'react';

const CartContext = createContext(null);
const KEY = 'paniquill_cart';

export function CartProvider({ children }) {
  const [lines, setLines] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) setLines(JSON.parse(saved));
    } catch (_) {}
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(lines));
    } catch (_) {}
  }, [lines, loaded]);

  const count = lines.reduce((n, l) => n + (l.qty || 1), 0);
  const total = lines.reduce((n, l) => n + l.unitPaise * (l.qty || 1), 0);
  const mrpTotal = lines.reduce((n, l) => n + (l.mrpPaise || l.unitPaise) * (l.qty || 1), 0);

  const add = (p, qty = 1) => {
    setLines((prev) => {
      const existing = prev.find((l) => l.productId === p.id);
      if (existing) {
        return prev.map((l) => (l.productId === p.id ? { ...l, qty: Math.min(20, l.qty + qty) } : l));
      }
      return [
        ...prev,
        {
          productId: p.id,
          slug: p.slug,
          name: p.name,
          tagline: p.tagline || '',
          unitPaise: p.pricePaise,
          mrpPaise: p.mrpPaise || p.pricePaise,
          images: p.images || (p.image ? [p.image] : []),
          qty,
        },
      ];
    });
  };

  const setQty = (productId, qty) => {
    if (qty < 1) return remove(productId);
    setLines((prev) => prev.map((l) => (l.productId === productId ? { ...l, qty: Math.min(20, qty) } : l)));
  };

  const remove = (productId) => {
    setLines((prev) => prev.filter((l) => l.productId !== productId));
  };

  const clear = () => setLines([]);

  return (
    <CartContext.Provider value={{ lines, count, total, mrpTotal, add, setQty, remove, clear }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    return { lines: [], count: 0, total: 0, mrpTotal: 0, add: () => {}, setQty: () => {}, remove: () => {}, clear: () => {} };
  }
  return ctx;
}

