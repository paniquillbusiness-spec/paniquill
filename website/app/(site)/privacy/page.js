import LegalPage from '@/components/site/LegalPage';

export const metadata = { title: 'Privacy policy' };

export default function Page() {
  return <LegalPage current="privacy" sections={['What we collect', 'How we use it', 'Your journal stays private', 'Sharing and storage', 'Your choices', 'Contact us']} />;
}
