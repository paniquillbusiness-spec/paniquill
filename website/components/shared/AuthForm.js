'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Icon from './Icon';
import { useAuth } from './Providers';
import { call } from '@/lib/api';

const ADMIN_ROLES = ['owner', 'admin', 'writer'];
const ADMIN = (process.env.NEXT_PUBLIC_ADMIN_URL || 'https://admin.paniquill.com').replace(/\/$/, '');
const THERAPIST = (process.env.NEXT_PUBLIC_THERAPIST_URL || 'https://therapist.paniquill.com').replace(/\/$/, '');
// Team members manage things in their respective portals. Members go to their Journal Hub.
const safeNextPath = (next) => (next && next.startsWith('/') && !next.startsWith('//') ? next : '/hub');
const home = (u, next) => {
  const role = String(u?.role || '').toLowerCase();
  if (role === 'therapist') return `${THERAPIST}/login`;
  if (ADMIN_ROLES.includes(role)) return `${ADMIN}/login`;
  return safeNextPath(next);
};

const GOOGLE_ERRORS = {
  google_not_configured: 'Google sign-in is temporarily unavailable. Please sign in with email and password.',
  google_cancelled: 'Google sign-in was cancelled. You can try again anytime.',
  google_failed: 'Could not complete Google sign-in. Please try again.',
};

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

function GoogleButton({ next, label = 'Continue with Google' }) {
  const redirect = safeNextPath(next);
  return (
    <>
      <a href={`/api/auth/google?redirect=${encodeURIComponent(redirect)}`} className="btn btn-google btn-block">
        <GoogleIcon />
        <span>{label}</span>
      </a>
      <div className="auth-or" role="separator"><span>or</span></div>
    </>
  );
}

// Input with a leading icon and an optional Show toggle for passwords.
function IconInput({ id, label, icon, type = 'text', hint, ...rest }) {
  const [show, setShow] = useState(false);
  const pw = type === 'password';
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="icon-input"><Icon name={icon} size={18} /><input id={id} type={pw && show ? 'text' : type} {...rest} />{pw && <button type="button" onClick={() => setShow(!show)} aria-pressed={show}>{show ? 'Hide' : 'Show'}</button>}</div>
      {hint && <span className="small muted">{hint}</span>}
    </div>
  );
}

