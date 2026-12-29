'use client';
import {useEffect, useState} from 'react';
import {WifiOff} from 'lucide-react';

// شريط صغير بيقول للزائر إن النت قطع — المحتوى اللي شايفه آخر نسخة محفوظة،
// فلما الشبكة ترجع الصفحة بتتحدّث لوحدها.
export default function OfflineNotice() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(typeof navigator !== 'undefined' && navigator.onLine === false);
    update();
    window.addEventListener('offline', update);
    window.addEventListener('online', () => { update(); });
    return () => {
      window.removeEventListener('offline', update);
      window.removeEventListener('online', update);
    };
  }, []);
  if (!offline) return null;
  return <div className="offline-notice" role="status">
    <WifiOff size={16}/>
    <span>مفيش اتصال بالنت — بتشوف آخر نسخة محفوظة</span>
    <button type="button" onClick={() => window.location.reload()}>جرّب تاني</button>
  </div>;
}
