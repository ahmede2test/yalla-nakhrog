import type { Metadata, Viewport } from 'next';
import './globals.css';
import ServiceWorkerRegistration from '@/components/ServiceWorkerRegistration';
import MobileNav from '@/components/MobileNav';
import SiteFooter from '@/components/SiteFooter';
import AppShellGate from '@/components/AppShellGate';
import ScrollReveal from '@/components/ScrollReveal';
import InstallHint from '@/components/InstallHint';
import Toaster from '@/components/Toast';
import OfflineNotice from '@/components/OfflineNotice';

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#8b3034' };
const SITE_URL = 'https://yalla-nakhrog.vercel.app';
const SITE_DESCRIPTION = 'يلا نخرج هو دليلك لمطاعم وكافيهات وأماكن الخروج في شبين الكوم والمنوفية: اكتشف أماكن حلوة قريبة منك، وشوف العنوان والمواعيد والصور، واحفظ أماكنك المفضلة. وعندك مكان؟ ضيفه وابعته للمراجعة عشان يوصل للناس.';
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'يلا نخرج | مطاعم وكافيهات وأماكن خروج في شبين الكوم',
  description: SITE_DESCRIPTION,
  applicationName: 'يلا نخرج',
  keywords: ['يلا نخرج', 'خروجات شبين الكوم', 'مطاعم شبين الكوم', 'كافيهات شبين الكوم', 'أماكن خروج المنوفية'],
  // Owner-approved launch: the public guide is meant to be found on Google
  // and shared with rich previews. Private/demo routes stay noindexed via
  // scoped X-Robots-Tag headers in next.config.ts.
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 } },
  manifest: '/manifest.webmanifest',
  // Set GOOGLE_SITE_VERIFICATION in the hosting env with the token Search
  // Console shows for the URL-prefix property, then redeploy.
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION },
  appleWebApp: { capable: true, title: 'يلا نخرج', statusBarStyle: 'default', startupImage: [
      { url: '/pwa/splash/splash-1290x2796.png', media: '(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3)' },
      { url: '/pwa/splash/splash-1179x2556.png', media: '(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3)' },
      { url: '/pwa/splash/splash-1170x2532.png', media: '(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3)' },
      { url: '/pwa/splash/splash-1125x2436.png', media: '(device-width: 375px) and (device-height: 812px) and (-webkit-device-pixel-ratio: 3)' },
      { url: '/pwa/splash/splash-1242x2208.png', media: '(device-width: 414px) and (device-height: 736px) and (-webkit-device-pixel-ratio: 3)' },
      { url: '/pwa/splash/splash-750x1334.png', media: '(device-width: 375px) and (device-height: 667px) and (-webkit-device-pixel-ratio: 2)' },
    ] },
  other: { 'apple-mobile-web-app-capable': 'yes' },
  icons: {
    icon: [
      { url: '/brand/icon.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/pwa/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: '/pwa/icon-180.png',
  },
  openGraph: {
    type: 'website',
    locale: 'ar_EG',
    url: '/',
    siteName: 'يلا نخرج',
    title: 'يلا نخرج | خروجات حلوة قريبة منك في شبين الكوم',
    description: SITE_DESCRIPTION,
    images: [{ url: '/og-image.jpg', width: 1200, height: 630, alt: 'يلا نخرج — أجواء كافيهات شبين الكوم' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'يلا نخرج | خروجات حلوة قريبة منك في شبين الكوم',
    description: SITE_DESCRIPTION,
    images: ['/og-image.jpg'],
  },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const websiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'يلا نخرج',
    alternateName: ['Yalla Nakhrog', 'يلا نخرج — دليل شبين الكوم'],
    url: `${SITE_URL}/`,
    inLanguage: 'ar-EG',
    description: SITE_DESCRIPTION,
    publisher: { '@type': 'Organization', name: 'يلا نخرج', url: `${SITE_URL}/` },
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/explore?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  };
  const organizationSchema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'يلا نخرج',
    alternateName: ['Yalla Nakhrog', 'Yalla Nakhrog Guide'],
    url: `${SITE_URL}/`,
    logo: { '@type': 'ImageObject', url: `${SITE_URL}/pwa/icon-512.png`, width: 512, height: 512 },
    image: `${SITE_URL}/og-image.jpg`,
    inLanguage: 'ar-EG',
    description: SITE_DESCRIPTION,
    areaServed: [
      { '@type': 'City', name: 'شبين الكوم' },
      { '@type': 'AdministrativeArea', name: 'محافظة المنوفية' },
    ],
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: '+201553500996',
      contactType: 'customer support',
      areaServed: 'EG',
      availableLanguage: ['ar', 'ar-EG'],
    },
  };
  return <html lang="ar" dir="rtl" style={{backgroundColor:'#fffaf4',colorScheme:'light'}}><body>{children}<Toaster/><AppShellGate/><SiteFooter/><ServiceWorkerRegistration/><OfflineNotice/>
      <MobileNav/><InstallHint/><ScrollReveal/><script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(websiteSchema).replace(/</g,'\u003c')}}/><script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(organizationSchema).replace(/</g,'\u003c')}}/></body></html>;
}
