import type { MetadataRoute } from 'next';
import { SITE } from '@/config/site';

/**
 * The web app manifest — what makes CulinaGlobe installable ("Add to Home
 * Screen" / "Install app"). Opens full-screen with its own icon, like an app.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: SITE.name,
    short_name: SITE.name,
    description: SITE.description,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0a0a0a',
    theme_color: '#0a0a0a',
    categories: ['food', 'lifestyle'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    // Long-press the app icon for these.
    shortcuts: [
      { name: 'Recipes', url: '/recipes' },
      { name: 'Saved recipes', url: '/saved' },
      { name: 'Shopping list', url: '/shopping-list' },
    ],
  };
}
