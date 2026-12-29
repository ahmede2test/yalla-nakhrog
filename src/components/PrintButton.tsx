'use client';

// Print helper for the in-place QR card. Pure browser API, no state.
export default function PrintButton() {
  return (
    <button type="button" className="qr-print" onClick={() => window.print()}>
      طباعة / حفظ PDF
    </button>
  );
}
