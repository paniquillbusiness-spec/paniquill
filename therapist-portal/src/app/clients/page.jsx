'use client';
import { useState, useEffect, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTherapistAuth } from '../../lib/auth';
import { parseApiError } from '../../lib/apiError';
import ContainerLoader from '../../components/ContainerLoader';

const PROGRESS_LABELS = {
  1: '1 · High distress',
  2: '2 · Struggling',
  3: '3 · Steady',
  4: '4 · Improving',
  5: '5 · Thriving',
};

function fmtDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function fmtShortDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function ClientsContent() {
  const { token } = useTherapistAuth();
  const searchParams = useSearchParams();
  const initialClientId = searchParams.get('id') || '';
  const initialBookingId = searchParams.get('booking') || '';

  const [clients, setClients] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(initialClientId);

  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Focus tags & clinical goals form
  const [tagsInput, setTagsInput] = useState('');
  const [goalsInput, setGoalsInput] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Active note editor: null | { bookingId: string|null, summary, interventions, homework, nextGoal, progressScore, status }
  const [editingNote, setEditingNote] = useState(null);
  const [savingNote, setSavingNote] = useState(false);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(''), 3500);
    return () => clearTimeout(t);
  }, [notice]);

  async function loadClients(preserveSelection = true) {
    if (!token) return;
    setLoadingList(true);
    setError('');
    try {
      const res = await fetch('/api/therapist/clients', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to load clients'));
      const data = await res.json();
      const list = Array.isArray(data.clients) ? data.clients : [];
      setClients(list);
      if (!preserveSelection || !selectedId) {
        const pick = initialClientId && list.some((c) => c.clientId === initialClientId)
          ? initialClientId
          : (list[0]?.clientId || '');
        setSelectedId(pick);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingList(false);
    }
  }

  async function loadClientDetail(clientId, autoOpenBookingId = '') {
    if (!token || !clientId) {
      setDetail(null);
      return;
    }
    setLoadingDetail(true);
    setError('');
    setEditingNote(null);
    try {
      const res = await fetch(`/api/therapist/clients/${clientId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to load client history'));
      const data = await res.json();
      setDetail(data);
      setTagsInput((data.client?.focusTags || []).join(', '));
      setGoalsInput(data.client?.clinicalGoals || '');

      if (autoOpenBookingId) {
        const match = (data.sessions || []).find((s) => s.id === autoOpenBookingId);
        if (match) {
          openNoteEditor(match.id, match.note);
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingDetail(false);
    }
  }

  useEffect(() => {
    if (token) loadClients(false);
  }, [token]);

  useEffect(() => {
    if (token && selectedId) {
      loadClientDetail(selectedId, selectedId === initialClientId ? initialBookingId : '');
    }
  }, [token, selectedId]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((c) =>
      `${c.name} ${c.email} ${c.clientCode} ${(c.focusTags || []).join(' ')}`.toLowerCase().includes(q)
    );
  }, [clients, search]);

  function openNoteEditor(bookingId, existingNote) {
    setEditingNote({
      bookingId: bookingId || null,
      summary: existingNote?.summary || '',
      interventions: existingNote?.interventions || '',
      homework: existingNote?.homework || '',
      nextGoal: existingNote?.nextGoal || '',
      progressScore: existingNote?.progressScore ? String(existingNote.progressScore) : '',
      status: existingNote?.status || 'draft',
    });
  }

  async function handleSaveClientProfile(e) {
    e.preventDefault();
    if (!selectedId) return;
    setSavingProfile(true);
    setError('');
    try {
      const focusTags = tagsInput.split(',').map((s) => s.trim()).filter(Boolean);
      const res = await fetch(`/api/therapist/clients/${selectedId}/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ focusTags, clinicalGoals: goalsInput }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to save client goals'));
      setNotice('Client focus areas & goals saved (encrypted).');
      await Promise.all([loadClientDetail(selectedId), loadClients(true)]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveNote(e, statusOverride) {
    e.preventDefault();
    if (!selectedId || !editingNote) return;
    setSavingNote(true);
    setError('');
    try {
      const res = await fetch(`/api/therapist/clients/${selectedId}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          bookingId: editingNote.bookingId,
          summary: editingNote.summary,
          interventions: editingNote.interventions,
          homework: editingNote.homework,
          nextGoal: editingNote.nextGoal,
          progressScore: editingNote.progressScore ? Number(editingNote.progressScore) : null,
          status: statusOverride || editingNote.status || 'draft',
        }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to save session note'));
      setEditingNote(null);
      setNotice(statusOverride === 'finalized' ? 'Session note finalized & encrypted.' : 'Session note saved (encrypted).');
      await Promise.all([loadClientDetail(selectedId), loadClients(true)]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingNote(false);
    }
  }

  return (
    <div className="cl-wrap">
      <div className="cl-head">
        <div>
          <h1 className="page-title">Clients &amp; clinical notes</h1>
          <p className="page-sub">
            Complete per-client session history with unique Client IDs. All clinical notes are AES-256 encrypted and visible only to you.
          </p>
        </div>
      </div>

      {error && <div className="alert-error" role="alert"><span>{error}</span></div>}
      {notice && <div className="alert-ok" role="status">{notice}</div>}

      <div className="cl-grid">
        {/* Left: Client Directory */}
        <aside className="card cl-list-card">
          <div className="cl-search-wrap">
            <input
              type="search"
              data-no-dirty="true"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, or PQ-ID…"
              className="cl-search"
            />
          </div>

          {loadingList ? (
            <ContainerLoader label="Loading clients…" />
          ) : filteredClients.length === 0 ? (
            <p className="muted" style={{ padding: '14px 4px' }}>
              {clients.length === 0 ? 'No clients have booked with you yet.' : 'No clients match your search.'}
            </p>
          ) : (
            <div className="cl-list">
              {filteredClients.map((c) => {
                const active = c.clientId === selectedId;
                return (
                  <button
                    key={c.clientId}
                    type="button"
                    className={`cl-item ${active ? 'active' : ''}`}
                    onClick={() => setSelectedId(c.clientId)}
                  >
                    <div className="cl-item-top">
                      <strong>{c.name}</strong>
                      <span className="cl-code">{c.clientCode}</span>
                    </div>
                    <div className="cl-item-email">{c.email}</div>
                    <div className="cl-item-meta">
                      <span>{c.totalSessions} session{c.totalSessions === 1 ? '' : 's'}</span>
                      <span>·</span>
                      <span>{c.noteCount} note{c.noteCount === 1 ? '' : 's'}</span>
                      {c.latestProgress && (
                        <>
                          <span>·</span>
                          <span>Progress {c.latestProgress}/5</span>
                        </>
                      )}
                    </div>
                    {c.focusTags?.length > 0 && (
                      <div className="cl-tags">
                        {c.focusTags.slice(0, 3).map((tag) => (
                          <span key={tag} className="tag-pill">{tag}</span>
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Right: Selected Client Complete History */}
        <section className="cl-detail-col">
          {!selectedId ? (
            <div className="card cl-empty">
              <p className="muted">Select a client on the left to view their complete session timeline and clinical notes.</p>
            </div>
          ) : loadingDetail ? (
            <div className="card cl-empty"><ContainerLoader label="Loading encrypted client history…" /></div>
          ) : !detail ? (
            <div className="card cl-empty"><p className="muted">Could not load client history.</p></div>
          ) : (
            <>
              {/* Client Identity Header */}
              <div className="card cl-identity">
                <div className="cl-id-top">
                  <div>
                    <div className="cl-id-row">
                      <h2 className="cl-name">{detail.client.name}</h2>
                      <span className="cl-code cl-code--lg">{detail.client.clientCode}</span>
                    </div>
                    <p className="cl-contact">
                      {detail.client.email}{detail.client.phone ? ` · ${detail.client.phone}` : ''}
                    </p>
                  </div>
                  <span className="enc-badge" title="Encrypted with AES-256-GCM; invisible to Admin Panel and other therapists">
                    🔒 Private &amp; Encrypted
                  </span>
                </div>

                {/* Pinned Pre-Session Follow-Up Reminder */}
                {detail.latestFollowUp && (
                  <div className="followup-banner">
                    <span className="followup-eyebrow">PINNED FOLLOW-UP FROM LAST NOTE</span>
                    {detail.latestFollowUp.homework && (
                      <p><strong>Homework / Action plan:</strong> {detail.latestFollowUp.homework}</p>
                    )}
                    {detail.latestFollowUp.nextGoal && (
                      <p><strong>Next session focus:</strong> {detail.latestFollowUp.nextGoal}</p>
                    )}
                  </div>
                )}

                {/* Focus Areas & Clinical Goals */}
                <form onSubmit={handleSaveClientProfile} className="goals-form">
                  <div className="goals-grid">
                    <label className="field">
                      <span>Focus Areas / Tags (comma-separated)</span>
                      <input
                        type="text"
                        value={tagsInput}
                        onChange={(e) => setTagsInput(e.target.value)}
                        placeholder="e.g. Anxiety, Sleep, CBT, Work Stress"
                      />
                    </label>
                    <label className="field">
                      <span>Long-Term Therapy Goals</span>
                      <input
                        type="text"
                        value={goalsInput}
                        onChange={(e) => setGoalsInput(e.target.value)}
                        placeholder="e.g. Build grounding routine, reduce evening rumination"
                      />
                    </label>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="submit" className="btn btn--sm btn--ghost" disabled={savingProfile}>
                      {savingProfile ? 'Saving…' : 'Save client goals'}
                    </button>
                  </div>
                </form>
              </div>

              {/* Active Note Editor Modal/Card */}
              {editingNote && (
                <form onSubmit={(e) => handleSaveNote(e, 'draft')} className="card note-editor">
                  <div className="note-ed-head">
                    <div>
                      <h3 className="card-heading" style={{ margin: 0 }}>
                        {editingNote.bookingId ? 'Session clinical note' : 'General client note'}
                      </h3>
                      <p className="muted" style={{ margin: '2px 0 0', fontSize: '0.8rem' }}>
                        For {detail.client.name} ({detail.client.clientCode}) · Encrypted on save
                      </p>
                    </div>
                    <button type="button" className="btn btn--sm btn--ghost" onClick={() => setEditingNote(null)}>
                      Cancel
                    </button>
                  </div>

                  <label className="field">
                    <span>Session summary &amp; presenting themes *</span>
                    <textarea
                      rows={3}
                      required
                      value={editingNote.summary}
                      onChange={(e) => setEditingNote({ ...editingNote, summary: e.target.value })}
                      placeholder="Key themes discussed, client's current state, triggers noted…"
                    />
                  </label>

                  <label className="field">
                    <span>Interventions &amp; observations</span>
                    <textarea
                      rows={2}
                      value={editingNote.interventions}
                      onChange={(e) => setEditingNote({ ...editingNote, interventions: e.target.value })}
                      placeholder="Techniques used (e.g. CBT cognitive reframing, box breathing, grounding)…"
                    />
                  </label>

                  <div className="goals-grid">
                    <label className="field">
                      <span>Homework / Action plan</span>
                      <input
                        type="text"
                        value={editingNote.homework}
                        onChange={(e) => setEditingNote({ ...editingNote, homework: e.target.value })}
                        placeholder="Practice agreed upon before next session"
                      />
                    </label>
                    <label className="field">
                      <span>Next session follow-up goal</span>
                      <input
                        type="text"
                        value={editingNote.nextGoal}
                        onChange={(e) => setEditingNote({ ...editingNote, nextGoal: e.target.value })}
                        placeholder="What to check in on at the start of next session"
                      />
                    </label>
                  </div>

                  <label className="field" style={{ maxWidth: 260 }}>
                    <span>Therapist progress rating (1–5)</span>
                    <select
                      value={editingNote.progressScore}
                      onChange={(e) => setEditingNote({ ...editingNote, progressScore: e.target.value })}
                    >
                      <option value="">Not rated</option>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>{PROGRESS_LABELS[n]}</option>
                      ))}
                    </select>
                  </label>

                  <div className="note-ed-actions">
                    <button type="submit" className="btn btn--sm btn--ghost" disabled={savingNote}>
                      {savingNote ? 'Saving…' : 'Save draft'}
                    </button>
                    <button
                      type="button"
                      className="btn btn--sm"
                      disabled={savingNote}
                      onClick={(e) => handleSaveNote(e, 'finalized')}
                    >
                      {savingNote ? 'Saving…' : 'Save & finalize note'}
                    </button>
                  </div>
                </form>
              )}

              {/* Chronological Session Timeline */}
              <div className="card timeline-card">
                <div className="timeline-head">
                  <h3 className="card-heading" style={{ margin: 0 }}>
                    Session timeline ({detail.sessions.length})
                  </h3>
                  <button
                    type="button"
                    className="btn btn--sm btn--ghost"
                    onClick={() => openNoteEditor(null, null)}
                  >
                    + Add general note
                  </button>
                </div>

                <div className="timeline-list">
                  {detail.sessions.map((s, idx) => {
                    const sessionNum = detail.sessions.length - idx;
                    const n = s.note;
                    return (
                      <div key={s.id} className="tl-item">
                        <div className="tl-top">
                          <div>
                            <strong className="tl-title">
                              Session #{sessionNum} · {s.type === 'discovery' ? 'Discovery (15m)' : 'Therapy (50m)'}
                            </strong>
                            <div className="tl-date">{fmtDateTime(s.startsAt)} IST</div>
                          </div>
                          <div className="tl-badges">
                            <span className={`pill pill--${String(s.status || '').toLowerCase()}`}>{s.status}</span>
                            {n?.progressScore && (
                              <span className="pill pill--prog">Progress {n.progressScore}/5</span>
                            )}
                            <button
                              type="button"
                              className="btn btn--sm btn--ghost"
                              onClick={() => openNoteEditor(s.id, n)}
                            >
                              {n ? 'Edit note' : '+ Add note'}
                            </button>
                          </div>
                        </div>

                        {n ? (
                          <div className="tl-note">
                            <div className="tl-note-meta">
                              <span className={`status-chip ${n.status === 'finalized' ? 'final' : ''}`}>
                                {n.status === 'finalized' ? 'Finalized' : 'Draft'}
                              </span>
                              <span>Updated {fmtShortDate(n.updatedAt)}</span>
                            </div>
                            {n.summary && <p><strong>Summary:</strong> {n.summary}</p>}
                            {n.interventions && <p><strong>Interventions:</strong> {n.interventions}</p>}
                            {n.homework && <p><strong>Homework:</strong> {n.homework}</p>}
                            {n.nextGoal && <p><strong>Next goal:</strong> {n.nextGoal}</p>}
                          </div>
                        ) : (
                          <p className="muted tl-empty-note">No clinical note recorded for this session yet.</p>
                        )}
                      </div>
                    );
                  })}
                </div>

                {detail.standaloneNotes?.length > 0 && (
                  <div style={{ marginTop: 20 }}>
                    <h4 style={{ margin: '0 0 10px', fontSize: '0.92rem', color: 'var(--ink)' }}>General notes</h4>
                    <div className="timeline-list">
                      {detail.standaloneNotes.map((n) => (
                        <div key={n.id} className="tl-item">
                          <div className="tl-note-meta" style={{ marginBottom: 6 }}>
                            <span className={`status-chip ${n.status === 'finalized' ? 'final' : ''}`}>
                              {n.status === 'finalized' ? 'Finalized' : 'Draft'}
                            </span>
                            <span>{fmtDateTime(n.createdAt)} IST</span>
                            {n.progressScore && <span>· Progress {n.progressScore}/5</span>}
                          </div>
                          {n.summary && <p style={{ margin: '4px 0', fontSize: '0.88rem' }}><strong>Summary:</strong> {n.summary}</p>}
                          {n.interventions && <p style={{ margin: '4px 0', fontSize: '0.88rem' }}><strong>Interventions:</strong> {n.interventions}</p>}
                          {n.homework && <p style={{ margin: '4px 0', fontSize: '0.88rem' }}><strong>Homework:</strong> {n.homework}</p>}
                          {n.nextGoal && <p style={{ margin: '4px 0', fontSize: '0.88rem' }}><strong>Next goal:</strong> {n.nextGoal}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      <style jsx>{`
        .cl-wrap { display: flex; flex-direction: column; gap: 18px; }
        .page-title { font-family: var(--font-head); font-size: clamp(1.85rem, 2.6vw, 2.3rem); font-weight: 500; margin: 0; color: var(--ink); line-height: 1.1; }
        .page-sub { color: var(--muted); font-size: 0.88rem; margin: 5px 0 0; }
        .alert-error { background: #fef2f2; border: 1px solid #fecaca; border-left: 4px solid var(--danger); color: var(--danger); padding: 12px 16px; border-radius: 12px; font-size: 0.84rem; }
        .alert-ok { background: #eef6f0; border: 1px solid #c5e3ce; color: #1f5c35; padding: 12px 16px; border-radius: 12px; font-size: 0.84rem; font-weight: 500; }

        .cl-grid { display: grid; grid-template-columns: 310px minmax(0, 1fr); gap: 20px; align-items: start; }
        .cl-list-card { padding: 16px; border-radius: 22px; background: var(--paper); border: 1px solid var(--border); position: sticky; top: 82px; max-height: calc(100vh - 110px); overflow-y: auto; }
        .cl-search { width: 100%; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--border); background: var(--canvas); font-size: 0.86rem; color: var(--ink); }
        .cl-list { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; }
        .cl-item {
          text-align: left; width: 100%; border: 1px solid var(--border); background: var(--canvas);
          border-radius: 14px; padding: 12px 14px; cursor: pointer; display: flex; flex-direction: column; gap: 4px;
          transition: background 0.14s, border-color 0.14s;
        }
        .cl-item:hover { background: var(--sand); }
        .cl-item.active { background: var(--plum); color: var(--ivory); border-color: var(--plum); }
        .cl-item-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
        .cl-item-top strong { font-size: 0.92rem; }
        .cl-code { font-family: monospace; font-size: 0.72rem; font-weight: 600; padding: 2px 7px; border-radius: 6px; background: var(--apricot); color: var(--plum); }
        .cl-code--lg { font-size: 0.78rem; padding: 3px 9px; }
        .cl-item-email { font-size: 0.78rem; opacity: 0.78; word-break: break-all; }
        .cl-item-meta { display: flex; gap: 6px; font-size: 0.74rem; opacity: 0.75; margin-top: 2px; }
        .cl-tags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
        .tag-pill { font-size: 0.68rem; padding: 2px 8px; border-radius: 999px; background: rgba(255,255,255,0.18); border: 1px solid rgba(120,100,120,0.22); }

        .cl-detail-col { display: flex; flex-direction: column; gap: 18px; min-width: 0; }
        .cl-empty { padding: 36px; text-align: center; border-radius: 22px; background: var(--paper); border: 1px solid var(--border); }
        .cl-identity, .note-editor, .timeline-card { padding: 22px 24px; border-radius: 22px; background: var(--paper); border: 1px solid var(--border); }
        .cl-id-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
        .cl-id-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
        .cl-name { font-family: var(--font-head); font-size: 1.65rem; font-weight: 500; margin: 0; color: var(--ink); }
        .cl-contact { margin: 4px 0 0; font-size: 0.84rem; color: var(--muted); }
        .enc-badge { font-size: 0.74rem; font-weight: 600; padding: 5px 11px; border-radius: 999px; background: var(--sage); color: var(--ink); white-space: nowrap; }

        .followup-banner { margin-top: 16px; background: var(--apricot); color: var(--ink); border-radius: 16px; padding: 14px 16px; display: flex; flex-direction: column; gap: 4px; }
        .followup-eyebrow { font-size: 0.68rem; font-weight: 700; letter-spacing: 0.12em; color: var(--plum); opacity: 0.8; }
        .followup-banner p { margin: 0; font-size: 0.86rem; line-height: 1.45; }

        .goals-form { margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--border); display: flex; flex-direction: column; gap: 12px; }
        .goals-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }

        .note-editor { display: flex; flex-direction: column; gap: 14px; border-color: var(--plum); box-shadow: 0 12px 32px rgba(36, 23, 43, 0.08); }
        .note-ed-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
        .note-ed-actions { display: flex; justify-content: flex-end; gap: 10px; flex-wrap: wrap; margin-top: 4px; }

        .card-heading { font-family: var(--font-head); font-size: 1.35rem; font-weight: 500; color: var(--ink); }
        .timeline-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 14px; flex-wrap: wrap; }
        .timeline-list { display: flex; flex-direction: column; gap: 12px; }
        .tl-item { background: var(--sand); border-radius: 16px; padding: 16px 18px; display: flex; flex-direction: column; gap: 10px; }
        .tl-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
        .tl-title { color: var(--ink); font-size: 0.94rem; }
        .tl-date { font-size: 0.8rem; color: var(--muted); margin-top: 2px; }
        .tl-badges { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .pill { padding: 4px 10px; border-radius: 999px; font-size: 0.72rem; font-weight: 600; text-transform: capitalize; background: var(--paper); color: var(--ink); }
        .pill--confirmed, .pill--completed { background: var(--sage); }
        .pill--cancelled { background: var(--rose); color: var(--terracotta); }
        .pill--prog { background: var(--plum); color: var(--ivory); }

        .tl-note { background: var(--paper); border: 1px solid var(--border); border-radius: 12px; padding: 12px 14px; display: flex; flex-direction: column; gap: 6px; }
        .tl-note p { margin: 0; font-size: 0.86rem; line-height: 1.5; color: var(--ink); }
        .tl-note-meta { display: flex; align-items: center; gap: 8px; font-size: 0.74rem; color: var(--muted); }
        .status-chip { padding: 2px 8px; border-radius: 999px; font-size: 0.7rem; font-weight: 600; background: var(--apricot); color: var(--ink); }
        .status-chip.final { background: var(--sage); }
        .tl-empty-note { margin: 0; font-size: 0.82rem; font-style: italic; }

        @media (max-width: 960px) {
          .cl-grid { grid-template-columns: 1fr; }
          .cl-list-card { position: static; max-height: 320px; }
          .goals-grid { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  );
}

export default function TherapistClientsPage() {
  return (
    <Suspense fallback={<ContainerLoader label="Loading clients…" />}>
      <ClientsContent />
    </Suspense>
  );
}
