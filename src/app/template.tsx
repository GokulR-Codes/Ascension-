'use client';
// Re-mounts on every navigation: a short, subtle page transition (opacity + 8px rise).
import * as m from 'motion/react-m';
export default function Template({ children }: { children: React.ReactNode }) {
  return <m.div className="page" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>{children}</m.div>;
}
