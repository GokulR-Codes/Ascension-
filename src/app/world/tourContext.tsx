'use client';
// Open/close state of the world tour, shared by the dashboard invitation, Settings ("Replay") and the overlay host in Shell.
import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from 'react';

interface TourApi { open: boolean; start: () => void; close: () => void }
const Ctx = createContext<TourApi>({ open: false, start: () => {}, close: () => {} });
export const useTour = () => useContext(Ctx);
export function TourProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false); const start = useCallback(() => setOpen(true), []); const close = useCallback(() => setOpen(false), []);
  const v = useMemo(() => ({ open, start, close }), [open, start, close]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