export function LoginForm() {
  const [f, setF] = useState({ email: '', password: '', remember: true });
  const [st, setSt] = useState({ busy: false, error: '' });
  const [consentOk, setConsentOk] = useState(false);
  const { user, setUser, refreshUser } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get('next') || params.get('redirect');
  const oauthError = params.get('error');
  const googleAuth = params.get('googleAuth');
  const googleConsent = params.get('googleConsent');
  const consentEmail = params.get('email') || '';

  useEffect(() => {
    if (!user || googleConsent || oauthError || googleAuth === '1') return;
    const to = home(user, next);
    if (to.startsWith('http')) window.location.href = to;
    else router.replace(to);
  }, [user, googleConsent, oauthError, googleAuth, next, router]);

  useEffect(() => {
    if (oauthError && GOOGLE_ERRORS[oauthError]) {
      setSt({ busy: false, error: GOOGLE_ERRORS[oauthError] });
    }
  }, [oauthError]);

  useEffect(() => {
    if (googleAuth !== '1') return;
    let live = true;
    (async () => {
      const hash = typeof window !== 'undefined' ? window.location.hash : '';
      const m = hash.match(/token=([^&]+)/);
      const token = m ? decodeURIComponent(m[1]) : '';
      if (token && typeof window !== 'undefined') {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        try {
          const r = await fetch('/api/auth/google/exchange', {
            method: 'POST',
            credentials: 'include',
            headers: { Authorization: `Bearer ${token}` },
          });
          if (r.ok) {
            const d = await r.json();
            if (live && d.user) setUser(d.user);
          }
        } catch { }
      } else {
        await refreshUser();
      }
      if (!live) return;
      router.replace(safeNextPath(next));
      router.refresh();
    })();
    return () => { live = false; };
  }, [googleAuth, next, refreshUser, router, setUser]);

  const finishConsent = async (e) => {
    e.preventDefault();
    if (!consentOk || !googleConsent) return;
    setSt({ busy: true, error: '' });
    try {
      const d = await call('/auth/google/complete-consent', {
        method: 'POST',
        body: { pendingToken: googleConsent, isAdultConfirmed: true, termsAccepted: true },
      });
      setUser(d.user);
      const to = home(d.user, next);
      if (to.startsWith('http')) window.location.href = to;
      else { router.replace(to); router.refresh(); }
    } catch (err) {
      setSt({ busy: false, error: err.message });
    }
  };

  if (googleConsent) {
    return (
      <form onSubmit={finishConsent} className="auth-card">
        <h1 className="h1">Almost <em className="it">there.</em></h1>
        <p className="soft">Completing Google sign-up for <b>{consentEmail || 'your account'}</b>.</p>
        <label className="check small">
          <input type="checkbox" required checked={consentOk} onChange={(e) => setConsentOk(e.target.checked)} />
          <span>I am 18 or older and agree to the <Link href="/terms" className="link">Terms</Link> and <Link href="/privacy" className="link">Privacy Policy</Link>.</span>
        </label>
        {st.error && <p className="err" role="alert">{st.error}</p>}
        <button className="btn btn-primary btn-block" disabled={st.busy || !consentOk}>
          {st.busy ? 'Creating your space…' : 'Continue to Paniquill'}
          <Icon name="arrow" />
        </button>
        <Link href="/login" className="link small" style={{ alignSelf: 'center' }}>Cancel</Link>
      </form>
    );
  }

  const go = async (e) => {
    e.preventDefault(); setSt({ busy: true, error: '' });
    try { const d = await call('/auth/login', { method: 'POST', body: f }); setUser(d.user); const to = home(d.user, next); if (to.startsWith('http')) window.location.href = to; else { router.push(to); router.refresh(); } }
    catch (err) { setSt({ busy: false, error: err.message }); }
  };
  return (
    <form onSubmit={go} className="auth-card">
      <h1 className="h1">Log <em className="it">in.</em></h1>
      <p className="soft">Good to see you again.</p>
      <GoogleButton next={next} />
      <IconInput id="le" label="Email address" icon="mail" type="email" required autoComplete="email" placeholder="you@example.com" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
      <IconInput id="lp" label="Password" icon="lock" type="password" required autoComplete="current-password" placeholder="Your password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
      <div className="row between small"><label className="check"><input type="checkbox" checked={f.remember} onChange={(e) => setF({ ...f, remember: e.target.checked })} /> Keep me logged in</label><Link href="/forgot" className="link">Forgot password?</Link></div>
      {st.error && <p className="err" role="alert">{st.error}</p>}
      <button className="btn btn-primary btn-block" disabled={st.busy}>{st.busy ? 'Logging in…' : 'Log in'}<Icon name="arrow" /></button>
      <p className="small soft center">New to Paniquill? <Link href={next ? `/signup?next=${encodeURIComponent(next)}` : '/signup'} className="link">Create an account</Link></p>
    </form>
  );
}

