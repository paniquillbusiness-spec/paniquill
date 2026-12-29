'use client';
import { useState, useEffect } from 'react';
import { useAdminAuth } from '../../lib/auth';
import { parseApiError } from '../../lib/apiError';
import DataTable from '../../components/DataTable';

const BLANK_THERAPIST = {
  name: '',
  slug: '',
  email: '',
  phone: '',
  designation: '',
  gender: '',
  city: '',
  photoUrl: '',
  credentials: '',
  qualifications: '',
  yearsExperience: '',
  licensingBody: '',
  licenseNumber: '',
  licenseDocUrl: '',
  agreementDocUrl: '',
  agreementSignedAt: '',
  expertise: '',
  languages: '',
  sessionMode: '',
  feeRupees: '',
  sessionMinutes: '',
  shortBio: '',
  fullBio: '',
  meetingLink: '',
  bankName: '',
  bankAccountNo: '',
  bankIfsc: '',
  panNumber: '',
  commissionPct: '20',
  discoveryEnabled: true,
  showPrice: false,
  active: true,
  createPortalAccount: true,
};

const STEPS = [
  { id: 1, label: '1. Basic & Contact' },
  { id: 2, label: '2. License & Agreements' },
  { id: 3, label: '3. Practice & Payouts' },
  { id: 4, label: '4. Re-Verify & Submit' },
];

