import Icon from '@/components/shared/Icon';
import { Btn } from '@/components/shared/ui';

export const metadata = { title: 'Payment did not go through', robots: { index: false } };

export default function PaymentFailed() {
  return (
    <section className="pay-fail craft">
      <span className="watermark" aria-hidden="true">pause</span>
      <img src="/img/cozy/illoQuillBook.png" alt="" className="pay-fail-illo" width="90" height="90" />
      <div className="wrap stack gap-20" style={{ alignItems: 'center', textAlign: 'center', position: 'relative' }}>
        <span className="icon-circle" style={{ width: 80, height: 80, background: 'var(--rose)' }}><Icon name="heart" size={30} /></span>
        <p className="eyebrow">Payment</p>
        <h1 className="h1">Your payment <em className="it">did not go through.</em></h1>
        <p className="body-l soft">No money was taken. Take a breath, you can try again or choose another way to pay.</p>
        <div className="wrap-row" style={{ justifyContent: 'center', gap: 12 }}><Btn href="/checkout">Try again</Btn><Btn href="/checkout" kind="secondary" arrow={false}>Choose another way</Btn></div>
        <div className="card stack gap-12" style={{ textAlign: 'left', width: '100%', maxWidth: 600, marginTop: 24 }}>
          <h2 className="h4" style={{ fontFamily: 'var(--serif)', fontWeight: 500, fontSize: 24 }}>A few common reasons</h2>
          <ul className="dot-list">{['The bank or UPI app timed out', 'The card limit or daily UPI limit was reached', 'The payment was cancelled before it finished'].map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
        <p className="small soft row gap-8"><Icon name="mail" size={16} /> Need help? Write to <a href="mailto:support@paniquill.com" className="link">support@paniquill.com</a></p>
      </div>
    </section>
  );
}
