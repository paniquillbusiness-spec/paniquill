'use client';
import { useState, useEffect } from 'react';
import { useTherapistAuth } from '../../lib/auth';
import { parseApiError } from '../../lib/apiError';
import ContainerLoader from '../../components/ContainerLoader';

export default function TherapistProfilePage() {
  const { token, therapist, refreshProfile } = useTherapistAuth();
  const [formData, setFormData] = useState({
    credentials: '',
    languages: '',
    expertise: '',
    shortBio: '',
    fullBio: '',
    qualifications: '',
    meetingLink: '',
    googleCalendarId: '',
    bankName: '',
    bankAccountNo: '',
    bankIfsc: '',
    panNumber: '',
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!therapist) return;
    setFormData({
      credentials: therapist.credentials || '',
      languages: Array.isArray(therapist.languages) ? therapist.languages.join(', ') : '',
      expertise: Array.isArray(therapist.expertise) ? therapist.expertise.join(', ') : '',
      shortBio: therapist.shortBio || '',
      fullBio: therapist.fullBio || '',
      qualifications: therapist.qualifications || '',
      meetingLink: therapist.meetingLink || '',
      googleCalendarId: therapist.googleCalendarId || '',
      bankName: therapist.bankName || '',
      bankAccountNo: therapist.bankAccountNo || '',
      bankIfsc: therapist.bankIfsc || '',
      panNumber: therapist.panNumber || '',
    });
  }, [therapist]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const res = await fetch('/api/therapist/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          credentials: formData.credentials.trim(),
          languages: formData.languages.split(',').map((s) => s.trim()).filter(Boolean),
          expertise: formData.expertise.split(',').map((s) => s.trim()).filter(Boolean),
          shortBio: formData.shortBio.trim(),
          fullBio: formData.fullBio.trim(),
          qualifications: formData.qualifications.trim(),
          meetingLink: formData.meetingLink.trim() || null,
          googleCalendarId: formData.googleCalendarId.trim() || null,
          bankName: formData.bankName.trim() || null,
          bankAccountNo: formData.bankAccountNo.trim() || null,
          bankIfsc: formData.bankIfsc.trim() || null,
          panNumber: formData.panNumber.trim() || null,
        }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to save profile'));
      setMessage('Profile updated successfully.');
      refreshProfile?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="prof-wrap">
      <div>
        <h1 className="page-title">My profile</h1>
        <p className="page-sub">What clients see on your page</p>
      </div>

      {error && <div className="alert-error" role="alert"><span>{error}</span></div>}
      {message && <div className="alert-ok">{message}</div>}

      <div className="card prof-card">
        <h3 className="card-heading">Public profile</h3>
        {!therapist ? (
          <ContainerLoader label="Loading profile details…" />
        ) : (
        <>
        <div className="grid-4">
          <label className="field">
            <span>Name</span>
            <input value={therapist?.name || ''} disabled />
          </label>
          <label className="field">
            <span>Qualification</span>
            <input value={formData.credentials} onChange={(e) => setFormData({ ...formData, credentials: e.target.value })} />
          </label>
          <label className="field">
            <span>Languages</span>
            <input placeholder="English, Hindi" value={formData.languages} onChange={(e) => setFormData({ ...formData, languages: e.target.value })} />
          </label>
          <label className="field">
            <span>Session fee (₹)</span>
            <input value={therapist?.feePaise ? `₹${(therapist.feePaise / 100).toLocaleString('en-IN')} (Set by admin)` : 'Set by admin'} disabled />
          </label>
        </div>

        <div className="grid-2" style={{ marginTop: 14 }}>
          <label className="field">
            <span>Topics / Expertise (comma-separated)</span>
            <input value={formData.expertise} onChange={(e) => setFormData({ ...formData, expertise: e.target.value })} />
          </label>
          <label className="field">
            <span>Fallback Video Call Link (Google Meet / Zoho)</span>
            <input placeholder="https://meet.google.com/xxx-xxxx-xxx" value={formData.meetingLink} onChange={(e) => setFormData({ ...formData, meetingLink: e.target.value })} />
          </label>
        </div>

        <label className="field" style={{ marginTop: 14 }}>
          <span>Google Calendar ID (for live FreeBusy &amp; auto Google Meet links)</span>
          <input placeholder="doctor@gmail.com or primary" value={formData.googleCalendarId} onChange={(e) => setFormData({ ...formData, googleCalendarId: e.target.value })} />
        </label>

        <label className="field" style={{ marginTop: 14 }}>
          <span>Bio</span>
          <textarea
            rows={5}
            placeholder="Write a short bio in your own words"
            value={formData.fullBio}
            onChange={(e) => setFormData({ ...formData, fullBio: e.target.value })}
          />
        </label>
        <p className="muted" style={{ fontSize: '0.8rem', margin: '10px 0 0' }}>
          Changes are reviewed by Paniquill before they go live.
        </p>
        </>
        )}
      </div>

      <div className="card prof-card">
        <h3 className="card-heading">Payout bank details</h3>
        <div className="grid-4">
          <label className="field"><span>Bank name</span><input value={formData.bankName} onChange={(e) => setFormData({ ...formData, bankName: e.target.value })} /></label>
          <label className="field"><span>Account number</span><input value={formData.bankAccountNo} onChange={(e) => setFormData({ ...formData, bankAccountNo: e.target.value })} /></label>
          <label className="field"><span>IFSC</span><input value={formData.bankIfsc} onChange={(e) => setFormData({ ...formData, bankIfsc: e.target.value })} /></label>
          <label className="field"><span>PAN</span><input value={formData.panNumber} onChange={(e) => setFormData({ ...formData, panNumber: e.target.value })} /></label>
        </div>
      </div>

      <div className="actions">
        <button type="submit" className="btn btn--sm" disabled={saving}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
        {therapist?.slug && (
          <a href={`${(process.env.NEXT_PUBLIC_WEBSITE_URL || 'https://www.paniquill.com').replace(/\/$/, '')}/therapy/${therapist.slug}`} target="_blank" rel="noopener noreferrer" className="btn btn--sm btn--ghost">
            Preview public page
          </a>
        )}
      </div>

      <style jsx>{`
        .prof-wrap { display: flex; flex-direction: column; gap: 20px; }
        .page-title { font-family: var(--font-head); font-size: clamp(1.85rem, 2.6vw, 2.3rem); font-weight: 500; margin: 0; color: var(--ink); line-height: 1.1; }
        .page-sub { color: var(--muted); font-size: 0.88rem; margin: 5px 0 0; }
        .alert-error { background: #fef2f2; border: 1px solid #fecaca; border-left: 4px solid var(--danger); color: var(--danger); padding: 12px 16px; border-radius: 12px; font-size: 0.84rem; }
        .alert-ok { background: #ecfdf5; border: 1px solid #bbf7d0; border-left: 4px solid var(--ok); color: var(--ok); padding: 12px 16px; border-radius: 12px; font-size: 0.84rem; }
        .prof-card { background: var(--paper); border: 1px solid var(--border); border-radius: 22px; padding: 22px 24px; }
        .card-heading { font-family: var(--font-head); font-size: 1.35rem; font-weight: 500; margin: 0 0 14px; color: var(--ink); }
        .grid-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
        .grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
        .field { display: flex; flex-direction: column; gap: 6px; }
        .field span { font-size: 0.82rem; color: var(--muted); font-weight: 500; }
        .field input, .field textarea {
          border: 1px solid var(--border); border-radius: 12px; padding: 10px 14px;
          background: #fff; color: var(--ink); font-size: 0.9rem;
        }
        .field input:disabled { background: var(--canvas); color: var(--muted); }
        .actions { display: flex; gap: 12px; flex-wrap: wrap; }
        @media (max-width: 1023px) { .grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
        @media (max-width: 640px) { .grid-4, .grid-2 { grid-template-columns: 1fr; } }
      `}</style>
    </form>
  );
}
