'use client';
import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

/*
 * إشعارات قصيرة (Toast) بدل صناديق الأخطاء الكبيرة:
 * رسالة الخطأ بتظهر كبانر شيك في أعلى الشاشة، بيتقفل لوحده، وفيه زرار
 * «حاول تاني» لو الرسالة محتاجة إجراء. شغال على الويب والموبايل بنفس الشكل،
 * وبيستخدم aria-live عشان قارئ الشاشة يقرأه.
 */

export type ToastKind = 'error' | 'success' | 'info';
type ToastAction = { label: string; onClick: () => void };
type ToastItem = { id: number; kind: ToastKind; text: string; action?: ToastAction };

let items: ToastItem[] = [];
let seq = 0;
const listeners = new Set<() => void>();
function publish() {
  for (const listener of listeners) listener();
}

function dismiss(id: number) {
  items = items.filter((item) => item.id !== id);
  publish();
}

export function toast(text: string, kind: ToastKind = 'error', action?: ToastAction) {
  if (!text) return;
  const id = ++seq;
  items = [...items.filter((item) => item.text !== text), { id, kind, text, action }].slice(-3);
  publish();
  if (typeof window !== 'undefined') window.setTimeout(() => dismiss(id), action ? 9000 : 6000);
}

export default function Toaster() {
  const [list, setList] = useState<ToastItem[]>(items);
  useEffect(() => {
    const listener = () => setList(items);
    listeners.add(listener);
    listener();
    return () => { listeners.delete(listener); };
  }, []);
  if (list.length === 0) return null;
  return (
    <div className="yn-toaster" role="region" aria-label="تنبيهات" aria-live="polite">
      {list.map((item) => (
        <div key={item.id} className={`yn-toast is-${item.kind}`} role={item.kind === 'error' ? 'alert' : 'status'}>
          <span className="yn-toast-icon" aria-hidden="true">
            {item.kind === 'error' ? <AlertTriangle size={17} /> : item.kind === 'success' ? <CheckCircle2 size={17} /> : <Info size={17} />}
          </span>
          <span className="yn-toast-text">{item.text}</span>
          {item.action && (
            <button type="button" className="yn-toast-action" onClick={() => { dismiss(item.id); item.action?.onClick(); }}>
              {item.action.label}
            </button>
          )}
          <button type="button" className="yn-toast-close" aria-label="إغلاق التنبيه" onClick={() => dismiss(item.id)}>
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
