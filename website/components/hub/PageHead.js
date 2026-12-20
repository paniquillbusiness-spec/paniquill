import { Title } from '@/components/shared/ui';

export default function PageHead({ eyebrow, title, it, sub, right }) {
  return (
    <div className="head-row" style={{ marginBottom: 0 }}>
      <div className="stack gap-8 max-760">{eyebrow && <p className="eyebrow">{eyebrow}</p>}<Title as="h1" className="h1" text={title} it={it} />{sub && <p className="soft">{sub}</p>}</div>
      {right}
    </div>
  );
}
