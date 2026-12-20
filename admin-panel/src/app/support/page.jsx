'use client';
import { useState, useEffect, useRef } from 'react';
import { useAdminAuth } from '../../lib/auth';
import { parseApiError } from '../../lib/apiError';
import DataTable from '../../components/DataTable';

const ISSUE_OPTIONS = [
  '',
  'General Enquiry',
  'Order Status / Tracking',
  'Delivery Delay',
  'Damaged / Wrong Product',
  'Return / Exchange (RMA)',
  'Refund / Payment Issue',
  'Therapy Booking / Reschedule',
  'Account / Login Help',
];

const MACROS = [
  {
    label: 'Order shipping update',
    html: '<p>Hi there,</p><p>Thank you for reaching out to Paniquill! Your order has been packed and handed over to our courier partner. You will receive your tracking link shortly from <strong>orders@paniquill.com</strong>.</p>',
  },
  {
    label: 'Request Order ID',
    html: '<p>Hi there,</p><p>We would be happy to help you right away! Could you please share your <strong>Order ID</strong> (or the email/phone used at checkout) so we can look up your order?</p>',
  },
  {
    label: 'Refund initiated',
    html: '<p>Hi there,</p><p>Your refund has been initiated and will reflect in your original payment method within <strong>5–7 business days</strong>.</p>',
  },
  {
    label: 'Therapy session help',
    html: '<p>Hi there,</p><p>You can view or reschedule your upcoming therapy session directly from your Paniquill Account dashboard up to 24 hours before the session.</p>',
  },
];

function initials(name = 'U') {
  return String(name).trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || 'U';
}

function cleanSubject(t) {
  if (!t) return '';
  const raw = String(t.subject || '').trim();
  if (/^contact form\s*:/i.test(raw)) {
    const firstMsg = t.messages?.[0]?.body ? String(t.messages[0].body).replace(/<[^>]+>/g, '').trim() : '';
    if (firstMsg.length >= 4) {
      const line = firstMsg.split(/[\r\n]+/)[0].trim();
      return line.length > 72 ? `${line.slice(0, 69).trim()}…` : line;
    }
    const topic = raw.replace(/^contact form\s*:\s*/i, '').trim();
    return `${topic ? topic.charAt(0).toUpperCase() + topic.slice(1) : 'General'} enquiry — ${t.customerName || 'Customer'}`;
  }
  return raw || 'Support Enquiry';
}

