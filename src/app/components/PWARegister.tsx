'use client';

import { useEffect } from 'react';

export default function PWARegister() {
  useEffect(() => {
    const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.hostname === '[::1]';
    if (!('serviceWorker' in navigator) || (!window.isSecureContext && !isLocalhost)) return;

    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Registration is optional; failures must never interrupt app startup.
    });
  }, []);

  return null;
}
