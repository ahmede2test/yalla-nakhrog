'use client';
import {useEffect, useRef, useState} from 'react';
import {WifiOff, Wifi} from 'lucide-react';

// زي أي تطبيق محترم: لما النت يقطع بيقول للمستخدم بوضوح إنه شغال على آخر نسخة،
// ولما يرجع بيطمّنه إن الاتصال رجع — بدل ما الصفحة تفضل ساكتة أو تطلع خطأ.
export default function OfflineNotice() {
  const [state, setState] = useState<'online' | 'offline' | 'back'>('online');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const goOffline = () => {
      if (timer.current) clearTimeout(timer.current);
      setState('offline');
    };
    const goOnline = () => {
      setState((prev) => {
        if (prev !== 'offline') return prev;
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setState('online'), 2600);
        return 'back';
      });
    };
    if (navigator.onLine === false) goOffline();
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  if (state === 'online') return null;
  const back = state === 'back';
  return <div className={'offline-notice' + (back ? ' is-back' : '')} role="status" aria-live="polite">
    {back ? <Wifi size={16}/> : <WifiOff size={16}/>}
    <span>{back ? 'رجع الاتصال بالنت' : 'مفيش اتصال بالنت — بتشوف آخر نسخة محفوظة'}</span>
    {!back && <button type="button" onClick={() => window.location.reload()}>جرّب تاني</button>}
  </div>;
}
