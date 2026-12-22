'use client';
import { useState } from 'react';

export default function PasswordInput({ style, ...props }) {
  const [show, setShow] = useState(false);
  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: '100%' }}>
      <input
        {...props}
        type={show ? 'text' : 'password'}
        style={{ width: '100%', paddingRight: 54, ...style }}
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? 'Hide password' : 'Show password'}
        aria-pressed={show}
        style={{
          position: 'absolute',
          right: 10,
          background: 'transparent',
          border: 0,
          padding: '4px 6px',
          cursor: 'pointer',
          fontSize: '0.78rem',
          fontWeight: 600,
          color: 'var(--ink-soft, #5c4b66)',
        }}
      >
        {show ? 'Hide' : 'Show'}
      </button>
    </div>
  );
}
