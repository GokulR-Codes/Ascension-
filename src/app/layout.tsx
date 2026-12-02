import '@fontsource-variable/inter/index.css';
import '@fontsource/cinzel/latin-600.css';
import '@fontsource/cinzel/latin-800.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/world.css';
import './styles/components.css';
import './styles/pages.css';
import './styles/manga.css';
import './styles/phase7.css';
import './styles/phase8.css';
// Phase 4 onboarding / spotlight additions share the existing global token system.
import type { Viewport } from 'next';
import AppProvider from './AppProvider';
import Shell from './Shell';
import PWARegister from './components/PWARegister';
export const metadata = { title: 'ASCENSION', description: 'Your life. Your quest. Your level. A shadow-hunter progression system for study and growth.', manifest: '/manifest.webmanifest', icons: { icon: '/icon.svg' } };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#080B14', colorScheme: 'dark' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" data-rank="E"><body><PWARegister/><AppProvider><Shell>{children}</Shell></AppProvider></body></html>;
}
