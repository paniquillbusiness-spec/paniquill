'use client';
import { useState, useEffect } from 'react';
import { useAdminAuth } from '../../lib/auth';
import { parseApiError } from '../../lib/apiError';

export default function AdminEmailTemplatesPage() {
  const { token, user } = useAdminAuth();
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedKey, setSelectedKey] = useState('');
  const [form, setForm] = useState(null);
  const [previewHtml, setPreviewHtml] = useState('');
  const [previewSubject, setPreviewSubject] = useState('');
  const [previewBusy, setPreviewBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [sendingTest, setSendingTest] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (user?.email && !testEmail) setTestEmail(user.email);
  }, [user?.email]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  async function loadTemplates(keepKey = true) {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/settings/email-templates', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to load email templates'));
      const data = await res.json();
      const list = Array.isArray(data.templates) ? data.templates : [];
      setTemplates(list);
      const nextKey = (keepKey && selectedKey && list.some((t) => t.key === selectedKey))
        ? selectedKey
        : (list[0]?.key || '');
      if (nextKey) selectTemplate(list.find((t) => t.key === nextKey));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (token) loadTemplates(false);
  }, [token]);

  async function refreshPreview(key, draft) {
    if (!token || !key) return;
    setPreviewBusy(true);
    try {
      const res = await fetch(`/api/settings/email-templates/${key}/preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(draft || {}),
      });
      if (res.ok) {
        const data = await res.json();
        setPreviewHtml(data.html || '');
        setPreviewSubject(data.subject || '');
      }
    } catch { /* ignore preview error */ }
    finally { setPreviewBusy(false); }
  }

  function selectTemplate(tpl) {
    if (!tpl) return;
    setSelectedKey(tpl.key);
    const nextForm = {
      subject: tpl.subject || '',
      preheader: tpl.preheader || '',
      heading: tpl.heading || '',
      body: tpl.body || '',
      ctaLabel: tpl.ctaLabel || '',
      footerNote: tpl.footerNote || '',
    };
    setForm(nextForm);
    setError('');
    refreshPreview(tpl.key, nextForm);
  }

  const activeTpl = templates.find((t) => t.key === selectedKey) || null;

  async function handleSave(e) {
    e.preventDefault();
    if (!selectedKey || !form) return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/settings/email-templates/${selectedKey}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to save template'));
      setNotice('Email template saved and activated immediately.');
      await loadTemplates(true);
      await refreshPreview(selectedKey, form);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleReset() {
    if (!selectedKey || !confirm('Reset this template back to Paniquill’s default professional copy?')) return;
    setResetting(true);
    setError('');
    try {
      const res = await fetch(`/api/settings/email-templates/${selectedKey}/reset`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to reset template'));
      const data = await res.json();
      setNotice('Template restored to default.');
      await loadTemplates(true);
      if (data.template) selectTemplate(data.template);
    } catch (err) {
      setError(err.message);
    } finally {
      setResetting(false);
    }
  }

  async function handleSendTest(e) {
    e.preventDefault();
    if (!selectedKey || !testEmail.trim()) return;
    setSendingTest(true);
    setError('');
    try {
      const res = await fetch(`/api/settings/email-templates/${selectedKey}/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ to: testEmail.trim() }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to send test email'));
      const data = await res.json();
      setNotice(data.message || `Test email sent to ${testEmail.trim()}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSendingTest(false);
    }
  }

  function insertVar(v) {
    if (!form) return;
    const tokenText = `{{${v}}}`;
    const updated = { ...form, body: `${form.body}${form.body.endsWith(' ') || !form.body ? '' : ' '}${tokenText}` };
    setForm(updated);
  }

  return (
    <div className="et-wrap">
      <div className="adm-head">
        <div>
          <h2>Automated Email Templates</h2>
          <p className="muted">
            Customize every automated email Paniquill sends. Support email &amp; phone in the footer sync automatically from Store Settings.
          </p>
        </div>
      </div>

      {error && <div className="alert-error" role="alert"><span>{error}</span></div>}
      {notice && <div className="alert-ok" role="status">{notice}</div>}

      {loading ? (
        <div className="card" style={{ padding: 28 }}><p className="muted">Loading email templates…</p></div>
      ) : (
        <div className="et-grid">
          {/* Left: Template Directory */}
          <aside className="card et-list-card">
            <p className="et-list-head">All Templates ({templates.length})</p>
            <div className="et-list">
              {templates.map((tpl) => {
                const active = tpl.key === selectedKey;
                return (
                  <button
                    key={tpl.key}
                    type="button"
                    className={`et-item ${active ? 'active' : ''}`}
                    onClick={() => selectTemplate(tpl)}
                  >
                    <div className="et-item-top">
                      <strong>{tpl.name}</strong>
                      <span className={`et-badge ${tpl.customized ? 'custom' : ''}`}>
                        {tpl.customized ? 'Custom' : 'Default'}
                      </span>
                    </div>
                    <span className="et-cat">{tpl.category} · <code>{tpl.key}</code></span>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right: Editor + Live Branded Preview */}
          {activeTpl && form && (
            <div className="et-main">
              <form onSubmit={handleSave} className="card et-card stack">
                <div className="et-card-head">
                  <div>
                    <h3 style={{ margin: 0 }}>{activeTpl.name}</h3>
                    <p className="muted" style={{ margin: '3px 0 0', fontSize: '0.8rem' }}>
                      Template key: <code>{activeTpl.key}</code>
                      {activeTpl.updatedAt ? ` · Last edited by ${activeTpl.updatedBy || 'Admin'}` : ' · Using Paniquill default'}
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {activeTpl.customized && (
                      <button type="button" className="btn btn--sm btn--ghost" disabled={resetting} onClick={handleReset}>
                        {resetting ? 'Resetting…' : 'Reset to default'}
                      </button>
                    )}
                    <button type="button" className="btn btn--sm btn--ghost" disabled={previewBusy} onClick={() => refreshPreview(selectedKey, form)}>
                      {previewBusy ? 'Refreshing…' : 'Refresh preview'}
                    </button>
                    <button type="submit" className="btn btn--sm" disabled={saving}>
                      {saving ? 'Saving…' : 'Save template'}
                    </button>
                  </div>
                </div>

                {/* Clickable Variable Chips */}
                <div className="var-bar">
                  <span className="muted" style={{ fontSize: '0.76rem', fontWeight: 600 }}>Variables (click to append to body):</span>
                  <div className="var-chips">
                    {(activeTpl.variables || []).map((v) => (
                      <button key={v} type="button" className="var-chip" onClick={() => insertVar(v)}>
                        {`{{${v}}}`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid--2">
                  <label className="field">
                    <span>Email Subject *</span>
                    <input
                      type="text"
                      required
                      value={form.subject}
                      onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span>Inbox Preheader (snippet)</span>
                    <input
                      type="text"
                      value={form.preheader}
                      onChange={(e) => setForm({ ...form, preheader: e.target.value })}
                    />
                  </label>
                </div>

                <div className="grid grid--2">
                  <label className="field">
                    <span>Email Heading</span>
                    <input
                      type="text"
                      value={form.heading}
                      onChange={(e) => setForm({ ...form, heading: e.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span>Button Label (leave blank to hide CTA)</span>
                    <input
                      type="text"
                      value={form.ctaLabel}
                      onChange={(e) => setForm({ ...form, ctaLabel: e.target.value })}
                      placeholder="e.g. Join video session"
                    />
                  </label>
                </div>

                <label className="field">
                  <span>Email Body (blank line starts a new paragraph) *</span>
                  <textarea
                    rows={7}
                    required
                    value={form.body}
                    onChange={(e) => setForm({ ...form, body: e.target.value })}
                  />
                </label>

                <label className="field">
                  <span>Footer Note (shown above automatic Support Email &amp; Phone)</span>
                  <input
                    type="text"
                    value={form.footerNote}
                    onChange={(e) => setForm({ ...form, footerNote: e.target.value })}
                  />
                </label>
              </form>

              {/* Live Branded HTML Preview + Test Send */}
              <div className="card et-card stack">
                <div className="et-card-head">
                  <div>
                    <h4 style={{ margin: 0 }}>Live Email Preview</h4>
                    <p className="muted" style={{ margin: '2px 0 0', fontSize: '0.8rem' }}>
                      Subject: <strong>{previewSubject || form.subject}</strong>
                    </p>
                  </div>
                  <form onSubmit={handleSendTest} className="test-row">
                    <input
                      type="email"
                      data-no-dirty="true"
                      required
                      value={testEmail}
                      onChange={(e) => setTestEmail(e.target.value)}
                      placeholder="recipient@email.com"
                    />
                    <button type="submit" className="btn btn--sm btn--ghost" disabled={sendingTest}>
                      {sendingTest ? 'Sending…' : 'Send test email'}
                    </button>
                  </form>
                </div>

                <iframe
                  title="Branded Email Preview"
                  srcDoc={previewHtml}
                  className="et-iframe"
                  sandbox="allow-same-origin"
                />
              </div>
            </div>
          )}
        </div>
      )}

      <style jsx>{`
        .et-wrap { display: flex; flex-direction: column; gap: 18px; }
        .et-grid { display: grid; grid-template-columns: 300px minmax(0, 1fr); gap: 20px; align-items: start; }
        .et-list-card { padding: 16px; border-radius: 20px; position: sticky; top: 82px; max-height: calc(100vh - 110px); overflow-y: auto; }
        .et-list-head { font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: var(--muted); margin: 0 0 10px 4px; }
        .et-list { display: flex; flex-direction: column; gap: 8px; }
        .et-item {
          text-align: left; width: 100%; border: 1px solid var(--border); background: var(--canvas);
          border-radius: 14px; padding: 11px 13px; cursor: pointer; display: flex; flex-direction: column; gap: 4px;
          transition: background 0.14s, border-color 0.14s;
        }
        .et-item:hover { background: var(--sand); }
        .et-item.active { background: var(--plum); color: var(--ivory); border-color: var(--plum); }
        .et-item-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
        .et-item-top strong { font-size: 0.88rem; }
        .et-cat { font-size: 0.74rem; opacity: 0.75; }
        .et-badge { font-size: 0.68rem; font-weight: 600; padding: 2px 7px; border-radius: 999px; background: var(--sand); color: var(--ink); }
        .et-badge.custom { background: var(--apricot); color: var(--plum); }

        .et-main { display: flex; flex-direction: column; gap: 18px; min-width: 0; }
        .et-card { padding: 22px 24px; border-radius: 20px; }
        .et-card-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }

        .var-bar { display: flex; flex-direction: column; gap: 6px; padding: 10px 12px; border-radius: 12px; background: var(--canvas); border: 1px solid var(--border); }
        .var-chips { display: flex; flex-wrap: wrap; gap: 6px; }
        .var-chip {
          font-family: monospace; font-size: 0.74rem; padding: 3px 8px; border-radius: 8px;
          border: 1px solid var(--border); background: #fff; color: var(--plum); cursor: pointer;
        }
        .var-chip:hover { background: var(--apricot); border-color: var(--apricot); }

        .test-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
        .test-row input { width: 220px; padding: 7px 10px; border-radius: 10px; border: 1px solid var(--border); font-size: 0.82rem; }
        .et-iframe { width: 100%; height: 540px; border: 1px solid var(--border); border-radius: 14px; background: #faf6f0; }

        @media (max-width: 980px) {
          .et-grid { grid-template-columns: 1fr; }
          .et-list-card { position: static; max-height: 280px; }
        }
      `}</style>
    </div>
  );
}
