'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
export default function ProgressTabs() {
  const path = usePathname(); const tabs = [{ href: '/progress', label: 'Consistency' }, { href: '/progress/analytics', label: 'Analytics' }];
  return <div className="subtabs" role="group" aria-label="Progress views">{tabs.map(t => <Link key={t.href} href={t.href} aria-current={path === t.href ? 'page' : undefined}>{t.label}</Link>)}</div>;
}
