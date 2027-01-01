import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, Inter } from 'next/font/google';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-plus-jakarta-sans',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

export const metadata: Metadata = {
  title: 'GuruGo — Gurugram Bus & Metro (GMCBL)',
  description:
    'Real official GMCBL bus timetables, sequential transfer routing, Rapid Metro & Yellow Line fallback, live commuter pulse, and offline-ready Gurugram transit planner.',
  manifest: `${basePath}/manifest.json`,
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'GuruGo',
  },
  icons: {
    icon: [
      { url: `${basePath}/icons/favicon-32x32.png?v=2`, sizes: '32x32', type: 'image/png' },
      { url: `${basePath}/icons/favicon-48x48.png?v=2`, sizes: '48x48', type: 'image/png' },
      { url: `${basePath}/icons/icon-192.png?v=2`, sizes: '192x192', type: 'image/png' },
      { url: `${basePath}/favicon.ico?v=2`, sizes: 'any' },
    ],
    shortcut: `${basePath}/favicon.ico?v=2`,
    apple: [
      { url: `${basePath}/icons/apple-touch-icon.png?v=2`, sizes: '180x180', type: 'image/png' },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#0B2545' },
    { media: '(prefers-color-scheme: dark)', color: '#070B14' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('gurugaman_theme');
    if (saved === 'dark' || (!saved && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.classList.add('dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${plusJakartaSans.variable} ${inter.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen flex flex-col bg-light-surface text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface font-body antialiased transition-colors duration-state-change ease-state-change overflow-x-hidden">
        {children}
      </body>
    </html>
  );
}
