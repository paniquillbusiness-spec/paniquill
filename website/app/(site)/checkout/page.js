import Checkout from '@/components/site/Checkout';

export const metadata = { title: 'Checkout', robots: { index: false } };

export default function CheckoutPage() {
  return <div className="bg-ivory"><Checkout /></div>;
}
