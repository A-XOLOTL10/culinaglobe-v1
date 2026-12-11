import type { Metadata, Viewport } from 'next';
import { ServiceWorkerRegister } from '@/features/pwa/ServiceWorkerRegister';
import { InstallSheet } from '@/features/pwa/InstallSheet';
import { SITE } from '@/config/site';
import { AppHeader } from '@/features/shell/AppHeader';
import { AppFooter } from '@/features/shell/AppFooter';
import { KitchenProvider } from '@/features/kitchen/KitchenProvider';
import { KitchenSync } from '@/features/kitchen/KitchenSync';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { BackButton } from '@/features/shell/BackButton';
import { NotificationHost } from '@/features/notify/NotificationHost';
import { ConsentBanner } from '@/features/consent/ConsentBanner';
import { ActivityTracker } from '@/features/activity/ActivityTracker';
import { ContinuePrompt } from '@/features/resume/ContinuePrompt';
import { GoogleOneTap } from '@/features/auth/components/GoogleOneTap';
import { getRepositories } from '@/lib/data/local/repositories';

// Fonts are self-hosted rather than fetched from Google. One less third-party
// request, no privacy footprint, and nothing to fail at build time.
import '@fontsource/playfair-display/600.css';
import '@fontsource/playfair-display/700.css';
import '@fontsource/playfair-display/600-italic.css';
import '@fontsource/playfair-display/700-italic.css';
import '@fontsource-variable/outfit';
import '@fontsource-variable/jetbrains-mono';

import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name} — ${SITE.tagline}`, template: `%s · ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  openGraph: { title: SITE.name, description: SITE.description, type: 'website', url: SITE.url },
  // iPhone/iPad home-screen app: full screen, dark status bar, short title.
  appleWebApp: { capable: true, title: SITE.name, statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = {
  themeColor: '#0a0a0a',
  colorScheme: 'dark',
};

export default async function RootLayout({
  children,
  modal,
}: {
  children: React.ReactNode;
  /** Parallel route slot for intercepted recipe pages. Empty on a hard load. */
  modal: React.ReactNode;
}) {
  const cuisinesResult = await getRepositories().cuisines.list();
  const cuisines = cuisinesResult.ok ? cuisinesResult.value : [];

  return (
    // data-scroll-behavior lets Next.js turn smooth scrolling off while it
    // changes page, so navigation lands at the top instantly.
    <html lang="en" data-scroll-behavior="smooth">
      <body className="aurora min-h-dvh">
        <a
          href="#main"
          className="focus:bg-accent focus:text-text-on-accent sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-(--z-toast) focus:rounded-(--radius-sm) focus:px-4 focus:py-2"
        >
          Skip to content
        </a>
        <AuthProvider>
          <KitchenProvider>
            <AppHeader />
            <main id="main" className="relative z-[1]">
              <BackButton />
              {children}
            </main>
            {modal}
            <AppFooter cuisines={cuisines} />
            {/* Client-only helpers. None of them renders on the server, so
              pages stay static and fast. */}
            <NotificationHost />
            <ContinuePrompt />
            <ConsentBanner />
            <ActivityTracker />
            <GoogleOneTap />
            <KitchenSync />
            <ServiceWorkerRegister />
            <InstallSheet />
          </KitchenProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