export default function AdminSupportDeskPage() {
  const { token, user: loggedInEmployee } = useAdminAuth();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  // Multi-tab workspace: 'LIST' or a ticketId
  const [openTabs, setOpenTabs] = useState([]); // [{ id, ticketNumber, subject }]
  const [activeTab, setActiveTab] = useState('LIST');
  const [ticketCache, setTicketCache] = useState({}); // { [id]: fullTicket }

  // Resizable left tagging panel width (percentage, default 25%)
  const [leftPct, setLeftPct] = useState(25);
  const wsRef = useRef(null);
  const draggingRef = useRef(false);

  const startResize = (e) => {
    e.preventDefault();
    draggingRef.current = true;
    const onMove = (ev) => {
      if (!draggingRef.current || !wsRef.current) return;
      const rect = wsRef.current.getBoundingClientRect();
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      setLeftPct(Math.min(42, Math.max(18, Math.round(pct * 10) / 10)));
    };
    const onUp = () => {
      draggingRef.current = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // Left-panel editable form state for active ticket
  const [detailsForm, setDetailsForm] = useState({
    status: 'open',
    priority: 'normal',
    category: 'general',
    issueType: '',
    reason: '',
    resolution: '',
    tags: [],
  });
  const [tagInput, setTagInput] = useState('');

  // Rich email composer state
  const [composerMode, setComposerMode] = useState('email'); // 'email' | 'note'
  const [fromAlias, setFromAlias] = useState('support');
  const [showCcBcc, setShowCcBcc] = useState(false);
  const [ccInput, setCcInput] = useState('');
  const [bccInput, setBccInput] = useState('');
  const [subjectInput, setSubjectInput] = useState('');
  const [includeSignature, setIncludeSignature] = useState(true);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [okMsg, setOkMsg] = useState('');

  // Admin "Raise New Ticket" modal state
  const [newOpen, setNewOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newForm, setNewForm] = useState({
    customerName: '',
    customerPhone: '',
    customerEmail: '',
    channel: 'phone',
    category: 'general',
    priority: 'normal',
    issueType: '',
    reason: '',
    subject: '',
    message: '',
    sendAckEmail: true,
  });

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    if (!newForm.customerName.trim() || !newForm.customerPhone.trim() || !newForm.subject.trim() || !newForm.message.trim()) {
      setError('Please fill in Customer Name, Contact Number, Subject, and Message.');
      return;
    }
    setCreating(true);
    setError('');
    try {
      const emailTrim = newForm.customerEmail.trim();
      const res = await fetch('/api/support/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          customerName: newForm.customerName.trim(),
          customerPhone: newForm.customerPhone.trim(),
          customerEmail: emailTrim,
          channel: newForm.channel,
          category: newForm.category,
          priority: newForm.priority,
          ...(newForm.issueType ? { issueType: newForm.issueType } : {}),
          ...(newForm.reason.trim() ? { reason: newForm.reason.trim() } : {}),
          subject: newForm.subject.trim(),
          message: newForm.message.trim(),
          sendAckEmail: Boolean(emailTrim) && newForm.sendAckEmail,
        }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to raise ticket'));
      const created = await res.json();
      setNewOpen(false);
      setNewForm({
        customerName: '', customerPhone: '', customerEmail: '', channel: 'phone', category: 'general',
        priority: 'normal', issueType: '', reason: '', subject: '', message: '', sendAckEmail: true,
      });
      await loadTickets();
      await openTicketInTab(created);
      setOkMsg(`Ticket ${created.ticketNumber} created.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  // Clear status/error notices when switching tabs, and auto-dismiss success notices after 4s
  useEffect(() => {
    setError('');
    setOkMsg('');
  }, [activeTab]);

  useEffect(() => {
    if (!okMsg) return;
    const t = setTimeout(() => setOkMsg(''), 4000);
    return () => clearTimeout(t);
  }, [okMsg]);

  const editorRef = useRef(null);
  const threadBoxRef = useRef(null);
  const scrollThreadToBottom = () => {
    setTimeout(() => {
      if (threadBoxRef.current) {
        threadBoxRef.current.scrollTop = threadBoxRef.current.scrollHeight;
      }
    }, 60);
  };

  const loadTickets = async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/support/tickets?limit=150', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to load tickets'));
      const data = await res.json();
      setTickets(data.items || []);
    } catch (err) {
      setError(err.message);
      setTickets([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, [token]);

  const fetchTicketDetail = async (ticketId) => {
    setError('');
    try {
      const res = await fetch(`/api/support/tickets/${ticketId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to load ticket details'));
      const full = await res.json();
      setTicketCache((prev) => ({ ...prev, [ticketId]: full }));
      return full;
    } catch (err) {
      setError(err.message);
      return null;
    }
  };

  const openTicketInTab = async (ticketRow) => {
    const id = ticketRow.id;
    setOpenTabs((prev) =>
      prev.some((t) => t.id === id)
        ? prev
        : [...prev, { id, ticketNumber: ticketRow.ticketNumber, subject: ticketRow.subject }]
    );
    setActiveTab(id);
    setOkMsg('');
    const full = await fetchTicketDetail(id);
    if (full) {
      syncFormFromTicket(full);
      scrollThreadToBottom();
    }
  };

  const closeTab = (id, e) => {
    e.stopPropagation();
    setOpenTabs((prev) => {
      const next = prev.filter((t) => t.id !== id);
      if (activeTab === id) {
        setActiveTab(next.length ? next[next.length - 1].id : 'LIST');
      }
      return next;
    });
  };

  const syncFormFromTicket = (t) => {
    if (!t) return;
    setDetailsForm({
      status: t.status || 'open',
      priority: t.priority || 'normal',
      category: t.category || 'general',
      issueType: t.issueType || '',
      reason: t.reason || '',
      resolution: t.resolution || '',
      tags: Array.isArray(t.tags) ? t.tags : [],
    });
    setSubjectInput(`Re: [${t.ticketNumber}] ${cleanSubject(t)}`);
    setCcInput('');
    setBccInput('');
  };

  useEffect(() => {
    if (activeTab !== 'LIST' && ticketCache[activeTab]) {
      syncFormFromTicket(ticketCache[activeTab]);
    }
  }, [activeTab]);

  const activeTicket = activeTab !== 'LIST' ? ticketCache[activeTab] : null;
  const hasCustomerEmail = Boolean(activeTicket?.customerEmail && activeTicket.customerEmail.includes('@'));

  const handleSyncInbox = async () => {
    setSyncing(true);
    setError('');
    setOkMsg('');
    try {
      const res = await fetch('/api/support/sync-inbox', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Zoho Mail sync failed'));
      const data = await res.json();
      if (data.ok === false) throw new Error(data.error || 'Zoho IMAP sync failed');
      setOkMsg(data.imported > 0 ? `Synced ${data.imported} new customer email repl(y/ies).` : 'Zoho Inbox is up to date.');
      await loadTickets();
      if (activeTicket) await fetchTicketDetail(activeTicket.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setSyncing(false);
    }
  };

  const addTag = () => {
    const clean = tagInput.trim().toLowerCase().replace(/[^a-z0-9-_ ]/g, '').slice(0, 32);
    if (!clean) return;
    if (!detailsForm.tags.includes(clean)) {
      setDetailsForm((prev) => ({ ...prev, tags: [...prev.tags, clean] }));
    }
    setTagInput('');
  };

  const removeTag = (tag) => {
    setDetailsForm((prev) => ({ ...prev, tags: prev.tags.filter((t) => t !== tag) }));
  };

  const detailsAlreadySaved = Boolean(activeTicket?.issueType && activeTicket?.reason);

  const saveTicketDetails = async (e) => {
    e?.preventDefault?.();
    if (!activeTicket) return false;
    if (!detailsForm.issueType?.trim() || !detailsForm.reason?.trim()) {
      setError('Issue Type and Reason are mandatory — please fill both and save.');
      return false;
    }
    setBusy(true);
    setError('');
    setOkMsg('');
    try {
      const res = await fetch(`/api/support/tickets/${activeTicket.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          status: detailsForm.status,
          priority: detailsForm.priority,
          category: detailsForm.category,
          tags: detailsForm.tags,
          issueType: detailsForm.issueType.trim(),
          reason: detailsForm.reason.trim(),
          resolution: detailsForm.resolution.trim() || null,
        }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to save ticket details'));
      setOkMsg('Ticket details saved (no need to re-enter on future replies).');
      await fetchTicketDetail(activeTicket.id);
      await loadTickets();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const execFmt = (cmd, val = null) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, val);
  };

  const insertLink = () => {
    const url = prompt('Enter URL (https://...)');
    if (url && /^https?:\/\//i.test(url.trim())) execFmt('createLink', url.trim());
  };

  const sendReply = async (overrideStatus = null) => {
    if (!activeTicket || !editorRef.current) return;
    const rawPlain = (editorRef.current.innerText || '').trim();
    const rawHtml = (editorRef.current.innerHTML || '').trim();
    if (!rawPlain) {
      setError('Please write a message before sending.');
      return;
    }

    const isInternal = composerMode === 'note';

    // If mandatory details aren't saved on this ticket yet, require & auto-save them once before public reply
    if (!isInternal && !detailsAlreadySaved) {
      if (!detailsForm.issueType?.trim() || !detailsForm.reason?.trim()) {
        setError('Please select mandatory Issue Type (*) and Reason (*) in the left panel before sending your first reply.');
        return;
      }
      const savedOk = await saveTicketDetails();
      if (!savedOk) return;
    }

    const empName = loggedInEmployee?.name || 'Paniquill Support';
    const sigPlain = !isInternal && includeSignature ? `\n\nWarm regards,\n${empName}\nPaniquill Support` : '';
    const sigHtml = !isInternal && includeSignature ? `<p style="margin-top:12px;">Warm regards,<br/><strong>${empName}</strong><br/>Paniquill Support</p>` : '';

    setBusy(true);
    setError('');
    setOkMsg('');
    try {
      const res = await fetch(`/api/support/tickets/${activeTicket.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          body: rawPlain + sigPlain,
          html: isInternal ? undefined : (rawHtml + sigHtml),
          subject: isInternal ? undefined : subjectInput,
          cc: isInternal ? undefined : (ccInput.trim() || undefined),
          bcc: isInternal ? undefined : (bccInput.trim() || undefined),
          fromAlias: isInternal ? undefined : fromAlias,
          nextStatus: overrideStatus || undefined,
          internal: isInternal,
        }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to send reply'));
      editorRef.current.innerHTML = '';
      setOkMsg(isInternal ? 'Internal note saved.' : `Email sent to ${activeTicket.customerEmail} via ${fromAlias}@paniquill.com.`);
      const updated = await fetchTicketDetail(activeTicket.id);
      if (updated) syncFormFromTicket(updated);
      await loadTickets();
      scrollThreadToBottom();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="desk-root">
      {/* Header + Multi-Tab Bar */}
      <div className="desk-top">
        <div className="tab-strip" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'LIST'}
            className={`desk-tab ${activeTab === 'LIST' ? 'active' : ''}`}
            onClick={() => setActiveTab('LIST')}
          >
            All Tickets <span className="tab-count">{tickets.length}</span>
          </button>

          {openTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              className={`desk-tab ${activeTab === t.id ? 'active' : ''}`}
              onClick={() => setActiveTab(t.id)}
            >
              <span>{t.ticketNumber}</span>
              <span className="tab-close" onClick={(e) => closeTab(t.id, e)} title="Close tab">×</span>
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button type="button" className="btn btn--sm" onClick={() => setNewOpen(true)}>
            + New Ticket
          </button>
          <button type="button" className="btn btn--sm btn--ghost" onClick={handleSyncInbox} disabled={syncing}>
            {syncing ? 'Syncing…' : '↻ Sync Zoho Inbox'}
          </button>
        </div>
      </div>

      {error && <div className="alert-error" role="alert"><span>{error}</span></div>}
      {okMsg && (
        <div className="alert-ok" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span>{okMsg}</span>
          <button type="button" onClick={() => setOkMsg('')} aria-label="Dismiss notice" style={{ border: 0, background: 'none', color: 'inherit', fontSize: '1.1rem', cursor: 'pointer', lineHeight: 1, padding: '0 4px' }}>×</button>
        </div>
      )}

      {/* TAB VIEW 1: Complete Ticket List Page */}
      {activeTab === 'LIST' && (
        <DataTable
          title="All Support Tickets"
          rows={tickets}
          loading={loading}
          exportFilename="paniquill-support-tickets"
          searchPlaceholder="Search ticket #, subject, customer, email…"
          emptyText="No support tickets found."
          filters={[
            { key: 'status', label: 'Status', options: ['open', 'pending_customer', 'resolved', 'closed'] },
            { key: 'priority', label: 'Priority', options: ['urgent', 'high', 'normal', 'low'] },
            { key: 'category', label: 'Category', options: ['general', 'order', 'shipping', 'return', 'therapy', 'billing'] },
          ]}
          columns={[
            { key: 'ticketNumber', label: 'Ticket #', render: (t) => <strong style={{ whiteSpace: 'nowrap' }}>{t.ticketNumber}</strong> },
            { key: 'subject', label: 'Subject', accessor: (t) => cleanSubject(t), render: (t) => <span style={{ fontWeight: 500, color: '#003366' }}>{cleanSubject(t)}</span> },
            {
              key: 'customerName',
              label: 'Customer',
              accessor: (t) => `${t.customerName} ${t.customerPhone || ''} ${t.customerEmail || ''}`.trim(),
              render: (t) => (
                <div>
                  <strong>{t.customerName}</strong>
                  {t.customerPhone && <div className="muted" style={{ fontSize: '0.76rem' }}>{t.customerPhone}</div>}
                  {t.customerEmail && <div className="muted" style={{ fontSize: '0.76rem' }}>{t.customerEmail}</div>}
                </div>
              ),
            },
            { key: 'issueType', label: 'Issue', accessor: (t) => t.issueType || (t.category ? t.category.charAt(0).toUpperCase() + t.category.slice(1) : 'General') },
            { key: 'priority', label: 'Priority', render: (t) => <span className={`prio-pill prio-${t.priority}`}>{t.priority}</span> },
            { key: 'status', label: 'Status', render: (t) => <span className={`st-pill st-${t.status}`}>{t.status.replace('_', ' ')}</span> },
            {
              key: 'updatedAt',
              label: 'Updated',
              sortValue: (t) => new Date(t.updatedAt).getTime(),
              accessor: (t) => new Date(t.updatedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }),
              render: (t) => <span style={{ whiteSpace: 'nowrap' }}>{new Date(t.updatedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>,
            },
            {
              key: 'open',
              label: '',
              sortable: false,
              exportable: false,
              render: (t) => (
                <button type="button" className="btn btn--sm btn--ghost" onClick={() => openTicketInTab(t)}>
                  Open
                </button>
              ),
            },
          ]}
        />
      )}

      {/* TAB VIEW 2: Instadesk 2-Section Ticket Workspace (Adjustable Sticky Left Details / Comfortable Tall Email & Reply) */}
      {activeTab !== 'LIST' && activeTicket && (
        <div ref={wsRef} className="ticket-workspace">
          {/* LEFT SECTION (Adjustable width, sticky, independently scrollable) */}
          <aside className="ws-left" style={{ width: `${leftPct}%` }}>
            {/* Customer Details */}
            <div className="ws-card">
              <h4 className="ws-sec-title">Customer details</h4>
              <div className="cust-row">
                <span className="cust-av">{initials(activeTicket.customerName)}</span>
                <div style={{ minWidth: 0 }}>
                  <div className="cust-name">{activeTicket.customerName}</div>
                  {activeTicket.customerPhone && (
                    <div style={{ fontSize: '0.8rem', color: '#003366', fontWeight: 500 }}>
                      <a href={`tel:${activeTicket.customerPhone}`} style={{ color: 'inherit', textDecoration: 'none' }}>{activeTicket.customerPhone}</a>
                    </div>
                  )}
                  {hasCustomerEmail ? (
                    <div className="cust-email">{activeTicket.customerEmail}</div>
                  ) : (
                    <div className="muted" style={{ fontSize: '0.76rem' }}>No email provided</div>
                  )}
                </div>
              </div>
              <div className="meta-grid">
                <div><span>Channel</span><strong style={{ textTransform: 'capitalize' }}>{String(activeTicket.channel || '').replace(/_/g, ' ')}</strong></div>
                <div><span>Created</span><strong>{new Date(activeTicket.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</strong></div>
                {activeTicket.slaDueAt && (
                  <div style={{ gridColumn: '1 / -1' }}><span>SLA Due</span><strong>{new Date(activeTicket.slaDueAt).toLocaleString('en-IN')}</strong></div>
                )}
              </div>
            </div>

            {/* Ticket Details, Tagging, Issue, Reason & Resolution */}
            <form onSubmit={saveTicketDetails} className="ws-card stack">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <h4 className="ws-sec-title" style={{ margin: 0 }}>Ticket details &amp; tagging</h4>
                {detailsAlreadySaved ? (
                  <span className="st-pill st-open">✓ Saved</span>
                ) : (
                  <span className="st-pill st-pending_customer">Required *</span>
                )}
              </div>
              {activeTicket.assignedTo && (
                <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
                  Assigned to: <strong style={{ color: '#003366' }}>{activeTicket.assignedTo.name}</strong> ({activeTicket.assignedTo.email})
                </div>
              )}

              <div className="two-col">
                <label className="f-field">
                  <span>Status</span>
                  <select value={detailsForm.status} onChange={(e) => setDetailsForm({ ...detailsForm, status: e.target.value })}>
                    <option value="open">Open</option>
                    <option value="pending_customer">Pending customer</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select>
                </label>

                <label className="f-field">
                  <span>Priority</span>
                  <select value={detailsForm.priority} onChange={(e) => setDetailsForm({ ...detailsForm, priority: e.target.value })}>
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </label>
              </div>

              <label className="f-field">
                <span>Category</span>
                <select value={detailsForm.category} onChange={(e) => setDetailsForm({ ...detailsForm, category: e.target.value })}>
                  <option value="general">General</option>
                  <option value="order">Order</option>
                  <option value="shipping">Shipping</option>
                  <option value="return">Return / RMA</option>
                  <option value="therapy">Therapy</option>
                  <option value="billing">Billing</option>
                </select>
              </label>

              <label className="f-field">
                <span>Issue type <strong style={{ color: '#b91c1c' }}>*</strong></span>
                <select required value={detailsForm.issueType} onChange={(e) => setDetailsForm({ ...detailsForm, issueType: e.target.value })}>
                  {ISSUE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>{opt || 'Select issue type…'}</option>
                  ))}
                </select>
              </label>

              <label className="f-field">
                <span>Reason <strong style={{ color: '#b91c1c' }}>*</strong></span>
                <input
                  required
                  placeholder="Root cause / customer reason…"
                  value={detailsForm.reason}
                  onChange={(e) => setDetailsForm({ ...detailsForm, reason: e.target.value })}
                />
              </label>

              <label className="f-field">
                <span>Resolution</span>
                <textarea
                  rows={3}
                  placeholder="How this ticket was resolved…"
                  value={detailsForm.resolution}
                  onChange={(e) => setDetailsForm({ ...detailsForm, resolution: e.target.value })}
                />
              </label>

              {/* Tagging */}
              <div className="f-field">
                <span>Tags</span>
                <div className="tag-list">
                  {detailsForm.tags.map((tg) => (
                    <span key={tg} className="tag-chip">
                      #{tg}
                      <button type="button" onClick={() => removeTag(tg)}>×</button>
                    </span>
                  ))}
                </div>
                <div className="tag-add-row">
                  <input
                    placeholder="Add tag (e.g. vip, urgent)…"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } }}
                  />
                  <button type="button" className="btn btn--sm btn--ghost" onClick={addTag}>Add</button>
                </div>
              </div>

              <button type="submit" className="btn btn--sm" disabled={busy}>
                {busy ? 'Saving…' : 'Save Ticket Details'}
              </button>
            </form>
          </aside>

          {/* Draggable vertical resizer handle */}
          <div
            className="ws-resizer"
            role="separator"
            aria-orientation="vertical"
            title="Drag to resize tagging panel"
            onMouseDown={startResize}
          />

          {/* MIDDLE / MAIN SECTION (Remaining %, independent scroll on email history + spacious rich composer) */}
          <section className="ws-main">
            <header className="ws-main-head">
              <div>
                <div className="mh-row">
                  <h3 style={{ margin: 0 }}>{cleanSubject(activeTicket)}</h3>
                  <span className={`st-pill st-${activeTicket.status}`}>{activeTicket.status.replace('_', ' ')}</span>
                </div>
                <div className="mh-sub">{activeTicket.ticketNumber} · {activeTicket.messages?.length || 0} message(s)</div>
              </div>
              <button type="button" className="btn btn--sm btn--ghost" onClick={() => fetchTicketDetail(activeTicket.id)}>
                Refresh thread
              </button>
            </header>

            {/* Independently Scrollable Conversation Thread */}
            <div ref={threadBoxRef} className="ws-thread">
              {(activeTicket.messages || []).map((m) => {
                const isStaff = m.senderType === 'staff';
                const isNote = m.senderType === 'internal_note';
                const empDisplay = m.senderName
                  ? `${m.senderName}${m.senderEmail ? ` <${m.senderEmail}>` : ''}`
                  : 'Paniquill Support';
                const senderLabel = isNote
                  ? `${empDisplay} (Internal Note)`
                  : isStaff
                    ? empDisplay
                    : `${activeTicket.customerName}${hasCustomerEmail ? ` <${activeTicket.customerEmail}>` : ''}`;
                const avText = isNote
                  ? '🔒'
                  : isStaff
                    ? initials(m.senderName || 'PQ')
                    : initials(activeTicket.customerName);
                const isHtml = /<[a-z][\s\S]*>/i.test(m.body || '');

                return (
                  <article key={m.id} className={`msg-card ${m.senderType}`}>
                    <div className="msg-head">
                      <div className="msg-author">
                        <span className={`msg-av ${m.senderType}`}>{avText}</span>
                        <div>
                          <strong>{senderLabel}</strong>
                          <div className="msg-time">
                            {new Date(m.createdAt).toLocaleString('en-IN')}
                            {isStaff && m.senderRole ? ` · Replied by ${m.senderRole}` : ''}
                          </div>
                        </div>
                      </div>
                      <span className="msg-badge">{isNote ? 'Internal Note' : isStaff ? 'Sent via Email' : 'Customer'}</span>
                    </div>
                    {isHtml ? (
                      <div className="msg-body" dangerouslySetInnerHTML={{ __html: m.body }} />
                    ) : (
                      <div className="msg-body pre-wrap">{m.body}</div>
                    )}
                  </article>
                );
              })}
            </div>

            {/* Upgraded Rich Email Composer — shown only when customer email is provided */}
            {hasCustomerEmail && (
            <div className={`composer ${composerMode === 'note' ? 'note-mode' : ''}`}>
              <div className="comp-top">
                <div className="comp-tabs">
                  <button type="button" className={composerMode === 'email' ? 'on' : ''} onClick={() => setComposerMode('email')}>
                    ✉ Reply via Email
                  </button>
                  <button type="button" className={composerMode === 'note' ? 'on' : ''} onClick={() => setComposerMode('note')}>
                    🔒 Internal Note
                  </button>
                </div>
                {composerMode === 'email' && (
                  <button type="button" className="cc-toggle" onClick={() => setShowCcBcc((v) => !v)}>
                    {showCcBcc ? 'Hide CC/BCC' : '+ CC / BCC'}
                  </button>
                )}
              </div>

              {composerMode === 'email' && (
                <div className="email-meta-bar">
                  <div className="em-row">
                    <span>From</span>
                    <select value={fromAlias} onChange={(e) => setFromAlias(e.target.value)}>
                      <option value="support">Paniquill Support &lt;support@paniquill.com&gt;</option>
                      <option value="orders">Paniquill Orders &lt;orders@paniquill.com&gt;</option>
                      <option value="therapy">Paniquill Therapy &lt;therapist@paniquill.com&gt;</option>
                    </select>
                    <span style={{ marginLeft: 10 }}>To</span>
                    <strong>{activeTicket.customerEmail}</strong>
                  </div>
                  <div className="em-row">
                    <span>Subject</span>
                    <input className="em-input" value={subjectInput} onChange={(e) => setSubjectInput(e.target.value)} />
                  </div>
                  {showCcBcc && (
                    <div className="em-row">
                      <span>CC</span>
                      <input className="em-input" placeholder="cc@example.com" value={ccInput} onChange={(e) => setCcInput(e.target.value)} />
                      <span>BCC</span>
                      <input className="em-input" placeholder="bcc@example.com" value={bccInput} onChange={(e) => setBccInput(e.target.value)} />
                    </div>
                  )}
                </div>
              )}

              {/* Rich Formatting Toolbar */}
              <div className="fmt-bar">
                <button type="button" title="Bold" onClick={() => execFmt('bold')}><b>B</b></button>
                <button type="button" title="Italic" onClick={() => execFmt('italic')}><i>I</i></button>
                <button type="button" title="Underline" onClick={() => execFmt('underline')}><u>U</u></button>
                <button type="button" title="Strikethrough" onClick={() => execFmt('strikeThrough')}><s>S</s></button>
                <span className="fmt-sep" />
                <button type="button" title="Bulleted list" onClick={() => execFmt('insertUnorderedList')}>• List</button>
                <button type="button" title="Numbered list" onClick={() => execFmt('insertOrderedList')}>1. List</button>
                <button type="button" title="Blockquote" onClick={() => execFmt('formatBlock', 'blockquote')}>❝ Quote</button>
                <button type="button" title="Insert link" onClick={insertLink}>🔗 Link</button>
                <button type="button" title="Clear formatting" onClick={() => execFmt('removeFormat')}>Tx</button>
                <span className="fmt-sep" />
                <select
                  className="macro-sel"
                  defaultValue=""
                  onChange={(e) => {
                    const m = MACROS.find((x) => x.label === e.target.value);
                    if (m && editorRef.current) { editorRef.current.focus(); editorRef.current.innerHTML = m.html; }
                    e.target.value = '';
                  }}
                >
                  <option value="" disabled>Insert macro…</option>
                  {MACROS.map((m) => <option key={m.label} value={m.label}>{m.label}</option>)}
                </select>
              </div>

              <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                className="rich-editor"
                data-placeholder={composerMode === 'note' ? 'Write an internal note visible only to staff…' : 'Write your email reply… (Ctrl+Enter to send)'}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); sendReply(); }
                }}
              />

              <div className="comp-foot">
                {composerMode === 'email' ? (
                  <label className="sig-check">
                    <input type="checkbox" checked={includeSignature} onChange={(e) => setIncludeSignature(e.target.checked)} />
                    <span>Append Paniquill signature</span>
                  </label>
                ) : (
                  <span className="muted" style={{ fontSize: '0.76rem' }}>Private note — never emailed</span>
                )}

                <div className="send-group">
                  {composerMode === 'email' && (
                    <button type="button" className="btn btn--sm btn--ghost" disabled={busy} onClick={() => sendReply('resolved')}>
                      Send &amp; Resolve
                    </button>
                  )}
                  <button type="button" className="btn btn--sm" disabled={busy} onClick={() => sendReply()}>
                    {busy ? 'Sending…' : (composerMode === 'note' ? 'Save Note' : 'Send Email')}
                  </button>
                </div>
              </div>
            </div>
            )}
          </section>
        </div>
      )}

      {/* Raise New Ticket Modal */}
      {newOpen && (
        <div className="nt-overlay" onClick={() => !creating && setNewOpen(false)}>
          <form className="nt-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleCreateTicket}>
            <div className="nt-head">
              <h3>Raise New Support Ticket</h3>
              <button type="button" className="nt-close" onClick={() => setNewOpen(false)} aria-label="Close">×</button>
            </div>

            <div className="nt-grid-3">
              <label className="f-field">
                <span>Customer name *</span>
                <input required value={newForm.customerName} onChange={(e) => setNewForm({ ...newForm, customerName: e.target.value })} placeholder="e.g. Ananya Sharma" />
              </label>
              <label className="f-field">
                <span>Contact number *</span>
                <input required type="tel" value={newForm.customerPhone} onChange={(e) => setNewForm({ ...newForm, customerPhone: e.target.value })} placeholder="e.g. +91 98765 43210" />
              </label>
              <label className="f-field">
                <span>Customer email (optional)</span>
                <input type="email" value={newForm.customerEmail} onChange={(e) => setNewForm({ ...newForm, customerEmail: e.target.value })} placeholder="Optional" />
              </label>
            </div>

            <div className="nt-grid-3">
              <label className="f-field">
                <span>Channel</span>
                <select value={newForm.channel} onChange={(e) => setNewForm({ ...newForm, channel: e.target.value })}>
                  <option value="phone">Phone</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="email">Email</option>
                  <option value="portal">Portal</option>
                </select>
              </label>
              <label className="f-field">
                <span>Category</span>
                <select value={newForm.category} onChange={(e) => setNewForm({ ...newForm, category: e.target.value })}>
                  <option value="general">General</option>
                  <option value="order">Order</option>
                  <option value="shipping">Shipping</option>
                  <option value="return">Return / RMA</option>
                  <option value="therapy">Therapy</option>
                  <option value="billing">Billing</option>
                </select>
              </label>
              <label className="f-field">
                <span>Priority</span>
                <select value={newForm.priority} onChange={(e) => setNewForm({ ...newForm, priority: e.target.value })}>
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </label>
            </div>

            <div className="nt-grid">
              <label className="f-field">
                <span>Issue type</span>
                <select value={newForm.issueType} onChange={(e) => setNewForm({ ...newForm, issueType: e.target.value })}>
                  <option value="">Select issue type…</option>
                  {ISSUE_OPTIONS.filter(Boolean).map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </label>
              <label className="f-field">
                <span>Reason</span>
                <input value={newForm.reason} onChange={(e) => setNewForm({ ...newForm, reason: e.target.value })} placeholder="Root cause / customer reason" />
              </label>
            </div>

            <label className="f-field">
              <span>Subject *</span>
              <input required value={newForm.subject} onChange={(e) => setNewForm({ ...newForm, subject: e.target.value })} placeholder="Short summary of the customer's issue" />
            </label>

            <label className="f-field">
              <span>Initial message / details *</span>
              <textarea required rows={4} value={newForm.message} onChange={(e) => setNewForm({ ...newForm, message: e.target.value })} placeholder="Describe what the customer reported…" />
            </label>

            <div className="nt-foot">
              {newForm.customerEmail.trim() ? (
                <label className="sig-check">
                  <input type="checkbox" checked={newForm.sendAckEmail} onChange={(e) => setNewForm({ ...newForm, sendAckEmail: e.target.checked })} />
                  <span>Email ticket confirmation to customer</span>
                </label>
              ) : (
                <span className="muted" style={{ fontSize: '0.76rem' }}>No email — ticket will open in thread-only view</span>
              )}
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn--sm btn--ghost" onClick={() => setNewOpen(false)} disabled={creating}>Cancel</button>
                <button type="submit" className="btn btn--sm" disabled={creating}>{creating ? 'Creating…' : 'Create Ticket'}</button>
              </div>
            </div>
          </form>
        </div>
      )}

      <style jsx>{`
        .desk-root { display: flex; flex-direction: column; gap: 12px; width: 100%; }
        .desk-top { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; border-bottom: 1px solid var(--border); padding-bottom: 8px; }
        .tab-strip { display: flex; align-items: center; gap: 6px; overflow-x: auto; flex: 1; }
        .desk-tab {
          display: inline-flex; align-items: center; gap: 8px;
          padding: 7px 14px; border-radius: 10px; border: 1px solid var(--border);
          background: #fff; color: var(--muted); font-size: 0.82rem; font-weight: 500; cursor: pointer; white-space: nowrap;
        }
        .desk-tab.active { background: #003366; color: #fff; border-color: #003366; }
        .tab-count { background: var(--peach); color: #003366; font-size: 0.7rem; font-weight: 700; padding: 1px 7px; border-radius: 999px; }
        .desk-tab.active .tab-count { background: rgba(255,255,255,0.2); color: #fff; }
        .tab-close { font-size: 0.95rem; opacity: 0.75; padding: 0 2px; }
        .tab-close:hover { opacity: 1; }

        .st-pill { display: inline-flex; align-items: center; padding: 2px 9px; border-radius: 999px; font-size: 0.72rem; font-weight: 600; text-transform: capitalize; white-space: nowrap; flex-shrink: 0; }
        .st-open { background: #dcf2e4; color: #1d6e42; }
        .st-pending_customer { background: #fbeed7; color: #9a6315; }
        .st-resolved, .st-closed { background: #e2e8f0; color: #475569; }
        .prio-pill { display: inline-flex; align-items: center; padding: 2px 9px; border-radius: 999px; font-size: 0.72rem; font-weight: 600; text-transform: capitalize; background: var(--peach); color: #003366; white-space: nowrap; flex-shrink: 0; }
        .prio-urgent, .prio-high { background: #fadbd8; color: #9b2c2c; }

        /* Percentage-based 2-Section Workspace with Adjustable Sticky Left + Spacious Thread & Editor */
        /* Middle column grows naturally (page scrolls); left panel stays sticky in view */
        .ticket-workspace {
          display: flex; gap: 0; width: 100%; align-items: flex-start;
        }
        .ws-left {
          min-width: 240px; max-width: 440px; position: sticky; top: 12px; align-self: flex-start;
          max-height: calc(100vh - 24px); overflow-y: auto; flex-shrink: 0;
          display: flex; flex-direction: column; gap: 12px; padding-right: 4px;
          scrollbar-width: none; -ms-overflow-style: none;
        }
        .ws-left::-webkit-scrollbar { display: none; }
        .ws-resizer {
          width: 10px; cursor: col-resize; flex-shrink: 0; position: relative;
        }
        .ws-resizer::after {
          content: ''; position: absolute; left: 4px; top: 12px; bottom: 12px;
          width: 2px; border-radius: 2px; background: var(--border); transition: background 0.15s;
        }
        .ws-resizer:hover::after { background: #003366; }
        .ws-resizer { align-self: stretch; }
        .ws-main {
          flex: 1; min-width: 0;
          display: flex; flex-direction: column;
          background: #fff; border: 1px solid var(--border); border-radius: 16px; overflow: hidden;
        }

        .ws-card { background: #fff; border: 1px solid var(--border); border-radius: 14px; padding: 16px; }
        .ws-sec-title { margin: 0 0 12px; font-size: 0.74rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); }
        .cust-row { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
        .cust-av { width: 36px; height: 36px; border-radius: 50%; background: var(--rose); color: #003366; display: grid; place-items: center; font-weight: 700; font-size: 0.82rem; flex-shrink: 0; }
        .cust-name { font-weight: 600; color: #003366; font-size: 0.92rem; }
        .cust-email { font-size: 0.8rem; color: var(--terracotta); word-break: break-all; }
        .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding-top: 10px; border-top: 1px solid #f2eae2; font-size: 0.78rem; }
        .meta-grid span { display: block; color: var(--muted); font-size: 0.7rem; text-transform: uppercase; }
        .meta-grid strong { color: #003366; font-weight: 500; }

        .two-col { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
        .f-field { display: flex; flex-direction: column; gap: 4px; margin: 0; min-width: 0; }
        .f-field span { font-size: 0.74rem; font-weight: 600; color: var(--muted); }
        .f-field input, .f-field select, .f-field textarea {
          border: 1px solid var(--border); border-radius: 9px; padding: 7px 10px;
          font-size: 0.82rem; color: #003366; background: #fff; min-height: 34px;
          width: 100%; min-width: 0; max-width: 100%; box-sizing: border-box;
        }
        .f-field textarea { min-height: 68px; resize: vertical; }
        .tag-list { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 4px; }
        .tag-chip { display: inline-flex; align-items: center; gap: 4px; padding: 2px 9px; border-radius: 999px; background: var(--peach); color: #003366; font-size: 0.75rem; font-weight: 500; }
        .tag-chip button { border: 0; background: none; color: #003366; cursor: pointer; font-size: 0.9rem; padding: 0; }
        .tag-add-row { display: flex; gap: 6px; width: 100%; min-width: 0; align-items: center; }
        .tag-add-row input { flex: 1 1 0%; min-width: 0; width: 0; }
        .tag-add-row :global(button) { flex-shrink: 0; padding: 5px 12px !important; }

        .ws-main-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 14px 18px; border-bottom: 1px solid var(--border); background: #fff; flex-shrink: 0; }
        .mh-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .mh-sub { font-size: 0.76rem; color: var(--muted); margin-top: 2px; }

        .ws-thread { height: 62vh; min-height: 460px; overflow-y: auto; padding: 18px 22px; display: flex; flex-direction: column; gap: 14px; background: var(--canvas); }
        .msg-card { background: #fff; border: 1px solid var(--border); border-radius: 14px; padding: 16px 20px; }
        .msg-card.staff { border-left: 3px solid #003366; }
        .msg-card.internal_note { background: #fefce8; border-color: #fde047; border-left: 3px solid #ca8a04; }
        .msg-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; margin-bottom: 8px; }
        .msg-author { display: flex; align-items: center; gap: 10px; font-size: 0.82rem; color: #003366; }
        .msg-av { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; font-size: 0.72rem; font-weight: 700; flex-shrink: 0; background: var(--rose); color: #003366; }
        .msg-av.staff { background: #003366; color: #fff; }
        .msg-time { font-size: 0.72rem; color: var(--muted); }
        .msg-badge { font-size: 0.7rem; font-weight: 600; color: var(--muted); background: var(--peach); padding: 2px 8px; border-radius: 999px; }
        .msg-body { font-size: 0.85rem; color: var(--ink); line-height: 1.55; }
        .msg-body.pre-wrap { white-space: pre-wrap; }

        .composer { border-top: 1px solid var(--border); background: #fff; flex-shrink: 0; display: flex; flex-direction: column; }
        .composer.note-mode { background: #fefce8; }
        .comp-top { display: flex; justify-content: space-between; align-items: center; padding: 4px 14px 0; border-bottom: 1px solid #f2eae2; flex-shrink: 0; }
        .comp-tabs { display: flex; gap: 4px; }
        .comp-tabs button { border: 0; background: transparent; padding: 6px 12px; font-size: 0.78rem; font-weight: 600; color: var(--muted); cursor: pointer; border-bottom: 2px solid transparent; }
        .comp-tabs button.on { color: #003366; border-bottom-color: #003366; }
        .cc-toggle { border: 0; background: none; color: var(--terracotta); font-size: 0.75rem; font-weight: 500; cursor: pointer; }

        .email-meta-bar { display: flex; flex-direction: column; gap: 5px; padding: 6px 14px; background: #fdfaf7; border-bottom: 1px solid #f2eae2; font-size: 0.75rem; flex-shrink: 0; }
        .em-row { display: flex; align-items: center; gap: 8px; flex-wrap: nowrap; min-width: 0; }
        .em-row span { color: var(--muted); min-width: 44px; font-weight: 500; flex-shrink: 0; }
        .em-row strong { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 240px; }
        .em-row select, .em-input { height: 27px; min-height: 27px; padding: 0 8px; border: 1px solid var(--border); border-radius: 7px; background: #fff; color: #003366; font-size: 0.76rem; min-width: 0; }
        .em-row select { flex: 1; max-width: 300px; }
        .em-input { flex: 1; min-width: 120px; }

        .fmt-bar { display: flex; align-items: center; gap: 2px; padding: 5px 12px; border-bottom: 1px solid #f2eae2; flex-wrap: wrap; flex-shrink: 0; }
        .fmt-bar button { border: 1px solid transparent; background: transparent; border-radius: 6px; padding: 2px 7px; font-size: 0.76rem; color: #003366; cursor: pointer; }
        .fmt-bar button:hover { background: var(--peach); border-color: var(--border); }
        .fmt-sep { width: 1px; height: 15px; background: var(--border); margin: 0 3px; }
        .macro-sel { height: 26px; min-height: 26px; padding: 0 8px; border-radius: 7px; border: 1px solid var(--border); font-size: 0.75rem; color: #003366; background: #fff; margin-left: auto; }

        .rich-editor { min-height: 240px; max-height: 480px; overflow-y: auto; resize: vertical; padding: 14px 18px; font-size: 0.9rem; line-height: 1.6; color: var(--ink); outline: none; }
        .rich-editor:empty:before { content: attr(data-placeholder); color: #94a3b8; pointer-events: none; }
        .comp-foot { background: inherit; display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 8px 14px; border-top: 1px solid #f2eae2; flex-wrap: wrap; flex-shrink: 0; }
        .sig-check { display: inline-flex; align-items: center; gap: 6px; font-size: 0.76rem; color: var(--muted); cursor: pointer; margin: 0; }
        .send-group { display: flex; gap: 8px; }

        @media (max-width: 1023px) {
          .ticket-workspace { flex-direction: column; height: auto; min-height: 0; }
          .ws-left, .ws-main { width: 100% !important; max-width: none; position: static; height: auto; overflow: visible; }
          .ws-resizer { display: none; }
          .ws-thread { max-height: 480px; }
        }

        .nt-overlay {
          position: fixed; inset: 0; z-index: 900; background: rgba(0, 24, 51, 0.42);
          backdrop-filter: blur(2px); display: grid; place-items: center; padding: 18px;
        }
        .nt-modal {
          width: min(620px, 100%); max-height: 92vh; overflow-y: auto;
          background: #fff; border: 1px solid var(--border); border-radius: 16px;
          padding: 20px 22px; display: flex; flex-direction: column; gap: 12px;
          box-shadow: 0 24px 60px rgba(0, 30, 66, 0.22);
        }
        .nt-head { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #f2eae2; padding-bottom: 10px; }
        .nt-head h3 { margin: 0; font-size: 1rem; color: #003366; }
        .nt-close { border: 0; background: none; font-size: 1.35rem; color: var(--muted); cursor: pointer; padding: 2px 6px; border-radius: 8px; }
        .nt-close:hover { background: var(--peach); color: #003366; }
        .nt-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
        .nt-grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
        .nt-foot { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; border-top: 1px solid #f2eae2; padding-top: 12px; margin-top: 4px; }
        @media (max-width: 640px) { .nt-grid, .nt-grid-3 { grid-template-columns: 1fr; } }
      `}</style>
    </div>
  );
}
