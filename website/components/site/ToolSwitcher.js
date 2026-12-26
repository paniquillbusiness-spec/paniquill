'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from '@/components/shared/Icon';

const TOOLS = [['gauge', 'Anxiety Meter', '/free-tools/anxiety-meter'], ['book', 'Sample Pages', '/free-tools/sample-pages'], ['feather', 'Reflection Prompts', '/free-tools/reflection-prompts'], ['mirror', 'Mood Mirror', '/free-tools/mood-mirror']];

export default function ToolSwitcher() {
  const path = usePathname();
  return (
    <div className="bg-paper" style={{ borderBottom: '1px solid var(--line)' }}>
      <nav className="wrap row gap-8" style={{ overflowX: 'auto', padding: '12px var(--pad)', scrollbarWidth: 'none' }} aria-label="Free tools">
        <Link href="/free-tools" className="eyebrow" style={{ marginRight: 8, whiteSpace: 'nowrap' }}>Free tools</Link>
        {TOOLS.map(([k, l, h]) => <Link key={h} href={h} className={`pill ${path === h ? 'solid' : ''}`} style={{ whiteSpace: 'nowrap' }}><Icon name={k} />{l}</Link>)}
        <Link href="/free-tools" className="link small" style={{ marginLeft: 'auto', paddingLeft: 12, whiteSpace: 'nowrap' }}>All free tools <Icon name="arrow" /></Link>
      </nav>
    </div>
  );
}
