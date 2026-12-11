import type { Metadata } from 'next';
import { Cormorant_Garamond, Montserrat, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';
import { AuraProvider } from '../components/AuraProvider';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  variable: '--font-serif',
  display: 'swap',
});

const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  variable: '--font-sans',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'AURA — Luxury Platform | Haute Couture, High Jewelry & Maison Archives',
  description:
    'Bespoke collections from the world’s most venerable luxury houses, curated exclusively for Aura Privé members with private salon concierge and digital provenance.',
  openGraph: {
    title: 'AURA — Luxury Platform',
    description:
      'Ultra-luxury Parisian haute couture, high jewelry, and maison archives with private salon concierge and authenticated provenance.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AURA — Luxury Platform',
    description:
      'Bespoke collections from the world’s most venerable luxury houses, curated exclusively for Aura members.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${cormorant.variable} ${montserrat.variable} ${ibmPlexMono.variable} dark`}
    >
      <body
        suppressHydrationWarning
        className="bg-[#0E0E0E] text-[#F5EFE6] antialiased selection:bg-[#D4AF37]/30 selection:text-[#F5EFE6]"
      >
        <AuraProvider>{children}</AuraProvider>
      </body>
    </html>
  );
}
