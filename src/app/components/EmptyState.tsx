import Link from 'next/link';
export default function EmptyState({ title, description, action, href }: { title: string; description: string; action?: string; href?: string }) {
  return <div className="archive-empty">
    <svg className="empty-orbit" viewBox="0 0 96 70" role="img" aria-label="An empty archive page beneath a small star">
      <path d="M19 53h58l-5-30H24l-5 30Z" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M26 30h44M28 38h27M28 45h17M40 10v8M58 13l-3 6M25 15l4 5" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5" />
      <path d="m40 7 1.5 3 3.5 1-3.5 1-1.5 3-1.5-3-3.5-1 3.5-1L40 7Z" fill="currentColor" />
    </svg>
    <div><h3>{title}</h3><p className="muted">{description}</p>{action && href && <Link className="more" href={href}>{action} ↗</Link>}</div>
  </div>;
}
