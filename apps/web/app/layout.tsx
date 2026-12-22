import type { Metadata, Viewport } from 'next';
import { Figtree } from 'next/font/google';
import type { ReactNode } from 'react';
import { APP_NAME } from '@/lib/config';
import './globals.css';

const figtree = Figtree({ subsets: ['latin'], weight: ['400', '600', '800', '900'], variable: '--font-figtree', display: 'swap' });

export const metadata: Metadata = {
  title: APP_NAME,
  description: 'Nuestro año en familia: nominaciones, votaciones y la gran fiesta.',
};

export const viewport: Viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={figtree.variable}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
