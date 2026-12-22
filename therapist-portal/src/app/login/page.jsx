'use client';
import { useState } from 'react';
import { useTherapistAuth } from '../../lib/auth';
import PasswordInput from '../../components/PasswordInput';

export default function TherapistLoginPage() {
  const { login } = useTherapistAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="gate">
      <section className="gate-art">
        <div className="gate-brand">
          <span className="gate-mark" aria-hidden="true">PQ</span>
          <div>
            <strong>PANIQUILL</strong>
            <small>THERAPIST PORTAL</small>
          </div>
        </div>

        <div className="gate-copy">
          <span className="gate-eyebrow">CLINICIAN WORKSPACE</span>
          <h1>Care for your clients, <em>calmly.</em></h1>
          <p>
            View today&apos;s bookings, join Google Meet sessions in one click, set your weekly IST hours, and track monthly payouts.
          </p>
          <div className="gate-highlights">
            <div className="hl-card">
              <b>Real-time bookings</b>
              <span>Auto-synced with Google Calendar &amp; Meet links</span>
            </div>
            <div className="hl-card">
              <b>Client privacy first</b>
              <span>Journals, mood &amp; AI chats stay private to the client</span>
            </div>
          </div>
        </div>

        <p className="gate-foot">Protected clinician workspace · Session audit &amp; encrypted credentials</p>
      </section>

      <section className="gate-form">
        <div className="form-inner">
          <span className="form-eyebrow">THERAPIST SIGN IN</span>
          <h2>Welcome back</h2>
          <p className="form-sub">Enter your Paniquill clinician email and password to open your schedule.</p>

          {error && <div className="alert-err" role="alert">{error}</div>}

          <form onSubmit={handleSubmit} className="stack">
            <label className="field">
              <span>Email address</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="therapist@paniquill.com"
                autoComplete="email"
              />
            </label>

            <label className="field">
              <span>Password</span>
              <PasswordInput
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                autoComplete="current-password"
              />
            </label>

            <button type="submit" className="btn btn--block" disabled={loading} style={{ marginTop: 8 }}>
              {loading ? 'Signing in…' : 'Sign in to workspace →'}
            </button>
          </form>

          <div className="form-links">
            <a href="https://www.paniquill.com" className="muted-link">
              ← Return to Paniquill Store &amp; Website
            </a>
          </div>
        </div>
      </section>

      <style jsx>{`
        .gate {
          min-height: 100vh;
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
          font-family: var(--font-body);
        }
        .gate-art {
          background: var(--plum);
          color: var(--plum-text);
          padding: 44px clamp(28px, 5vw, 64px);
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 32px;
        }
        .gate-brand { display: flex; align-items: center; gap: 12px; }
        .gate-mark {
          width: 38px; height: 38px; border-radius: 11px;
          background: var(--apricot); color: var(--plum);
          display: inline-flex; align-items: center; justify-content: center;
          font-family: var(--font-head); font-weight: 700; font-size: 1.05rem;
        }
        .gate-brand strong { display: block; font-family: var(--font-head); font-size: 1.3rem; letter-spacing: 0.14em; color: var(--ivory); line-height: 1.1; }
        .gate-brand small { display: block; color: var(--apricot); font-size: 0.66rem; font-weight: 600; letter-spacing: 0.18em; margin-top: 2px; }

        .gate-copy { max-width: 460px; }
        .gate-eyebrow { display: inline-block; font-size: 0.7rem; font-weight: 600; letter-spacing: 0.16em; color: var(--apricot); margin-bottom: 14px; }
        .gate-copy h1 { font-family: var(--font-head); font-size: clamp(2.3rem, 3.8vw, 3.2rem); font-weight: 500; color: var(--ivory); line-height: 1.08; margin: 0 0 16px; }
        .gate-copy h1 em { color: var(--apricot); font-style: italic; }
        .gate-copy p { font-size: 0.96rem; line-height: 1.6; color: rgba(233, 224, 236, 0.84); margin: 0 0 28px; }

        .gate-highlights { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
        .hl-card {
          background: var(--plum-soft); border: 1px solid rgba(255,255,255,0.08);
          border-radius: 16px; padding: 14px 16px; display: flex; flex-direction: column; gap: 4px;
        }
        .hl-card b { font-size: 0.86rem; color: var(--ivory); }
        .hl-card span { font-size: 0.76rem; color: rgba(233, 224, 236, 0.78); line-height: 1.4; }
        .gate-foot { font-size: 0.76rem; color: rgba(233, 224, 236, 0.56); margin: 0; }

        .gate-form {
          background: var(--ivory);
          display: grid;
          place-items: center;
          padding: 40px clamp(24px, 5vw, 64px);
        }
        .form-inner { width: 100%; max-width: 400px; }
        .form-eyebrow { display: inline-block; font-size: 0.7rem; font-weight: 600; letter-spacing: 0.15em; color: var(--terracotta); margin-bottom: 8px; }
        .form-inner h2 { font-family: var(--font-head); font-size: 2.2rem; font-weight: 500; color: var(--ink); margin: 0 0 8px; }
        .form-sub { font-size: 0.88rem; color: var(--muted); margin: 0 0 24px; }
        .alert-err {
          background: #fef2f2; border: 1px solid #fecaca; border-left: 4px solid var(--danger);
          color: var(--danger); padding: 12px 14px; border-radius: 12px; font-size: 0.84rem; margin-bottom: 18px;
        }
        .form-links { margin-top: 22px; text-align: center; }
        .muted-link { font-size: 0.82rem; color: var(--muted); }
        .muted-link:hover { color: var(--ink); text-decoration: underline !important; }

        @media (max-width: 900px) {
          .gate { grid-template-columns: 1fr; }
          .gate-art { padding: 28px 24px; }
          .gate-highlights { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  );
}
