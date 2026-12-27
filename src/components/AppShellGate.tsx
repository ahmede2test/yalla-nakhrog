'use client';
import {useEffect} from 'react';

// PR #71: marks the document when the site runs as the installed app
// (Capacitor native shell or an installed PWA in standalone mode). CSS
// then hides the web footer inside the app — app screens stay clean
// app screens, while the browser version keeps the full footer.
export default function AppShellGate() {
  useEffect(() => {
    try {
      const w = window as unknown as {Capacitor?: {isNativePlatform?: () => boolean}};
      const native = typeof w.Capacitor?.isNativePlatform === 'function' && w.Capacitor.isNativePlatform();
      const nav = navigator as unknown as {standalone?: boolean};
      const standalone = window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
      if (native || standalone) document.documentElement.classList.add('app-native');
    } catch { /* detection is best-effort; the CSS media query still covers PWA installs */ }
  }, []);
  return null;
}
