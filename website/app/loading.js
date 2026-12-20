import PaniquillLoader from '@/components/shared/PaniquillLoader';

export default function Loading() {
  return <PaniquillLoader variant="section" surface="light" delayMs={120} label="Taking a calm breath…" />;
}
