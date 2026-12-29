import { notFound } from 'next/navigation';
import { Crumbs, SectionHead } from '@/components/shared/ui';
import PaidBookingPage from '@/components/site/PaidBookingPage';
import { safeApi } from '@/lib/api';

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const d = await safeApi(`/therapists/${slug}`, null, { revalidate: 0 });
  return d ? { title: `Book session with ${d.therapist.name}` } : {};
}

export default async function TherapistBookPage({ params }) {
  const { slug } = await params;
  const d = await safeApi(`/therapists/${slug}`, null, { revalidate: 0 });
  if (!d) notFound();
  return (
    <section className="section bg-sand craft" style={{ paddingTop: 40, minHeight: '75vh' }}>
      <div className="wrap stack gap-28">
        <Crumbs items={[['Home', '/'], ['Therapy', '/therapy'], [d.therapist.name, `/therapy/${d.therapist.slug}`], ['Book full session']]} />
        <SectionHead
          eyebrow="Full session booking"
          title={`Book your session with ${d.therapist.name}.`}
          it={d.therapist.name}
          sub="Select your category, choose an available IST slot, and pay securely."
        />
        <PaidBookingPage therapist={d.therapist} slots={d.slots || []} />
      </div>
    </section>
  );
}
