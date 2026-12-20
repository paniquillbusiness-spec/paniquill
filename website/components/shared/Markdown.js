// A tiny, safe markdown renderer for blog posts: headings, lists, quotes, bold, italic and paragraphs.
// It builds React elements, so no raw HTML from the database is ever injected.
const inline = (text, key) => text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part, i) => {
  if (part.startsWith('**') && part.endsWith('**')) return <strong key={`${key}-${i}`}>{part.slice(2, -2)}</strong>;
  if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) return <em key={`${key}-${i}`}>{part.slice(1, -1)}</em>;
  return part;
});

function block(lines, i) {
  const first = lines[0];
  if (/^#{2,3}\s/.test(first)) {
    const H = first.startsWith('### ') ? 'h3' : 'h2';
    const head = <H key={`${i}h`}>{inline(first.replace(/^#{2,3}\s/, ''), i)}</H>;
    return lines.length > 1 ? [head, ...[].concat(block(lines.slice(1), `${i}r`))] : head;
  }
  if (lines.every((l) => l.startsWith('>'))) return <blockquote key={i}>{inline(lines.map((l) => l.replace(/^>\s?/, '')).join(' '), i)}</blockquote>;
  if (lines.every((l) => /^\d+\.\s/.test(l))) return <ol key={i}>{lines.map((l, k) => <li key={k}>{inline(l.replace(/^\d+\.\s/, ''), `${i}${k}`)}</li>)}</ol>;
  if (lines.every((l) => /^[*•-]\s/.test(l))) return <ul key={i}>{lines.map((l, k) => <li key={k}>{inline(l.slice(2), `${i}${k}`)}</li>)}</ul>;
  return <p key={i}>{inline(lines.join(' '), i)}</p>;
}

export default function Markdown({ text = '' }) {
  const blocks = text.replace(/\r/g, '').split(/\n{2,}/).filter((b) => b.trim());
  return <div className="prose">{blocks.map((b, i) => block(b.split('\n'), i))}</div>;
}