export function SignupForm() {
  const [f, setF] = useState({ name: '', email: '', password: '', ok: false, prompts: true });
  const [st, setSt] = useState({ busy: false, error: '' });
  const { user, setUser } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get('next') || params.get('redirect');
  useEffect(() => { if (user) router.replace(safeNextPath(next)); }, [user, next, router]);
  const go = async (e) => {
    e.preventDefault(); setSt({ busy: true, error: '' });
    try {
      const d = await call('/auth/signup', {
        method: 'POST',
        body: {
          name: f.name,
          email: f.email,
          password: f.password,
          prompts: f.prompts,
          isAdultConfirmed: Boolean(f.ok),
          termsAccepted: Boolean(f.ok),
        },
      });
      setUser(d.user);
      router.push(safeNextPath(next));
      router.refresh();
    }
    catch (err) { setSt({ busy: false, error: err.message }); }
  };
  return (
    <form onSubmit={go} className="auth-card">
      <h1 className="h1">Create your <em className="it">account.</em></h1>
      <p className="soft">Start with a free week of every Hub tool.</p>
      <GoogleButton next={next || '/hub'} label="Sign up with Google" />
      <IconInput id="sn" label="Full name" icon="user" required autoComplete="name" placeholder="Your name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <IconInput id="se" label="Email address" icon="mail" type="email" required autoComplete="email" placeholder="you@example.com" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
      <IconInput id="sp" label="Password" icon="lock" type="password" minLength={8} required autoComplete="new-password" placeholder="At least 8 characters" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
      <label className="check small"><input type="checkbox" required checked={f.ok} onChange={(e) => setF({ ...f, ok: e.target.checked })} /> <span>I am 18 or older and agree to the <Link href="/terms" className="link">Terms</Link> and <Link href="/privacy" className="link">Privacy Policy</Link></span></label>
      <label className="check small"><input type="checkbox" checked={f.prompts} onChange={(e) => setF({ ...f, prompts: e.target.checked })} /> Send me one gentle prompt now and then.</label>
      {st.error && <p className="err" role="alert">{st.error}</p>}
      <button className="btn btn-primary btn-block" disabled={st.busy}>{st.busy ? 'Creating your space…' : 'Create account'}<Icon name="arrow" /></button>
      <p className="small soft center">Already have an account? <Link href="/login" className="link">Log in</Link></p>
    </form>
  );
}

export function ForgotForm() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const go = async (e) => { e.preventDefault(); await call('/auth/forgot', { method: 'POST', body: { email } }).catch(() => { }); setDone(true); };
  return (
    <form onSubmit={go} className="auth-card card-solo">
      <img src="/img/cozy/illoPlantClay.png" alt="" width="90" height="90" style={{ alignSelf: 'center' }} />
      <h1 className="h2 center">Forgot your password?</h1>
      {done ? <p className="note" style={{ background: 'var(--sage)' }}>If an account exists for {email}, a reset link is on its way. It works for one hour.</p> : <>
        <p className="soft center">It happens. Enter your email and we will send you a gentle link to reset it.</p>
        <IconInput id="fe2" label="Email address" icon="mail" type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn btn-primary btn-block">Send reset link<Icon name="arrow" /></button></>}
      <Link href="/login" className="link small" style={{ alignSelf: 'center' }}>Back to log in <Icon name="arrow" size={16} /></Link>
    </form>
  );
}

export function ResetForm() {
  const token = useSearchParams().get('token');
  const [password, setPassword] = useState('');
  const [st, setSt] = useState({ busy: false, error: '' });
  const { setUser } = useAuth();
  const router = useRouter();
  const go = async (e) => {
    e.preventDefault(); setSt({ busy: true, error: '' });
    try {
      const d = await call('/auth/reset', { method: 'POST', body: { token, password } });
      if (d.user) {
        setUser(d.user);
        const to = home(d.user);
        if (to.startsWith('http')) window.location.href = to;
        else router.push(to);
      } else {
        router.push('/login');
      }
    }
    catch (err) { setSt({ busy: false, error: err.message }); }
  };
  return (
    <form onSubmit={go} className="auth-card card-solo">
      <img src="/img/cozy/illoPlantClay.png" alt="" width="90" height="90" style={{ alignSelf: 'center' }} />
      <h1 className="h2 center">Choose a new password.</h1>
      <IconInput id="rp" label="New password" icon="lock" type="password" minLength={8} required autoComplete="new-password" placeholder="At least 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} />
      {st.error && <p className="err" role="alert">{st.error}</p>}
      <button className="btn btn-primary btn-block" disabled={st.busy || !token}>Save and log in<Icon name="arrow" /></button>
    </form>
  );
}
