import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://ash-nazg-translator.jmsrdd.chatgpt.site'),
  title: 'Ash Nazg — Black Speech Translator',
  description: 'Translate the Common Tongue into the dark language of Mordor, then hear it spoken aloud.',
  openGraph: {
    title: 'Ash Nazg — Black Speech Translator',
    description: 'Inscribe your words. Hear the shadows answer.',
    type: 'website',
    images: [{ url: '/og.png', width: 1200, height: 630, alt: 'Ash Nazg Black Speech Translator' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Ash Nazg — Black Speech Translator',
    description: 'Inscribe your words. Hear the shadows answer.',
    images: ['/og.png'],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
