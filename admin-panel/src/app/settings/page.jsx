'use client';
import { useState, useEffect } from 'react';
import { useAdminAuth } from '../../lib/auth';
import { parseApiError } from '../../lib/apiError';
import PasswordInput from '../../components/PasswordInput';

export default function AdminSettingsPage() {
  const { token } = useAdminAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);
  const [origContact, setOrigContact] = useState({ site_email: 'support@paniquill.com', site_phone: '' });
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [confirmPwd, setConfirmPwd] = useState('');

  const [settings, setSettings] = useState({
    seller_name: 'Paniquill Mental Wellness',
    site_email: 'support@paniquill.com',
    site_phone: '',
    support_hours: 'Mon–Sat, 10am–6pm IST',
    seller_address: 'Bangalore, Karnataka, India',
    seller_gstin: '',
    helpline_name: 'Tele-MANAS (Govt. of India)',
    helpline_number: '14416',
    shiprocket_email: '',
    shiprocket_password: '',
    shiprocket_pickup_location: 'Primary Warehouse',
    platform_commission_pct: '20',
    therapy_pricing_adult_pct: '0',
    therapy_pricing_student_pct: '-20',
    therapy_pricing_couple_pct: '25',
  });

  useEffect(() => {
    if (token) fetchSettings();
  }, [token]);

  async function fetchSettings() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/settings/admin', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to load settings'));
      const data = await res.json();
      setSettings((prev) => ({ ...prev, ...data }));
      setOrigContact({
        site_email: (data.site_email || 'support@paniquill.com').trim().toLowerCase(),
        site_phone: (data.site_phone || '').trim(),
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const contactChanged =
    (settings.site_email || '').trim().toLowerCase() !== origContact.site_email ||
    (settings.site_phone || '').trim() !== origContact.site_phone;

  async function submitSettings(passwordForVerification = '') {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const payload = { ...settings };
      if (passwordForVerification) payload.currentPassword = passwordForVerification;
      const res = await fetch('/api/settings/admin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to save settings'));
      setPwdModalOpen(false);
      setConfirmPwd('');
      setOrigContact({
        site_email: (settings.site_email || '').trim().toLowerCase(),
        site_phone: (settings.site_phone || '').trim(),
      });
      setMessage(
        contactChanged
          ? 'Settings saved & verified! Public support email/phone updated across the website and all email footers.'
          : 'Settings updated successfully!'
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    if (contactChanged) {
      setConfirmPwd('');
      setError(null);
      setPwdModalOpen(true);
      return;
    }
    await submitSettings();
  }

  return (
    <div className="admin-page">
      <div className="adm-head">
        <div>
          <h2>Store & System Settings</h2>
          <p className="muted">
            Configure store contact information, emergency distress helpline, GSTIN and Shiprocket shipping credentials.
          </p>
        </div>
      </div>

      {message && <div className="notice" style={{ marginBottom: 16 }}>{message}</div>}
      {error && <div className="notice notice--warn" style={{ marginBottom: 16 }}>{error}</div>}

      {loading ? (
        <p className="muted">Loading settings…</p>
      ) : (
        <form onSubmit={handleSave} className="stack" style={{ maxWidth: 760 }}>
          {/* General Business Info */}
          <div className="card card--white stack" style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <h4 style={{ margin: 0 }}>Business &amp; Public Support Contact</h4>
              <span style={{ fontSize: '0.74rem', fontWeight: 600, padding: '4px 10px', borderRadius: 999, background: 'var(--apricot)', color: 'var(--plum)' }}>
                🔒 Password-protected · Auto-syncs across website &amp; emails
              </span>
            </div>

            <div className="grid grid--2">
              <label className="field">
                <span>Brand / Legal Entity Name</span>
                <input
                  type="text"
                  value={settings.seller_name || ''}
                  onChange={(e) => setSettings({ ...settings, seller_name: e.target.value })}
                />
              </label>

              <label className="field">
                <span>Public Support Email *</span>
                <input
                  type="email"
                  required
                  value={settings.site_email || ''}
                  onChange={(e) => setSettings({ ...settings, site_email: e.target.value })}
                />
              </label>
            </div>

            <div className="grid grid--2">
              <label className="field">
                <span>Public Support Phone / WhatsApp *</span>
                <input
                  type="text"
                  value={settings.site_phone || ''}
                  onChange={(e) => setSettings({ ...settings, site_phone: e.target.value })}
                  placeholder="+91 98765 43210"
                />
              </label>

              <label className="field">
                <span>Support Hours</span>
                <input
                  type="text"
                  value={settings.support_hours || ''}
                  onChange={(e) => setSettings({ ...settings, support_hours: e.target.value })}
                  placeholder="Mon–Sat, 10am–6pm IST"
                />
              </label>
            </div>

            <div className="grid grid--2">
              <label className="field">
                <span>GSTIN (Goods and Services Tax ID)</span>
                <input
                  type="text"
                  value={settings.seller_gstin || ''}
                  onChange={(e) => setSettings({ ...settings, seller_gstin: e.target.value })}
                  placeholder="29AAAAA0000A1Z5"
                />
              </label>
            </div>

            <label className="field">
              <span>Fulfillment & Invoicing Address</span>
              <textarea
                rows={2}
                value={settings.seller_address || ''}
                onChange={(e) => setSettings({ ...settings, seller_address: e.target.value })}
              />
            </label>
          </div>

          {/* Distress Helpline */}
          <div className="card card--white stack" style={{ padding: 24 }}>
            <h4>Mental Health Distress & Crisis Helpline</h4>
            <p className="muted small" style={{ margin: 0 }}>
              Shown on the website footer and Anxiety Meter check-ins when user scores require urgent emotional support.
            </p>

            <div className="grid grid--2">
              <label className="field">
                <span>Helpline Name</span>
                <input
                  type="text"
                  value={settings.helpline_name || ''}
                  onChange={(e) => setSettings({ ...settings, helpline_name: e.target.value })}
                />
              </label>

              <label className="field">
                <span>Toll-Free Phone Number</span>
                <input
                  type="text"
                  value={settings.helpline_number || ''}
                  onChange={(e) => setSettings({ ...settings, helpline_number: e.target.value })}
                />
              </label>
            </div>
          </div>

          {/* Shiprocket Logistics */}
          <div className="card card--white stack" style={{ padding: 24 }}>
            <h4>Shiprocket Logistics Integration</h4>
            <p className="muted small" style={{ margin: 0 }}>
              Connect your Shiprocket account to generate real-time AWB tracking numbers and dispatch parcels.
            </p>

            <div className="grid grid--2">
              <label className="field">
                <span>Shiprocket Account Email</span>
                <input
                  type="email"
                  value={settings.shiprocket_email || ''}
                  onChange={(e) => setSettings({ ...settings, shiprocket_email: e.target.value })}
                  placeholder="logistics@paniquill.com"
                />
              </label>

              <label className="field">
                <span>Shiprocket Password / Secret</span>
                <PasswordInput
                  value={settings.shiprocket_password || ''}
                  onChange={(e) => setSettings({ ...settings, shiprocket_password: e.target.value })}
                  placeholder="••••••••••••"
                />
              </label>
            </div>

            <label className="field">
              <span>Default Pickup Warehouse Nickname</span>
              <input
                type="text"
                value={settings.shiprocket_pickup_location || ''}
                onChange={(e) => setSettings({ ...settings, shiprocket_pickup_location: e.target.value })}
                placeholder="Primary Warehouse"
              />
            </label>
          </div>

          {/* Therapy Client Category Pricing */}
          <div className="card card--white stack" style={{ padding: 24 }}>
            <div>
              <h4 style={{ margin: 0 }}>Therapy Client Category Pricing (%)</h4>
              <p className="muted small" style={{ margin: '4px 0 0' }}>
                Adjust the therapist&apos;s base session fee by percentage for each client type. Use negative values for discounts (e.g. <code>-20</code> = 20% off) and positive values for surcharges (e.g. <code>25</code> = +25%).
              </p>
            </div>
            <div className="grid grid--3">
              <label className="field">
                <span>Adult Adjustment (%)</span>
                <input
                  type="number"
                  min="-90"
                  max="200"
                  value={settings.therapy_pricing_adult_pct ?? '0'}
                  onChange={(e) => setSettings({ ...settings, therapy_pricing_adult_pct: e.target.value })}
                />
              </label>
              <label className="field">
                <span>Student Adjustment (%)</span>
                <input
                  type="number"
                  min="-90"
                  max="200"
                  value={settings.therapy_pricing_student_pct ?? '-20'}
                  onChange={(e) => setSettings({ ...settings, therapy_pricing_student_pct: e.target.value })}
                />
              </label>
              <label className="field">
                <span>Couple Adjustment (%)</span>
                <input
                  type="number"
                  min="-90"
                  max="200"
                  value={settings.therapy_pricing_couple_pct ?? '25'}
                  onChange={(e) => setSettings({ ...settings, therapy_pricing_couple_pct: e.target.value })}
                />
              </label>
            </div>
            <div className="small muted" style={{ background: 'var(--canvas)', padding: '10px 14px', borderRadius: 10 }}>
              Preview on a <strong>₹1,500</strong> base fee:&nbsp;
              Adult <strong>₹{Math.max(1, Math.round(1500 * (100 + (parseFloat(settings.therapy_pricing_adult_pct) || 0)) / 100)).toLocaleString('en-IN')}</strong> ·{' '}
              Student <strong>₹{Math.max(1, Math.round(1500 * (100 + (parseFloat(settings.therapy_pricing_student_pct) || 0)) / 100)).toLocaleString('en-IN')}</strong> ·{' '}
              Couple <strong>₹{Math.max(1, Math.round(1500 * (100 + (parseFloat(settings.therapy_pricing_couple_pct) || 0)) / 100)).toLocaleString('en-IN')}</strong>
            </div>
          </div>

          {/* Platform Platform Fees */}
          <div className="card card--white stack" style={{ padding: 24 }}>
            <h4>Platform Fees & Settlements</h4>
            <label className="field" style={{ maxWidth: 300 }}>
              <span>Default Therapist Platform Commission (%)</span>
              <input
                type="number"
                min="0"
                max="100"
                value={settings.platform_commission_pct || '20'}
                onChange={(e) => setSettings({ ...settings, platform_commission_pct: e.target.value })}
              />
            </label>
          </div>

          <div className="row" style={{ marginTop: 8 }}>
            <button type="submit" className="btn" disabled={saving}>
              {saving ? 'Saving Settings…' : contactChanged ? 'Verify Password & Save Contact Settings' : 'Save All Settings'}
            </button>
          </div>
        </form>
      )}

      {pwdModalOpen && (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 1300, background: 'rgba(36,23,43,0.52)',
            backdropFilter: 'blur(4px)', display: 'grid', placeItems: 'center', padding: 20,
          }}
          onClick={() => !saving && setPwdModalOpen(false)}
        >
          <form
            onSubmit={(e) => { e.preventDefault(); submitSettings(confirmPwd); }}
            className="card card--white stack"
            style={{ maxWidth: 440, width: '100%', padding: 26, borderRadius: 20 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: 0 }}>Confirm Security Change</h3>
            <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
              You are updating Paniquill&apos;s public support email or phone number across the entire website and all automated emails. Enter your admin password to authorize this change.
            </p>
            {error && <div className="alert-error" role="alert"><span>{error}</span></div>}
            <label className="field">
              <span>Admin Password *</span>
              <PasswordInput
                required
                autoFocus
                autoComplete="current-password"
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                placeholder="Enter your admin password"
              />
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn--sm btn--ghost" disabled={saving} onClick={() => setPwdModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn--sm" disabled={saving || !confirmPwd}>
                {saving ? 'Verifying…' : 'Confirm & Update'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

