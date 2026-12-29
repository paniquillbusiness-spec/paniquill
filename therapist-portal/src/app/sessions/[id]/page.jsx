'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTherapistAuth } from '../../../lib/auth';
import { parseApiError } from '../../../lib/apiError';

function formatCountdown(ms) {
  if (ms <= 0) return '00:00';
  const totalSec = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export default function TherapistVideoConsolePage() {
  const { id } = useParams();
  const router = useRouter();
  const { token } = useTherapistAuth();

  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [iframeKey, setIframeKey] = useState(0);
  const [nowMs, setNowMs] = useState(Date.now());
  const [toast, setToast] = useState('');
  const [endedView, setEndedView] = useState(false);

  // Side-by-side Private Clinical Notes drawer
  const [notesOpen, setNotesOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteSavedMsg, setNoteSavedMsg] = useState('');

  // Session Extension popover
  const [extOpen, setExtOpen] = useState(false);
  const [extMins, setExtMins] = useState(15);
  const [extRupees, setExtRupees] = useState('');
  const [extBusy, setExtBusy] = useState(false);
  const [pendingExt, setPendingExt] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Waiting room admission state
  const [admitted, setAdmitted] = useState(false);
  const [admitting, setAdmitting] = useState(false);
  const [clientWaiting, setClientWaiting] = useState(null);

  // Complete session
  const [completing, setCompleting] = useState(false);
  const warned5Ref = useRef(false);
  const warned1Ref = useRef(false);
  const warned0Ref = useRef(false);

  const playSoftChime = useCallback((freq = 660) => {
    try {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return;
      const ctx = new AC();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.6);
    } catch { /* audio context blocked before user gesture */ }
  }, []);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4500);
  }, []);

  const loadRoom = useCallback(async (isRejoin = false) => {
    if (!id || !token) return;
    if (!isRejoin) setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/therapist/bookings/${id}/join`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Could not open session room'));
      const data = await res.json();
      setSession(data);
      setPendingExt(data.pendingExtension || null);
      setAdmitted(Boolean(data.admitted));
      setClientWaiting(data.clientWaiting || null);
      setEndedView(false);
      setIframeKey((k) => k + 1);
      // Pre-fill pro-rata extension fee for +15 min
      const baseMins = Math.max(15, data.sessionMinutes || 50);
      const baseRupees = (data.feePaise || 0) / 100;
      setExtRupees(String(Math.max(10, Math.round((baseRupees / baseMins) * 15))));
      if (isRejoin) showToast('Reconnected as Host.');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id, token, showToast]);

  useEffect(() => {
    if (token) loadRoom(false);
  }, [token, loadRoom]);

  // 1-second live timer
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Poll live status every 5s while waiting to admit client, or every 10s after admission
  useEffect(() => {
    if (!session || !token || endedView) return;
    const poll = setInterval(async () => {
      try {
        const res = await fetch(`/api/bookings/${id}/live-status`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const st = await res.json();
        if (st.endsAt && st.endsAt !== session.endsAt) {
          setSession((prev) => (prev ? { ...prev, endsAt: st.endsAt, status: st.status } : prev));
          warned5Ref.current = false;
          warned1Ref.current = false;
          warned0Ref.current = false;
          showToast('Customer paid — session time extended!');
        }
        setPendingExt(st.pendingExtension || null);
        setAdmitted(Boolean(st.admitted));
        setClientWaiting(st.clientWaiting || null);
      } catch { /* ignore */ }
    }, admitted ? 10000 : 5000);
    return () => clearInterval(poll);
  }, [id, token, session, endedView, admitted, showToast]);

  // Listen for Daily Prebuilt leave event
  useEffect(() => {
    const onMsg = (ev) => {
      if (!ev?.data || typeof ev.data !== 'object') return;
      if (ev.data.action === 'left-meeting' || ev.data.action === 'meeting-ended') {
        setEndedView(true);
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const endsMs = session?.endsAt ? new Date(session.endsAt).getTime() : 0;
  const rawRemainingMs = endsMs ? endsMs - nowMs : 0;
  const remainingMs = Math.max(0, rawRemainingMs);
  const overtimeMs = endsMs && rawRemainingMs < 0 ? Math.abs(rawRemainingMs) : 0;
  useEffect(() => {
    if (!session || endedView || !endsMs) return;
    if (remainingMs > 60_000 && remainingMs <= 5 * 60_000 && !warned5Ref.current) {
      warned5Ref.current = true;
      playSoftChime(587);
      showToast('5 minutes remaining — wrap up or use "+ Extend" to continue.');
    } else if (remainingMs > 0 && remainingMs <= 60_000 && !warned1Ref.current) {
      warned1Ref.current = true;
      playSoftChime(698);
      showToast('1 minute remaining — the call will stay open until you end it.');
    } else if (rawRemainingMs <= 0 && !warned0Ref.current) {
      warned0Ref.current = true;
      playSoftChime(784);
      showToast('Scheduled time reached — call remains open. Click "+ Extend" or "End & Complete".');
    }
  }, [session, endedView, endsMs, remainingMs, rawRemainingMs, playSoftChime, showToast]);

  function selectExtPreset(mins) {
    setExtMins(mins);
    if (session) {
      const baseMins = Math.max(15, session.sessionMinutes || 50);
      const baseRupees = (session.feePaise || 0) / 100;
      setExtRupees(String(Math.max(10, Math.round((baseRupees / baseMins) * mins))));
    }
  }

  async function handleSendExtension(e) {
    e.preventDefault();
    setExtBusy(true);
    try {
      const amountPaise = Math.max(100, Math.round((parseFloat(extRupees) || 10) * 100));
      const res = await fetch(`/api/bookings/${id}/extend/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ extraMinutes: Number(extMins), amountPaise }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Could not send extension link'));
      const data = await res.json();
      setPendingExt(data.extension);
      showToast(`Extension link (+${extMins} min) sent to client & shown in their call bar.`);
    } catch (err) {
      showToast(err.message);
    } finally {
      setExtBusy(false);
    }
  }

  function handleCopyPayLink() {
    if (!pendingExt?.payUrl) return;
    navigator.clipboard?.writeText(pendingExt.payUrl).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  }

  async function handleSaveNote(e) {
    e.preventDefault();
    if (!noteText.trim() || !session?.clientId) return;
    setNoteSaving(true);
    setNoteSavedMsg('');
    try {
      const res = await fetch(`/api/therapist/clients/${session.clientId}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          bookingId: id,
          summary: noteText.trim(),
          privateNotes: noteText.trim(),
        }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to save clinical note'));
      setNoteText('');
      setNoteSavedMsg('Saved encrypted note ✓');
      setTimeout(() => setNoteSavedMsg(''), 3000);
    } catch (err) {
      setNoteSavedMsg(err.message);
    } finally {
      setNoteSaving(false);
    }
  }

  async function handleAdmitClient() {
    setAdmitting(true);
    try {
      const res = await fetch(`/api/bookings/${id}/admit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Could not admit client'));
      setAdmitted(true);
      setClientWaiting(null);
      showToast('Client admitted — they will enter the video room automatically.');
    } catch (err) {
      showToast(err.message);
    } finally {
      setAdmitting(false);
    }
  }

  async function handleEndAndComplete() {
    setCompleting(true);
    try {
      const res = await fetch(`/api/therapist/bookings/${id}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ customerNoShow: false }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Could not complete session'));
      router.push('/sessions');
    } catch (err) {
      showToast(err.message);
      setCompleting(false);
    }
  }

  const timerTone = remainingMs <= 60_000 ? 'urgent' : remainingMs <= 5 * 60_000 ? 'warn' : 'normal';

  return (
    <div className="tp-room">
      <header className="tp-topbar">
        <div className="tp-left">
          <Link href="/sessions" className="tp-btn tp-btn--ghost">← Sessions</Link>
          {session && (
            <div className="tp-meta">
              <strong className="tp-client">{session.clientName}</strong>
              <span className="tp-code">{session.sessionCode}</span>
              <span className="tp-host">HOST</span>
            </div>
          )}
        </div>

        <div className="tp-right">
          {session && !endedView && (
            <div className={`tp-timer tp-timer--${timerTone}`} title="Call stays open until you click End & Complete">
              <span className="tp-dot" />
              <span>{overtimeMs > 0 ? `+${formatCountdown(overtimeMs)} over` : `${formatCountdown(remainingMs)} left`}</span>
            </div>
          )}

          {session && !endedView && (
            <>
              {admitted ? (
                <span className="tp-admitted">✓ Client Admitted</span>
              ) : (
                <button
                  type="button"
                  className={`tp-btn ${clientWaiting ? 'tp-btn--admit-pulse' : 'tp-btn--gold'}`}
                  disabled={admitting}
                  onClick={handleAdmitClient}
                >
                  {admitting ? 'Admitting…' : clientWaiting ? '● Client Waiting — Admit' : 'Admit Client'}
                </button>
              )}

              <div style={{ position: 'relative' }}>
                <button type="button" className="tp-btn tp-btn--gold" onClick={() => setExtOpen((v) => !v)}>
                  + Extend
                </button>
                {extOpen && (
                  <div className="tp-popover">
                    <div className="tp-pop-head">
                      <strong>Extend Live Session</strong>
                      <button type="button" className="tp-x" onClick={() => setExtOpen(false)}>×</button>
                    </div>
                    <p className="tp-pop-sub">Client sees a live Pay button in their call bar and receives the link by email.</p>
                    <form onSubmit={handleSendExtension} className="tp-pop-form">
                      <div className="tp-presets">
                        {[15, 30, 45].map((m) => (
                          <button
                            key={m}
                            type="button"
                            className={`tp-chip ${extMins === m ? 'active' : ''}`}
                            onClick={() => selectExtPreset(m)}
                          >
                            +{m}m
                          </button>
                        ))}
                      </div>
                      <div className="tp-pop-grid">
                        <label>
                          <span>Minutes</span>
                          <input type="number" min={5} max={120} value={extMins} onChange={(e) => setExtMins(e.target.value)} required />
                        </label>
                        <label>
                          <span>Fee (₹)</span>
                          <input type="number" min={1} value={extRupees} onChange={(e) => setExtRupees(e.target.value)} required />
                        </label>
                      </div>
                      <button type="submit" className="tp-btn tp-btn--gold" style={{ width: '100%' }} disabled={extBusy}>
                        {extBusy ? 'Sending…' : `Send +${extMins}m Extension Link`}
                      </button>
                    </form>
                    {pendingExt?.payUrl && (
                      <div className="tp-pending-box">
                        <small>Active offer: +{pendingExt.extraMinutes}m (₹{(pendingExt.amountPaise / 100).toLocaleString('en-IN')})</small>
                        <button type="button" className="tp-btn tp-btn--ghost" style={{ width: '100%', height: 32 }} onClick={handleCopyPayLink}>
                          {copiedLink ? 'Copied Pay Link ✓' : 'Copy Payment Link for Chat'}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                className={`tp-btn ${notesOpen ? 'tp-btn--active' : 'tp-btn--ghost'}`}
                onClick={() => setNotesOpen((v) => !v)}
              >
                Notes
              </button>

              <button type="button" className="tp-btn tp-btn--ghost" onClick={() => loadRoom(true)}>
                Reconnect
              </button>

              <button type="button" className="tp-btn tp-btn--end" disabled={completing} onClick={handleEndAndComplete}>
                {completing ? 'Completing…' : 'End & Complete'}
              </button>
            </>
          )}
        </div>
      </header>

      {toast && <div className="tp-toast" role="status">{toast}</div>}

      <div className="tp-body">
        <main className="tp-stage">
          {loading ? (
            <div className="tp-card">
              <span className="tp-spin" />
              <h2>Starting your clinician video room…</h2>
              <p>Minting signed Host credentials with waiting-room controls.</p>
            </div>
          ) : error ? (
            <div className="tp-card">
              <h2>Could not open session</h2>
              <p>{error}</p>
              <div className="tp-actions">
                <button type="button" className="tp-btn tp-btn--gold" onClick={() => loadRoom(false)}>Retry</button>
                <Link href="/sessions" className="tp-btn tp-btn--ghost">Back to Sessions</Link>
              </div>
            </div>
          ) : endedView ? (
            <div className="tp-card">
              <span className="tp-eyebrow">CALL DISCONNECTED / ENDED</span>
              <h2>Session with {session?.clientName}</h2>
              <p>If you disconnected by mistake, rejoin immediately. Otherwise, mark the session completed to finalize duration &amp; payout.</p>
              <div className="tp-actions">
                <button type="button" className="tp-btn tp-btn--gold" onClick={() => loadRoom(true)}>Rejoin as Host</button>
                <button type="button" className="tp-btn tp-btn--end" disabled={completing} onClick={handleEndAndComplete}>
                  {completing ? 'Saving…' : 'Mark Completed & Exit'}
                </button>
                <Link href="/sessions" className="tp-btn tp-btn--ghost">Return to Sessions</Link>
              </div>
            </div>
          ) : session?.provider === 'external' ? (
            <div className="tp-card">
              <span className="tp-eyebrow">EXTERNAL VIDEO LINK</span>
              <h2>Session with {session.clientName}</h2>
              <p>This session uses your external meeting link. Keep this console open for the live timer, notes, and extension controls.</p>
              <div className="tp-actions">
                <a href={session.joinUrl} target="_blank" rel="noopener noreferrer" className="tp-btn tp-btn--gold">Open Video Room ↗</a>
                <button type="button" className="tp-btn tp-btn--end" disabled={completing} onClick={handleEndAndComplete}>End &amp; Complete</button>
              </div>
            </div>
          ) : (
            <iframe
              key={iframeKey}
              src={session?.joinUrl}
              title={`Session with ${session?.clientName || 'Client'}`}
              allow="camera; microphone; fullscreen; display-capture; autoplay; clipboard-write"
              className="tp-iframe"
            />
          )}
        </main>

        {notesOpen && (
          <aside className="tp-notes">
            <div className="tp-notes-head">
              <div>
                <strong>Private Clinical Notes</strong>
                <small>AES-256 encrypted · Never visible to client</small>
              </div>
              <button type="button" className="tp-x" onClick={() => setNotesOpen(false)}>×</button>
            </div>
            <form onSubmit={handleSaveNote} className="tp-notes-form">
              <textarea
                rows={12}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Jot key themes, interventions, and follow-up goals during the session…"
              />
              {noteSavedMsg && <p className="tp-note-msg">{noteSavedMsg}</p>}
              <button type="submit" className="tp-btn tp-btn--gold" style={{ width: '100%' }} disabled={noteSaving || !noteText.trim()}>
                {noteSaving ? 'Encrypting & Saving…' : 'Save Clinical Note'}
              </button>
            </form>
            <div className="tp-crisis">
              <strong>Crisis Helpline (India 24×7)</strong>
              <span>Tele-MANAS: 14416 / 1800-891-4416</span>
            </div>
          </aside>
        )}
      </div>

      <style jsx>{`
        .tp-room {
          height: 100dvh;
          width: 100vw;
          display: flex;
          flex-direction: column;
          background: #17111e;
          color: #f8f5f0;
          overflow: hidden;
          font-family: system-ui, -apple-system, sans-serif;
        }
        .tp-topbar {
          height: 60px;
          flex-shrink: 0;
          padding: 0 18px;
          background: #22182c;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }
        .tp-left, .tp-right, .tp-meta { display: flex; align-items: center; gap: 10px; min-width: 0; }
        .tp-client { font-size: 0.92rem; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .tp-code { font-family: monospace; font-size: 0.74rem; background: rgba(255, 255, 255, 0.08); color: #f2ce9e; padding: 3px 8px; border-radius: 6px; }
        .tp-host { font-size: 0.68rem; font-weight: 700; letter-spacing: 0.08em; background: rgba(242, 206, 158, 0.16); color: #f2ce9e; padding: 3px 8px; border-radius: 999px; }
        .tp-timer {
          display: inline-flex; align-items: center; gap: 7px; padding: 6px 12px; border-radius: 999px;
          font-size: 0.84rem; font-weight: 700; font-variant-numeric: tabular-nums;
          background: rgba(255, 255, 255, 0.09); color: #f8f5f0;
        }
        .tp-timer--warn { background: #fef3c7; color: #92400e; }
        .tp-timer--urgent { background: #fee2e2; color: #b91c1c; }
        .tp-dot { width: 7px; height: 7px; border-radius: 50%; background: currentColor; }
        .tp-btn {
          height: 36px; padding: 0 14px; border-radius: 999px; border: 0; font-size: 0.82rem; font-weight: 600;
          cursor: pointer; display: inline-flex; align-items: center; justify-content: center; text-decoration: none; white-space: nowrap;
        }
        .tp-btn--ghost { background: rgba(255, 255, 255, 0.08); color: #f8f5f0; border: 1px solid rgba(255, 255, 255, 0.14); }
        .tp-btn--ghost:hover { background: rgba(255, 255, 255, 0.15); }
        .tp-btn--active { background: #f8f5f0; color: #1b1322; }
        .tp-btn--gold { background: #f2ce9e; color: #1b1322; }
        .tp-btn--gold:hover:not(:disabled) { opacity: 0.92; }
        .tp-btn--admit-pulse { background: #10b981; color: #ffffff; box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.28); }
        .tp-btn--admit-pulse:hover:not(:disabled) { background: #059669; }
        .tp-admitted { font-size: 0.76rem; font-weight: 700; color: #a7f3d0; background: rgba(16, 185, 129, 0.16); padding: 6px 12px; border-radius: 999px; white-space: nowrap; }
        .tp-btn--end { background: #b91c1c; color: #fff; }
        .tp-btn--end:hover:not(:disabled) { background: #991b1b; }
        .tp-btn:disabled { opacity: 0.6; cursor: not-allowed; }
        .tp-popover {
          position: absolute; top: 44px; right: 0; width: 300px; z-index: 50;
          background: #24192a; border: 1px solid rgba(242, 206, 158, 0.25); border-radius: 16px;
          padding: 16px; box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5); display: flex; flex-direction: column; gap: 10px;
        }
        .tp-pop-head { display: flex; justify-content: space-between; align-items: center; }
        .tp-pop-sub { margin: 0; font-size: 0.78rem; color: #cbbcd4; line-height: 1.4; }
        .tp-pop-form { display: flex; flex-direction: column; gap: 10px; }
        .tp-presets { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
        .tp-chip {
          height: 32px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, 0.16);
          background: rgba(255, 255, 255, 0.06); color: #fff; font-weight: 600; font-size: 0.8rem; cursor: pointer;
        }
        .tp-chip.active { background: #f2ce9e; color: #1b1322; border-color: #f2ce9e; }
        .tp-pop-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
        .tp-pop-grid label { display: flex; flex-direction: column; gap: 4px; font-size: 0.74rem; color: #cbbcd4; }
        .tp-pop-grid input {
          height: 36px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, 0.18);
          background: #17111e; color: #fff; padding: 0 10px; font-size: 0.86rem;
        }
        .tp-pending-box {
          border-top: 1px solid rgba(255, 255, 255, 0.1); padding-top: 10px;
          display: flex; flex-direction: column; gap: 6px; font-size: 0.78rem; color: #f2ce9e;
        }
        .tp-x { background: none; border: 0; color: #cbbcd4; font-size: 1.3rem; cursor: pointer; line-height: 1; }
        .tp-toast {
          position: fixed; top: 72px; left: 50%; transform: translateX(-50%); z-index: 60;
          background: #122640; color: #fff; border: 1px solid rgba(242, 206, 158, 0.35);
          padding: 9px 18px; border-radius: 999px; font-size: 0.84rem; font-weight: 600;
          box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35);
        }
        .tp-body { flex: 1; min-height: 0; display: flex; }
        .tp-stage { flex: 1; min-width: 0; padding: 12px; display: flex; align-items: center; justify-content: center; }
        .tp-iframe { width: 100%; height: 100%; border: 0; border-radius: 16px; background: #0e0a14; }
        .tp-notes {
          width: 340px; flex-shrink: 0; background: #22182c; border-left: 1px solid rgba(255, 255, 255, 0.08);
          padding: 18px; display: flex; flex-direction: column; gap: 14px;
        }
        .tp-notes-head { display: flex; justify-content: space-between; align-items: flex-start; }
        .tp-notes-head small { display: block; font-size: 0.72rem; color: #a7f3d0; margin-top: 2px; }
        .tp-notes-form { display: flex; flex-direction: column; gap: 10px; flex: 1; }
        .tp-notes-form textarea {
          flex: 1; resize: none; border-radius: 12px; border: 1px solid rgba(255, 255, 255, 0.14);
          background: #17111e; color: #f8f5f0; padding: 12px; font-size: 0.88rem; line-height: 1.5; outline: none;
        }
        .tp-note-msg { margin: 0; font-size: 0.8rem; color: #a7f3d0; }
        .tp-crisis {
          background: rgba(185, 28, 28, 0.15); border: 1px solid rgba(248, 113, 113, 0.25);
          border-radius: 12px; padding: 10px 12px; font-size: 0.76rem; display: flex; flex-direction: column; gap: 2px;
        }
        .tp-card {
          max-width: 480px; width: 100%; background: #22182c; border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 22px; padding: 36px 28px; text-align: center;
          display: flex; flex-direction: column; align-items: center; gap: 12px;
        }
        .tp-eyebrow { font-size: 0.7rem; letter-spacing: 0.14em; font-weight: 700; color: #f2ce9e; }
        .tp-card h2 { margin: 0; font-size: 1.4rem; font-weight: 500; }
        .tp-card p { margin: 0; font-size: 0.88rem; color: #cbbcd4; line-height: 1.55; }
        .tp-actions { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; margin-top: 8px; }
        .tp-spin {
          width: 30px; height: 30px; border-radius: 50%;
          border: 3px solid rgba(242, 206, 158, 0.2); border-top-color: #f2ce9e;
          animation: tpSpin 0.75s linear infinite;
        }
        @keyframes tpSpin { to { transform: rotate(360deg); } }
        @media (max-width: 860px) {
          .tp-code, .tp-host { display: none; }
          .tp-notes { position: fixed; inset: 60px 0 0 auto; width: min(340px, 100vw); z-index: 45; }
        }
      `}</style>
    </div>
  );
}