export default function AdminTherapistsPage() {
  const { token } = useAdminAuth();
  const [therapists, setTherapists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // null | 'new' | therapistId
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(BLANK_THERAPIST);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState('');
  const [onboardResult, setOnboardResult] = useState(null); // { name, portalAccount, emailStatus }

  useEffect(() => {
    if (token) fetchTherapists();
  }, [token]);

  async function fetchTherapists() {
    try {
      setLoading(true);
      setError('');
      const res = await fetch('/api/therapists/admin/all', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to load therapists'));
      const data = await res.json();
      setTherapists(Array.isArray(data) ? data : (data.items || []));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function openCreate() {
    setEditing('new');
    setStep(1);
    setForm({ ...BLANK_THERAPIST });
    setOnboardResult(null);
    setError('');
  }

  function openEdit(t) {
    setEditing(t.id);
    setStep(1);
    setOnboardResult(null);
    setError('');
    setForm({
      name: t.name || '',
      slug: t.slug || '',
      email: t.email || '',
      phone: t.phone || '',
      designation: t.designation || '',
      gender: t.gender || '',
      city: t.city || '',
      photoUrl: t.photoUrl || '',
      credentials: t.credentials || '',
      qualifications: t.qualifications || '',
      yearsExperience: t.yearsExperience != null ? String(t.yearsExperience) : '',
      licensingBody: t.licensingBody || '',
      licenseNumber: t.licenseNumber || '',
      licenseDocUrl: t.licenseDocUrl || '',
      agreementDocUrl: t.agreementDocUrl || '',
      agreementSignedAt: t.agreementSignedAt ? String(t.agreementSignedAt).slice(0, 10) : '',
      expertise: Array.isArray(t.expertise) ? t.expertise.join(', ') : '',
      languages: Array.isArray(t.languages) ? t.languages.join(', ') : '',
      sessionMode: t.sessionMode || '',
      feeRupees: t.feePaise != null ? String(t.feePaise / 100) : '',
      sessionMinutes: t.sessionMinutes != null ? String(t.sessionMinutes) : '',
      shortBio: t.shortBio || '',
      fullBio: t.fullBio || '',
      meetingLink: t.meetingLink || '',
      bankName: t.bankName || '',
      bankAccountNo: t.bankAccountNo || '',
      bankIfsc: t.bankIfsc || '',
      panNumber: t.panNumber || '',
      commissionPct: t.commissionPct != null ? String(t.commissionPct) : '20',
      discoveryEnabled: Boolean(t.discoveryEnabled),
      showPrice: Boolean(t.showPrice),
      active: Boolean(t.active),
      createPortalAccount: !t.userId,
    });
  }

  async function uploadDoc(file, fieldKey) {
    if (!file) return;
    setUploadingField(fieldKey);
    setError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/uploads', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      if (!res.ok) throw new Error(await parseApiError(res, `Failed to upload ${file.name}`));
      const data = await res.json();
      if (data.url) setForm((prev) => ({ ...prev, [fieldKey]: data.url }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingField('');
    }
  }

  function goToStep(nextStep) {
    if (nextStep > 1 && !form.name.trim()) {
      setError('Please enter the Therapist Full Name before continuing.');
      return;
    }
    setError('');
    setStep(nextStep);
  }

  async function handleSubmit() {
    if (!form.name.trim()) {
      setError('Therapist Full Name is required.');
      setStep(1);
      return;
    }
    setSaving(true);
    setError('');

    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim() || undefined,
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      designation: form.designation.trim() || null,
      gender: form.gender.trim() || null,
      city: form.city.trim() || null,
      photoUrl: form.photoUrl.trim() || null,
      credentials: form.credentials.trim(),
      qualifications: form.qualifications.trim(),
      yearsExperience: form.yearsExperience !== '' ? parseInt(form.yearsExperience, 10) : null,
      licensingBody: form.licensingBody.trim() || null,
      licenseNumber: form.licenseNumber.trim() || null,
      licenseDocUrl: form.licenseDocUrl.trim() || null,
      agreementDocUrl: form.agreementDocUrl.trim() || null,
      agreementSignedAt: form.agreementSignedAt || null,
      expertise: form.expertise.split(',').map((s) => s.trim()).filter(Boolean),
      languages: form.languages.split(',').map((s) => s.trim()).filter(Boolean),
      sessionMode: form.sessionMode || '',
      feePaise: form.feeRupees !== '' ? Math.round(parseFloat(form.feeRupees) * 100) : null,
      sessionMinutes: form.sessionMinutes !== '' ? parseInt(form.sessionMinutes, 10) : null,
      shortBio: form.shortBio.trim(),
      fullBio: form.fullBio.trim(),
      meetingLink: form.meetingLink.trim() || null,
      bankName: form.bankName.trim() || null,
      bankAccountNo: form.bankAccountNo.trim() || null,
      bankIfsc: form.bankIfsc.trim().toUpperCase() || null,
      panNumber: form.panNumber.trim().toUpperCase() || null,
      commissionPct: form.commissionPct !== '' ? parseInt(form.commissionPct, 10) : 20,
      discoveryEnabled: form.discoveryEnabled,
      showPrice: Boolean(form.showPrice),
      active: form.active,
      createPortalAccount: editing === 'new' ? form.createPortalAccount : false,
    };

    try {
      const isNew = editing === 'new';
      const res = await fetch(isNew ? '/api/therapists' : `/api/therapists/${editing}`, {
        method: isNew ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to save therapist'));
      const saved = await res.json();

      setEditing(null);
      await fetchTherapists();

      if (isNew) {
        setOnboardResult({
          name: saved.name,
          feePaise: saved.feePaise,
          sessionMinutes: saved.sessionMinutes,
          sessionMode: saved.sessionMode,
          active: saved.active,
          portalAccount: saved.portalAccount || null,
          emailStatus: saved.emailStatus || { sent: false, queued: false, to: null, error: 'No email provided' },
        });
      } else {
        setOnboardResult({
          name: saved.name,
          updatedOnly: true,
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function sendPortalInvite(t) {
    const email = window.prompt(`Enter login email for ${t.name} to create/reset Therapist Portal access and send welcome email:`, t.email || '');
    if (!email || !email.trim()) return;
    setError('');
    try {
      const res = await fetch(`/api/therapists/admin/${t.id}/account`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to send portal invite'));
      const data = await res.json();
      await fetchTherapists();
      setOnboardResult({
        name: t.name,
        inviteOnly: true,
        portalAccount: { email: data.email, tempPassword: data.tempPassword },
        emailStatus: data.emailStatus || { sent: true, to: data.email },
      });
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(t) {
    if (!confirm(`Delete therapist "${t.name}"? This cannot be undone.`)) return;
    setError('');
    try {
      const res = await fetch(`/api/therapists/${t.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to delete therapist'));
      await fetchTherapists();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="admin-page">
      <div className="adm-head">
        <div>
          <h2>Therapists &amp; Clinical Onboarding</h2>
          <p className="muted">Onboard licensed clinicians with qualifications, agreements, payouts, and automated Therapist Portal access.</p>
        </div>
        {!editing && (
          <button type="button" className="btn btn--sm" onClick={openCreate}>
            + Onboard Therapist
          </button>
        )}
      </div>

      {error && <div className="alert-error" role="alert" style={{ marginBottom: 14 }}><span>{error}</span></div>}

      {/* Post-Submit Onboarding & Email Delivery Status Card */}
      {onboardResult && !editing && (
        <div className="onboard-card" style={{ marginBottom: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
            <div>
              <h3 style={{ margin: '0 0 4px', color: '#003366' }}>
                {onboardResult.updatedOnly
                  ? `✓ Updated ${onboardResult.name}`
                  : onboardResult.inviteOnly
                    ? `✓ Portal Login Reset for ${onboardResult.name}`
                    : `✓ ${onboardResult.name} Onboarded Successfully`}
              </h3>
              {!onboardResult.updatedOnly && onboardResult.emailStatus && (
                <div className={`mail-status ${onboardResult.emailStatus.sent ? 'sent' : onboardResult.emailStatus.queued ? 'queued' : 'failed'}`}>
                  {onboardResult.emailStatus.sent
                    ? `✉ Welcome & confidential credentials email SENT to ${onboardResult.emailStatus.to}`
                    : onboardResult.emailStatus.queued
                      ? `⏳ ${onboardResult.emailStatus.error}`
                      : `⚠ Welcome email NOT sent: ${onboardResult.emailStatus.error || 'Email not provided'}`}
                </div>
              )}
              {!onboardResult.updatedOnly && !onboardResult.inviteOnly && (
                <div className="muted small" style={{ marginTop: 6 }}>
                  Profile saved · {onboardResult.feePaise ? `₹${(onboardResult.feePaise / 100).toFixed(0)}` : 'No fee set'} · {onboardResult.sessionMinutes || 50}m · {onboardResult.sessionMode || 'Online'} · {onboardResult.active ? 'Active' : 'Draft'}
                </div>
              )}
            </div>
            <button type="button" className="btn btn--sm btn--ghost" onClick={() => setOnboardResult(null)}>Dismiss</button>
          </div>

          {onboardResult.portalAccount && (
            <div className="cred-box">
              <div><span>Portal URL</span><strong>{`${(process.env.NEXT_PUBLIC_THERAPIST_URL || 'https://therapist.paniquill.com').replace(/\/$/, '')}/login`}</strong></div>
              <div><span>Login Email</span><strong>{onboardResult.portalAccount.email}</strong></div>
              <div>
                <span>Temporary Password (first-login reset required)</span>
                <code className="pwd-chip">{onboardResult.portalAccount.tempPassword}</code>
              </div>
            </div>
          )}
        </div>
      )}

      {editing ? (
        <div className="card card--white stack" style={{ maxWidth: 980, padding: 26, margin: '0 auto 40px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <button type="button" className="back" onClick={() => setEditing(null)}>← Back to therapists list</button>
            <span className="muted small">Only <strong>Full Name</strong> is mandatory — all other fields are optional and can be updated anytime.</span>
          </div>

          <h3 style={{ margin: '4px 0 0' }}>{editing === 'new' ? 'Onboard New Therapist' : `Edit Therapist — ${form.name}`}</h3>

          {/* Stepper Bar */}
          <div className="stepper">
            {STEPS.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`step-btn ${step === s.id ? 'active' : step > s.id ? 'done' : ''}`}
                onClick={() => goToStep(s.id)}
              >
                {s.label}
              </button>
            ))}
          </div>

          {/* STEP 1: Basic & Contact */}
          {step === 1 && (
            <div className="stack">
              <div className="grid grid--3">
                <label className="field">
                  <span>Full Name *</span>
                  <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Dr. Kavya Nair" />
                </label>
                <label className="field">
                  <span>Login &amp; Onboarding Email</span>
                  <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="kavya@paniquill.com" />
                </label>
                <label className="field">
                  <span>Contact Phone</span>
                  <input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 98765 43210" />
                </label>
              </div>

              <div className="grid grid--3">
                <label className="field">
                  <span>Designation</span>
                  <input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} placeholder="e.g. Senior Clinical Psychologist" />
                </label>
                <label className="field">
                  <span>Gender</span>
                  <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                    <option value="">Select (optional)…</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Non-binary">Non-binary</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </label>
                <label className="field">
                  <span>City / Location</span>
                  <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="e.g. Bengaluru" />
                </label>
              </div>

              <div className="grid grid--2">
                <label className="field">
                  <span>URL Slug (auto-generated if blank)</span>
                  <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="dr-kavya-nair" />
                </label>
                <label className="field">
                  <span>Profile Photo (upload or paste link)</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input style={{ flex: 1 }} value={form.photoUrl} onChange={(e) => setForm({ ...form, photoUrl: e.target.value })} placeholder="/images/… or upload" />
                    <label className="btn btn--sm btn--ghost" style={{ cursor: 'pointer', margin: 0 }}>
                      {uploadingField === 'photoUrl' ? '…' : '↑ Upload'}
                      <input type="file" accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }} onChange={(e) => { uploadDoc(e.target.files?.[0], 'photoUrl'); e.target.value = ''; }} />
                    </label>
                  </div>
                </label>
              </div>
            </div>
          )}

          {/* STEP 2: Qualifications, License & Agreements */}
          {step === 2 && (
            <div className="stack">
              <div className="grid grid--3">
                <label className="field">
                  <span>Short Credentials</span>
                  <input value={form.credentials} onChange={(e) => setForm({ ...form, credentials: e.target.value })} placeholder="e.g. Clinical Psychologist, M.Phil" />
                </label>
                <label className="field">
                  <span>Years of Experience</span>
                  <input type="number" min="0" value={form.yearsExperience} onChange={(e) => setForm({ ...form, yearsExperience: e.target.value })} placeholder="8" />
                </label>
                <label className="field">
                  <span>Agreement Signed Date</span>
                  <input type="date" value={form.agreementSignedAt} onChange={(e) => setForm({ ...form, agreementSignedAt: e.target.value })} />
                </label>
              </div>

              <label className="field">
                <span>Detailed Qualifications &amp; Certifications</span>
                <textarea rows={3} value={form.qualifications} onChange={(e) => setForm({ ...form, qualifications: e.target.value })} placeholder="M.Phil Clinical Psychology (NIMHANS), Certified CBT & Somatic Practitioner…" />
              </label>

              <div className="grid grid--2">
                <label className="field">
                  <span>Licensing / Regulatory Body</span>
                  <input value={form.licensingBody} onChange={(e) => setForm({ ...form, licensingBody: e.target.value })} placeholder="e.g. Rehabilitation Council of India (RCI)" />
                </label>
                <label className="field">
                  <span>License / Registration Number</span>
                  <input value={form.licenseNumber} onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })} placeholder="e.g. RCI-A12345" />
                </label>
              </div>

              <div className="grid grid--2">
                <label className="field">
                  <span>License Document (PDF / Image)</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input style={{ flex: 1 }} value={form.licenseDocUrl} onChange={(e) => setForm({ ...form, licenseDocUrl: e.target.value })} placeholder="Upload PDF/image or paste link" />
                    <label className="btn btn--sm btn--ghost" style={{ cursor: 'pointer', margin: 0 }}>
                      {uploadingField === 'licenseDocUrl' ? '…' : '↑ Upload'}
                      <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" style={{ display: 'none' }} onChange={(e) => { uploadDoc(e.target.files?.[0], 'licenseDocUrl'); e.target.value = ''; }} />
                    </label>
                  </div>
                </label>
                <label className="field">
                  <span>Signed Agreement Document (PDF / Image)</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input style={{ flex: 1 }} value={form.agreementDocUrl} onChange={(e) => setForm({ ...form, agreementDocUrl: e.target.value })} placeholder="Upload signed agreement or paste link" />
                    <label className="btn btn--sm btn--ghost" style={{ cursor: 'pointer', margin: 0 }}>
                      {uploadingField === 'agreementDocUrl' ? '…' : '↑ Upload'}
                      <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" style={{ display: 'none' }} onChange={(e) => { uploadDoc(e.target.files?.[0], 'agreementDocUrl'); e.target.value = ''; }} />
                    </label>
                  </div>
                </label>
              </div>
            </div>
          )}

          {/* STEP 3: Clinical Practice, Bio & Payouts */}
          {step === 3 && (
            <div className="stack">
              <div className="grid grid--3">
                <label className="field">
                  <span>Expertise (comma separated)</span>
                  <input value={form.expertise} onChange={(e) => setForm({ ...form, expertise: e.target.value })} placeholder="Anxiety, Stress, CBT, Trauma" />
                </label>
                <label className="field">
                  <span>Languages (comma separated)</span>
                  <input value={form.languages} onChange={(e) => setForm({ ...form, languages: e.target.value })} placeholder="English, Hindi, Kannada" />
                </label>
                <label className="field">
                  <span>Session Mode</span>
                  <select value={form.sessionMode} onChange={(e) => setForm({ ...form, sessionMode: e.target.value })}>
                    <option value="">Select mode (optional)</option>
                    <option value="Online">Online (Video)</option>
                    <option value="In-Person">In-Person</option>
                    <option value="Hybrid">Hybrid</option>
                  </select>
                </label>
              </div>

              <div className="grid grid--3">
                <label className="field">
                  <span>Session Fee (₹)</span>
                  <input type="number" min="0" value={form.feeRupees} onChange={(e) => setForm({ ...form, feeRupees: e.target.value })} placeholder="1500" />
                </label>
                <label className="field">
                  <span>Session Duration (minutes)</span>
                  <input type="number" min="15" value={form.sessionMinutes} onChange={(e) => setForm({ ...form, sessionMinutes: e.target.value })} placeholder="50" />
                </label>
                <label className="field">
                  <span>Default Video Meeting Link</span>
                  <input value={form.meetingLink} onChange={(e) => setForm({ ...form, meetingLink: e.target.value })} placeholder="https://meet.google.com/…" />
                </label>
              </div>

              <div className="grid grid--2">
                <label className="field">
                  <span>Short Bio (card preview)</span>
                  <textarea rows={3} value={form.shortBio} onChange={(e) => setForm({ ...form, shortBio: e.target.value })} placeholder="1–2 sentences shown on therapist directory cards" />
                </label>
                <label className="field">
                  <span>Full Clinical Bio</span>
                  <textarea rows={3} value={form.fullBio} onChange={(e) => setForm({ ...form, fullBio: e.target.value })} placeholder="Therapeutic approach, philosophy, and clinical background" />
                </label>
              </div>

              <h4 style={{ margin: '8px 0 0', color: '#003366' }}>Bank &amp; Payout Details (Optional)</h4>
              <div className="grid grid--4">
                <label className="field">
                  <span>Bank Name</span>
                  <input value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} placeholder="HDFC Bank" />
                </label>
                <label className="field">
                  <span>Account Number</span>
                  <input value={form.bankAccountNo} onChange={(e) => setForm({ ...form, bankAccountNo: e.target.value })} placeholder="Account no." />
                </label>
                <label className="field">
                  <span>IFSC Code</span>
                  <input value={form.bankIfsc} onChange={(e) => setForm({ ...form, bankIfsc: e.target.value.toUpperCase() })} placeholder="HDFC0001234" />
                </label>
                <label className="field">
                  <span>PAN / Commission (%)</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input style={{ flex: 1 }} value={form.panNumber} onChange={(e) => setForm({ ...form, panNumber: e.target.value.toUpperCase() })} placeholder="PAN" />
                    <input style={{ width: 68 }} type="number" min="0" max="100" value={form.commissionPct} onChange={(e) => setForm({ ...form, commissionPct: e.target.value })} title="Platform commission %" />
                  </div>
                </label>
              </div>

              <div className="row" style={{ gap: 20, flexWrap: 'wrap', marginTop: 4 }}>
                <label className="check">
                  <input type="checkbox" checked={form.discoveryEnabled} onChange={(e) => setForm({ ...form, discoveryEnabled: e.target.checked })} />
                  <span>Enable 15-min Discovery Call</span>
                </label>
                <label className="check">
                  <input type="checkbox" checked={Boolean(form.showPrice)} onChange={(e) => setForm({ ...form, showPrice: e.target.checked })} />
                  <span>Show Session Price on Public Website</span>
                </label>
                <label className="check">
                  <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
                  <span>Active &amp; Visible on Storefront</span>
                </label>
                {editing === 'new' && (
                  <label className="check">
                    <input type="checkbox" checked={form.createPortalAccount} onChange={(e) => setForm({ ...form, createPortalAccount: e.target.checked })} />
                    <span><strong>Auto-create Therapist Portal login &amp; send Welcome Email</strong></span>
                  </label>
                )}
              </div>
            </div>
          )}

          {/* STEP 4: Re-Verify Complete Details Before Submitting */}
          {step === 4 && (
            <div className="stack">
              <div className="review-banner">
                Please re-verify all therapist details below before submitting.
                {editing === 'new' && form.email && form.createPortalAccount && (
                  <> A confidential Therapist Portal login and Paniquill welcome email will be sent to <strong>{form.email}</strong>.</>
                )}
              </div>

              <div className="review-card">
                <div className="review-head">
                  <h4>1. Basic &amp; Contact Details</h4>
                  <button type="button" className="btn btn--sm btn--ghost" onClick={() => setStep(1)}>Edit Step 1</button>
                </div>
                <div className="rv-grid">
                  <div><span>Full Name</span><strong>{form.name || '—'}</strong></div>
                  <div><span>Login Email</span><strong>{form.email || 'Not provided (no email will be sent)'}</strong></div>
                  <div><span>Phone</span><strong>{form.phone || '—'}</strong></div>
                  <div><span>Designation</span><strong>{form.designation || '—'}</strong></div>
                  <div><span>Gender / City</span><strong>{[form.gender, form.city].filter(Boolean).join(' · ') || '—'}</strong></div>
                  <div><span>Photo</span><strong>{form.photoUrl ? 'Uploaded / Linked ✓' : '—'}</strong></div>
                </div>
              </div>

              <div className="review-card">
                <div className="review-head">
                  <h4>2. Qualifications, License &amp; Agreements</h4>
                  <button type="button" className="btn btn--sm btn--ghost" onClick={() => setStep(2)}>Edit Step 2</button>
                </div>
                <div className="rv-grid">
                  <div><span>Credentials</span><strong>{form.credentials || '—'}</strong></div>
                  <div><span>Experience</span><strong>{form.yearsExperience ? `${form.yearsExperience} years` : '—'}</strong></div>
                  <div><span>Licensing Body</span><strong>{form.licensingBody || '—'}</strong></div>
                  <div><span>License Number</span><strong>{form.licenseNumber || '—'}</strong></div>
                  <div><span>License Document</span><strong>{form.licenseDocUrl ? <a href={form.licenseDocUrl} target="_blank" rel="noreferrer">View Document ↗</a> : '—'}</strong></div>
                  <div><span>Signed Agreement</span><strong>{form.agreementDocUrl ? <a href={form.agreementDocUrl} target="_blank" rel="noreferrer">View Agreement ↗</a> : '—'}{form.agreementSignedAt ? ` (${form.agreementSignedAt})` : ''}</strong></div>
                  <div style={{ gridColumn: '1 / -1' }}><span>Qualifications</span><strong>{form.qualifications || '—'}</strong></div>
                </div>
              </div>

              <div className="review-card">
                <div className="review-head">
                  <h4>3. Clinical Practice &amp; Payouts</h4>
                  <button type="button" className="btn btn--sm btn--ghost" onClick={() => setStep(3)}>Edit Step 3</button>
                </div>
                <div className="rv-grid">
                  <div><span>Expertise</span><strong>{form.expertise || '—'}</strong></div>
                  <div><span>Languages</span><strong>{form.languages || '—'}</strong></div>
                  <div><span>Session Fee &amp; Mode</span><strong>{form.feeRupees ? `₹${form.feeRupees}` : '—'}{form.sessionMinutes ? ` · ${form.sessionMinutes}m` : ''}{form.sessionMode ? ` · ${form.sessionMode}` : ''}</strong></div>
                  <div><span>Bank / IFSC</span><strong>{[form.bankName, form.bankIfsc].filter(Boolean).join(' · ') || '—'}</strong></div>
                  <div><span>PAN / Commission</span><strong>{form.panNumber || '—'} · {form.commissionPct || 20}%</strong></div>
                  <div><span>Status</span><strong>{form.active ? 'Active' : 'Draft'} · {form.discoveryEnabled ? 'Discovery On' : 'Discovery Off'} · {form.showPrice ? 'Price Visible' : 'Price Hidden'}</strong></div>
                </div>
              </div>
            </div>
          )}

          {/* Live Submit Status Banner */}
          {saving && (
            <div className="submit-status" role="status" aria-live="polite">
              <span className="submit-dot" />
              <span>
                {editing === 'new'
                  ? 'Creating therapist profile, provisioning portal login, and sending welcome email… please wait.'
                  : 'Saving therapist profile updates… please wait.'}
              </span>
            </div>
          )}

          {/* Wizard Navigation Footer */}
          <div className="wiz-foot">
            <button type="button" className="btn btn--ghost" onClick={() => (step === 1 ? setEditing(null) : setStep(step - 1))} disabled={saving}>
              {step === 1 ? 'Cancel' : '← Previous'}
            </button>
            {step < 4 ? (
              <button type="button" className="btn" onClick={() => goToStep(step + 1)}>
                {step === 3 ? 'Review Complete Details →' : 'Next Step →'}
              </button>
            ) : (
              <button type="button" className="btn" onClick={handleSubmit} disabled={saving}>
                {saving ? 'Submitting & Sending Email…' : editing === 'new' ? 'Confirm & Onboard Therapist' : 'Confirm & Save Changes'}
              </button>
            )}
          </div>
        </div>
      ) : (
        <DataTable
          title="Therapists Directory"
          rows={therapists}
          loading={loading}
          exportFilename="paniquill-therapists"
          searchPlaceholder="Search therapist name, designation, email, license…"
          emptyText='No therapists yet. Click "+ Onboard Therapist" to add one.'
          filters={[
            { key: 'active', label: 'Status', accessor: (t) => (t.active ? 'Active' : 'Draft'), options: ['Active', 'Draft'] },
            { key: 'portal', label: 'Portal Access', accessor: (t) => (t.userId ? 'Linked' : 'No Login'), options: ['Linked', 'No Login'] },
          ]}
          columns={[
            {
              key: 'name',
              label: 'Therapist',
              accessor: (t) => `${t.name} ${t.designation || ''} ${t.email || ''} ${t.licenseNumber || ''}`,
              render: (t) => (
                <div>
                  <strong style={{ color: '#003366' }}>{t.name}</strong>
                  <div className="muted small">{t.designation || t.credentials || 'Clinical Therapist'}</div>
                  {t.email && <div className="muted" style={{ fontSize: '0.73rem' }}>{t.email}</div>}
                </div>
              ),
            },
            {
              key: 'licenseNumber',
              label: 'License / Agreement',
              accessor: (t) => `${t.licensingBody || ''} ${t.licenseNumber || ''}`,
              render: (t) => (
                <div style={{ fontSize: '0.78rem' }}>
                  <div>{t.licenseNumber || '—'}</div>
                  <div className="muted" style={{ fontSize: '0.72rem' }}>
                    {t.agreementDocUrl ? 'Agreement ✓' : 'No agreement'}
                  </div>
                </div>
              ),
            },
            {
              key: 'feePaise',
              label: 'Fee',
              sortValue: (t) => t.feePaise || 0,
              accessor: (t) => (t.feePaise ? `₹${(t.feePaise / 100).toFixed(0)} (${t.showPrice ? 'Visible' : 'Hidden'})` : '—'),
              render: (t) => (
                <div style={{ fontSize: '0.8rem' }}>
                  <div>{t.feePaise ? `₹${(t.feePaise / 100).toFixed(0)}` : '—'}</div>
                  <div className="muted" style={{ fontSize: '0.7rem' }}>
                    {t.showPrice ? 'Price Visible' : 'Price Hidden'}
                  </div>
                </div>
              ),
            },
            {
              key: 'portal',
              label: 'Portal Login',
              accessor: (t) => (t.userId ? 'Linked' : 'Not Created'),
              render: (t) => (
                <span className={`badge ${t.userId ? 'badge--ok' : 'badge--warn'}`}>
                  {t.userId ? 'Active Login' : 'No Login'}
                </span>
              ),
            },
            {
              key: 'active',
              label: 'Status',
              accessor: (t) => (t.active ? 'Active' : 'Draft'),
              render: (t) => <span className={`badge ${t.active ? 'badge--ok' : 'badge--err'}`}>{t.active ? 'Active' : 'Draft'}</span>,
            },
            {
              key: 'actions',
              label: 'Actions',
              sortable: false,
              exportable: false,
              render: (t) => (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn--sm btn--ghost" onClick={() => openEdit(t)}>Edit</button>
                  <button type="button" className="btn btn--sm btn--ghost" onClick={() => sendPortalInvite(t)}>
                    {t.userId ? 'Resend Login' : 'Create Login'}
                  </button>
                  <button type="button" className="btn btn--sm btn--danger" onClick={() => handleDelete(t)}>Delete</button>
                </div>
              ),
            },
          ]}
        />
      )}

      <style jsx>{`
        .stepper { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
        .step-btn {
          border: 1px solid var(--border); background: var(--canvas); color: var(--muted);
          padding: 10px 12px; border-radius: 10px; font-size: 0.8rem; font-weight: 600; cursor: pointer; text-align: left;
        }
        .step-btn.active { background: #003366; color: #fff; border-color: #003366; }
        .step-btn.done { background: #dcf2e4; color: #1d6e42; border-color: #b7e4c7; }
        .wiz-foot { display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--border); padding-top: 14px; margin-top: 8px; }
        .review-banner { background: #f5ece5; color: #003366; padding: 12px 16px; border-radius: 10px; font-size: 0.86rem; }
        .review-card { background: var(--canvas); border: 1px solid var(--border); border-radius: 12px; padding: 14px 16px; }
        .review-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
        .review-head h4 { margin: 0; font-size: 0.86rem; color: #003366; }
        .rv-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; font-size: 0.82rem; }
        .rv-grid span { display: block; font-size: 0.7rem; text-transform: uppercase; color: var(--muted); }
        .rv-grid strong { color: #003366; font-weight: 500; word-break: break-word; }
        .onboard-card { background: #fff; border: 1px solid #b7e4c7; border-left: 4px solid #1d6e42; border-radius: 14px; padding: 18px 20px; display: flex; flex-direction: column; gap: 12px; }
        .mail-status { font-size: 0.85rem; font-weight: 600; padding: 6px 12px; border-radius: 8px; display: inline-block; margin-top: 4px; }
        .mail-status.sent { background: #dcf2e4; color: #1d6e42; }
        .mail-status.queued { background: #fef3c7; color: #92400e; }
        .mail-status.failed { background: #fdecea; color: #b91c1c; }
        .submit-status { display: flex; align-items: center; gap: 10px; background: #eef4fb; border: 1px solid #bfdbfe; color: #003366; padding: 11px 14px; border-radius: 10px; font-size: 0.85rem; font-weight: 500; }
        .submit-dot { width: 10px; height: 10px; border-radius: 50%; background: #003366; flex-shrink: 0; animation: pulseDot 1s ease-in-out infinite; }
        @keyframes pulseDot { 0%, 100% { opacity: 0.3; transform: scale(0.85); } 50% { opacity: 1; transform: scale(1.1); } }
        .cred-box { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; background: var(--canvas); border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; font-size: 0.82rem; }
        .cred-box span { display: block; font-size: 0.7rem; text-transform: uppercase; color: var(--muted); margin-bottom: 2px; }
        .pwd-chip { background: #f5ece5; color: #003366; padding: 3px 8px; border-radius: 6px; font-weight: 700; font-size: 0.86rem; }
        @media (max-width: 768px) {
          .stepper, .rv-grid, .cred-box { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  );
}
