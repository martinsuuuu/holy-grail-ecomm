import type { Metadata } from 'next';
import { Archivo, Playfair_Display, Poppins, Inter } from 'next/font/google';
import './globals.css';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import SessionProvider from '@/components/SessionProvider';
import StoreHydration from '@/components/StoreHydration';
import SplashScreen from '@/components/SplashScreen';
import PushRegistration from '@/components/PushRegistration';
import CapacitorBridge from '@/components/CapacitorBridge';
import { fetchSiteConfig } from '@/lib/siteConfigServer';
import { getThemePreset, getFontOption, hexToRgbTriple } from '@/lib/siteConfig';

// Each of these four families is loaded once, up front, with both a body
// weight (400/500) and heading weights (700+) — so the site editor can pick
// any of them for headings AND independently for body text, with no extra
// network fetch when switching (the browser only downloads a family's file
// once it's actually used to render text).
const archivo = Archivo({
  subsets: ['latin'],
  weight: ['400', '500', '700', '800', '900'],
  variable: '--font-archivo',
  display: 'swap',
});

const playfair = Playfair_Display({
  subsets: ['latin'],
  weight: ['400', '500', '700', '800', '900'],
  variable: '--font-playfair',
  display: 'swap',
});

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '700', '800'],
  variable: '--font-poppins',
  display: 'swap',
});

const body = Inter({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Holy Grail',
  description: 'Shop the best products at great prices',
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);
  const config = await fetchSiteConfig();
  const preset = getThemePreset(config.themePresetId);
  const headingFont = getFontOption(config.headingFontId);
  const bodyFont = getFontOption(config.bodyFontId);

  const themeStyle = {
    '--color-primary-50-rgb': hexToRgbTriple(preset.colors.primary['50']),
    '--color-primary-100-rgb': hexToRgbTriple(preset.colors.primary['100']),
    '--color-primary-200-rgb': hexToRgbTriple(preset.colors.primary['200']),
    '--color-primary-300-rgb': hexToRgbTriple(preset.colors.primary['300']),
    '--color-primary-400-rgb': hexToRgbTriple(preset.colors.primary['400']),
    '--color-primary-500-rgb': hexToRgbTriple(preset.colors.primary['500']),
    '--color-primary-600-rgb': hexToRgbTriple(preset.colors.primary['600']),
    '--color-primary-700-rgb': hexToRgbTriple(preset.colors.primary['700']),
    '--color-primary-800-rgb': hexToRgbTriple(preset.colors.primary['800']),
    '--color-primary-900-rgb': hexToRgbTriple(preset.colors.primary['900']),
    '--color-espresso-rgb': hexToRgbTriple(preset.colors.espresso),
    '--color-cream-rgb': hexToRgbTriple(preset.colors.cream),
    '--font-display': `var(${headingFont.cssVar})`,
    '--font-sans-active': `var(${bodyFont.cssVar})`,
  } as React.CSSProperties;

  return (
    <html
      lang="en"
      className={`${archivo.variable} ${playfair.variable} ${poppins.variable} ${body.variable}`}
      style={themeStyle}
    >
      <body className="bg-cream min-h-screen font-sans text-espresso">
        {/* Animated logo splash turned off for now — delete the comment markers to bring it back */}
        {/* <SplashScreen /> */}
        <CapacitorBridge />
        <SessionProvider session={session}>
          <StoreHydration />
          <PushRegistration />
          {children}
        </SessionProvider>
      </body>
    </html>
  );
}
