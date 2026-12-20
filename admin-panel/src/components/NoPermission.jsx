'use client';
import Link from 'next/link';

export default function NoPermission({ pageTitle = 'This page', required = [], user }) {
  const roleLabel = user?.staffRole ? `${user.role} · ${user.staffRole}` : (user?.role || 'Unknown');
  const reqList = Array.isArray(required) ? required : [required];

  return (
    <div className="np-wrap" role="alert">
      <div className="card np-card">
        <div className="np-icon" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        </div>
        <span className="np-code">403 · ACCESS RESTRICTED</span>
        <h1 className="np-title">You don&apos;t have permission to view {pageTitle}.</h1>
        <p className="np-desc">
          Your current role (<strong>{roleLabel}</strong>) does not include the required access scope for this section.
          If you need access, ask an <strong>Owner</strong> or <strong>Admin</strong> to update your role in Staff &amp; Roles.
        </p>
        {reqList.length > 0 && (
          <div className="np-perms">
            <small>Required permission{reqList.length > 1 ? 's' : ''}:</small>
            <div className="np-pills">
              {reqList.map((p) => (
                <code key={p}>{p}</code>
              ))}
            </div>
          </div>
        )}
        <div className="np-actions">
          <Link href="/" className="btn">Back to Dashboard</Link>
          <a href="mailto:support@paniquill.com" className="btn btn--ghost">Request access</a>
        </div>
      </div>

      <style jsx>{`
        .np-wrap {
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: calc(100vh - 180px);
          padding: 24px 16px;
        }
        .np-card {
          max-width: 540px;
          width: 100%;
          padding: 40px 36px;
          text-align: center;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 14px;
          box-shadow: 0 18px 44px rgba(0, 51, 102, 0.08);
        }
        .np-icon {
          width: 64px;
          height: 64px;
          border-radius: 999px;
          background: var(--peach);
          color: var(--terracotta);
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 4px;
        }
        .np-code {
          font-size: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.14em;
          color: var(--terracotta);
          background: #fef2f2;
          padding: 4px 12px;
          border-radius: 999px;
        }
        .np-title {
          font-family: var(--font-head);
          font-size: 1.55rem;
          color: var(--navy);
          margin: 2px 0 0;
          line-height: 1.25;
        }
        .np-desc {
          font-size: 0.9rem;
          color: var(--muted);
          margin: 0;
          line-height: 1.6;
        }
        .np-perms {
          background: var(--canvas);
          border: 1px solid var(--border);
          border-radius: 12px;
          padding: 12px 16px;
          width: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          margin-top: 4px;
        }
        .np-perms small {
          font-size: 0.74rem;
          color: var(--muted);
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        .np-pills {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          justify-content: center;
        }
        .np-pills code {
          font-size: 0.78rem;
          background: #fff;
          border: 1px solid var(--rose);
          color: var(--navy);
          padding: 3px 10px;
          border-radius: 999px;
        }
        .np-actions {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
          justify-content: center;
          margin-top: 10px;
        }
      `}</style>
    </div>
  );
}
