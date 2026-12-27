'use client';
import {useEffect, useRef} from 'react';
import {AlertTriangle, X} from 'lucide-react';

type Props = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

// PR #72: branded replacement for the browser's native confirm() dialogs
// (the ugly dark system popup). Reuses the site modal shell, focuses the
// confirm action, closes on Escape or backdrop click.
export default function ConfirmDialog({open, title, message, confirmLabel = 'تأكيد', cancelLabel = 'إلغاء', danger, busy, onConfirm, onClose}: Props) {
  const confirmRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!open) return;
    confirmRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
    <div className="modal" onClick={(e) => e.stopPropagation()}>
      <button type="button" className="modal-close" onClick={onClose} aria-label="إغلاق"><X size={20}/></button>
      <span className="modal-spark" aria-hidden="true"><AlertTriangle size={30}/></span>
      <h2>{title}</h2>
      <p>{message}</p>
      <div className="yn-confirm-actions">
        <button type="button" className={`yn-confirm-ok${danger ? ' is-danger' : ''}`} ref={confirmRef} disabled={busy} onClick={onConfirm}>{confirmLabel}</button>
        <button type="button" className="yn-confirm-cancel" disabled={busy} onClick={onClose}>{cancelLabel}</button>
      </div>
    </div>
  </div>;
}
