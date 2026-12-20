import { Crumbs } from '@/components/shared/ui';
import FaqList from '@/components/site/FaqList';

export const metadata = { title: 'FAQ', description: 'Everything about the journal, orders, the Journal Hub, therapy and your privacy.' };

export default function Faq() {
  return <FaqList Crumbs={<Crumbs items={[['Home', '/'], ['FAQ']]} />} />;
}
