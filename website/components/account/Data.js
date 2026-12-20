'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Icon from '@/components/shared/Icon';
import { useAuth } from '@/components/shared/Providers';
import { call } from '@/lib/api';
import { AccHead } from './AccountShell';

export default function Data() {
  const { user, setUser } = useAuth();
  const router = useRouter();
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [pdfBusy, setPdfBusy] = useState(false);

  // 2-step OTP account deletion state
  const [delStep, setDelStep] = useState('idle'); // 'idle' | 'sending' | 'otp' | 'confirming'
  const [otp, setOtp] = useState('');
  const [otpInfo, setOtpInfo] = useState('');
  const [err, setErr] = useState('');

  const memory = user.prefs?.memory || [];
  const forget = async (i) => {
    const d = await call('/auth/me', { method: 'PATCH', body: { prefs: { memory: memory.filter((_, k) => k !== i) } } });
    setUser(d.user);
  };

  const downloadJson = async () => {
    const d = await call('/hub/export');
    const url = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `paniquill_data_${month}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadPdf = async () => {
    setPdfBusy(true);
    try {
      const res = await fetch(`/api/account/export?format=pdf&month=${encodeURIComponent(month)}`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Could not generate PDF report.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `paniquill_wellness_report_${month}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setErr(e.message || 'Export failed.');
    } finally {
      setPdfBusy(false);
    }
  };

  const requestDeleteOtp = async () => {
    setErr('');
    setDelStep('sending');
    try {
      const res = await call('/account/delete/request-otp', { method: 'POST' });
      setOtpInfo(res.message || 'A 6-digit verification code has been sent to your email.');
      setDelStep('otp');
    } catch (e) {
      setErr(e.message || 'Could not send OTP.');
      setDelStep('idle');
    }
  };

  const confirmDelete = async () => {
    setErr('');
    setDelStep('confirming');
    try {
      await call('/account/delete/confirm', { method: 'POST', body: { otp: otp.trim() } });
      setUser(null);
      router.push('/');
    } catch (e) {
      setErr(e.message || 'Invalid OTP code.');
      setDelStep('otp');
    }
  };

  return (
    <div className="stack gap-24">
      <AccHead title="My" it="data." />
      <div className="data-band">
        <span className="icon-circle" style={{ background: 'transparent', border: '1px solid rgba(255,255,255,.3)', color: 'var(--ivory)', width: 48, height: 48 }}>
          <Icon name="shield" />
        </span>
        <p>Your journal, moods and chats are private. Staff can only see counts and plan status, never what you write.</p>
      </div>

      <div className="grid g3">
        <div className="card stack gap-12" style={{ padding: 24 }}>
          <span className="icon-circle"><Icon name="sparkle" /></span>
          <h2 className="h4 serif-h">Companion memory</h2>
          <p className="small soft">See what the companion remembers about you, and delete anything.</p>
          <a href="#memory" className="btn btn-secondary" style={{ alignSelf: 'flex-start' }}>View and delete</a>
        </div>

        <div className="card stack gap-12" style={{ padding: 24 }}>
          <span className="icon-circle"><Icon name="book" /></span>
          <h2 className="h4 serif-h">Export my report</h2>
          <p className="small soft">Download your monthly improvement PDF report or full encrypted JSON archive.</p>
          <input
            type="month"
            aria-label="Report month"
            className="input"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            style={{ padding: '8px 12px' }}
          />
          <div className="wrap-row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-primary btn-sm" disabled={pdfBusy} onClick={downloadPdf}>
              {pdfBusy ? 'Building PDF…' : 'Monthly PDF'}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={downloadJson}>
              JSON Archive
            </button>
          </div>
        </div>

        <div className="tile bg-rose stack gap-12" style={{ padding: 24 }}>
          <span className="icon-circle" style={{ background: 'var(--paper)' }}><Icon name="lock" /></span>
          <h2 className="h4 serif-h">Delete my account</h2>
          <p className="small">Permanently wipes your personal data with 6-digit email OTP verification.</p>
          {delStep === 'idle' || delStep === 'sending' ? (
            <button
              type="button"
              className="btn btn-danger"
              style={{ alignSelf: 'flex-start' }}
              disabled={delStep === 'sending'}
              onClick={requestDeleteOtp}
            >
              {delStep === 'sending' ? 'Sending OTP…' : 'Delete account'}
            </button>
          ) : (
            <div className="stack gap-8">
              {otpInfo && <p className="small soft">{otpInfo}</p>}
              <label htmlFor="dc-otp" className="small">Enter 6-digit email OTP</label>
              <input
                id="dc-otp"
                className="input"
                inputMode="numeric"
                maxLength={6}
                placeholder="6-digit OTP"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              <div className="wrap-row" style={{ gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  disabled={otp.length !== 6 || delStep === 'confirming'}
                  onClick={confirmDelete}
                >
                  {delStep === 'confirming' ? 'Wiping data…' : 'Confirm delete'}
                </button>
                <button type="button" className="link small" onClick={() => { setDelStep('idle'); setOtp(''); setErr(''); }}>
                  Cancel
                </button>
              </div>
            </div>
          )}
          {err && <p className="err">{err}</p>}
        </div>
      </div>

      <div id="memory" className="card stack gap-4" style={{ padding: 28 }}>
        <h2 className="h3" style={{ marginBottom: 8 }}>What the companion remembers</h2>
        {memory.length ? (
          memory.map((m, i) => (
            <div key={i} className="row between mem-row">
              <span className="small">{m}</span>
              <button className="link small" style={{ color: 'var(--terracotta)' }} onClick={() => forget(i)}>Delete</button>
            </div>
          ))
        ) : (
          <p className="small soft mem-row">Nothing yet. When the companion learns something you choose to share, it will show here.</p>
        )}
      </div>
    </div>
  );
}
