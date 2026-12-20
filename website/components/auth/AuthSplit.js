import Image from 'next/image';

const TICK = <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" fill="currentColor" /></svg>;

// Left panel for log in (photo) and sign up (plum with rings), form on the right.
export default function AuthSplit({ kind = 'login', children }) {
  return (
    <div className="auth">
      {kind === 'login' ? (
        <div className="auth-art">
          <Image src="/img/cozy/authPhoto.webp" alt="" fill priority sizes="46vw" className="auth-img" />
          <p className="auth-quote">“Welcome back. Your pages kept your place.”</p>
          <p className="auth-sub">Your journal, moods and check ins are private to you.</p>
        </div>
      ) : (
        <div className="auth-art plum">
          <span className="auth-rings" aria-hidden="true" />
          <p className="eyebrow" style={{ color: 'var(--apricot)' }}>Journal Hub · 7 days free</p>
          <h2 className="auth-quote" style={{ fontStyle: 'normal' }}>A gentle space that is <em className="it" style={{ color: 'var(--apricot)' }}>only yours.</em></h2>
          <ul className="auth-list">{['Every Hub tool, free for 7 days', 'Private by design, no one reads your entries', 'Cancel any time'].map((t) => <li key={t}><span>{TICK}</span>{t}</li>)}</ul>
        </div>
      )}
      <div className="auth-form">{children}</div>
    </div>
  );
}
