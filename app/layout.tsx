import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://black-speech.solusfive.dev'),
  title: 'Ash Nazg · Black Speech Translator',
  description: 'Translate the Common Tongue into the dark language of Mordor and back, built on the Black Speech roots Tolkien actually wrote.',
  icons: { icon: [{ url: '/favicon.png', type: 'image/png', sizes: '32x32' }] },
  openGraph: {
    title: 'Ash Nazg · Black Speech Translator',
    description: 'Inscribe your words. Hear the shadows answer.',
    type: 'website',
    url: 'https://black-speech.solusfive.dev/',
    images: [{ url: '/og.png', width: 1200, height: 630, alt: 'Ash Nazg Black Speech Translator' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Ash Nazg · Black Speech Translator',
    description: 'Inscribe your words. Hear the shadows answer.',
    images: ['/og.png'],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
