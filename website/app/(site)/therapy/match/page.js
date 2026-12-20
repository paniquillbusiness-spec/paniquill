import Icon from '@/components/shared/Icon';
import { Banner, Crumbs, Title } from '@/components/shared/ui';
import Matchmaker from '@/components/site/Matchmaker';

export const metadata = { title: 'Find your therapist', description: 'Answer a few gentle questions and we suggest therapists who fit. Your first 15 minutes are free.' };

export default function MatchPage() {
  return (
    <Banner word="match" bg="bg-apricot">
      <div className="stack gap-16" style={{ marginBottom: 32, maxWidth: 620 }}>
        <Crumbs items={[['Home', '/'], ['Therapy', '/therapy'], ['Matchmaker']]} />
        <span className="pill plum" style={{ alignSelf: "flex-start" }}><Icon name="sparkle" />AI Matchmaker</span>
        <h1 className="h1">Let us find your therapist, <em className="it" style={{ display: "block" }}>together.</em></h1>
        <p className="body-l max-640">Answer a few gentle questions. We suggest therapists who fit what you share. You always choose, and your first 15 minutes are free.</p>
      </div>
      <Matchmaker />
    </Banner>
  );
}
