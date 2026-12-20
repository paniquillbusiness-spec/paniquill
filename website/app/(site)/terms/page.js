import LegalPage from '@/components/site/LegalPage';

export const metadata = { title: 'Terms of service' };

export default function Page() {
  return <LegalPage current="terms" sections={['Using Paniquill', 'Orders and payments', 'The Journal Hub', 'Therapy sessions', 'Not an emergency service', 'Contact us']} />;
}
