import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

/**
 * Custom HTML shell for the web build.
 * Adds PWA manifest, meta tags, apple touch icon, and service worker registration.
 */
export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en" style={{ colorScheme: 'dark' }}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />

        {/* Viewport */}
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"
        />

        {/* PWA theme */}
        <meta name="theme-color" content="#1a1f2e" />
        <meta name="background-color" content="#1a1f2e" />

        {/* PWA install metadata */}
        <meta name="application-name" content="Construction Calc" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Calc" />

        {/* Description */}
        <meta
          name="description"
          content="Professional construction calculator for framers, roofers, and builders"
        />

        {/* Manifest */}
        <link rel="manifest" href="/manifest.json" />

        {/* Apple touch icon */}
        <link rel="apple-touch-icon" sizes="180x180" href="/pwa/apple-touch-icon.png" />
        <link rel="icon" type="image/png" sizes="192x192" href="/pwa/icon-192.png" />
        <link rel="icon" type="image/png" sizes="512x512" href="/pwa/icon-512.png" />

        {/* Expo Router resets */}
        <ScrollViewStyleReset />

        {/* Service worker registration */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js')
                    .then(function(reg) {
                      console.log('[SW] Registered:', reg.scope);
                    })
                    .catch(function(err) {
                      console.warn('[SW] Registration failed:', err);
                    });
                });
              }
            `,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
