import type { Metadata, Viewport } from 'next';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import './globals.css';
import ServiceWorkerRegistration from '@/components/ServiceWorkerRegistration';
import MobileNav from '@/components/MobileNav';
import SiteFooter from '@/components/SiteFooter';
import BackToTop from '@/components/BackToTop';

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#8b3034' };
export const metadata: Metadata = {
  title: 'يلا نخرج | دليلك للخروجات في شبين الكوم',
  description: 'اكتشف مطاعم وكافيهات وأماكن خروجات شبين الكوم مع يلا نخرج.',
  applicationName: 'يلا نخرج',
  // Keep the demo out of search results until real content and launch review are ready.
  robots: { index: false, follow: false },
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'يلا نخرج', statusBarStyle: 'default' },
  other: { 'apple-mobile-web-app-capable': 'yes' },
  icons: { apple: '/pwa/icon-180.png' },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body>{children}<SiteFooter/><ServiceWorkerRegistration/><MobileNav/><BackToTop/></body></html>;
}
