'use client';
// آخر خط دفاع: لو حصل خطأ غير متوقع في أي مكان، المستخدم يشوف شاشة مفهومة
// فيها زرار «جرّب تاني» ورجوع للرئيسية — بدل شاشة بيضا أو صفحة كسر.
export default function GlobalError({error, reset}: {error: Error & {digest?: string}; reset: () => void}) {
  return (
    <html lang="ar" dir="rtl">
      <body style={{margin: 0, fontFamily: 'system-ui, sans-serif', background: '#fffaf4', color: '#3f3934', display: 'grid', placeItems: 'center', minHeight: '100vh', padding: 24}}>
        <div style={{maxWidth: 420, textAlign: 'center', background: '#fff', border: '1px solid #eee4df', borderRadius: 20, padding: 28, boxShadow: '0 18px 40px rgba(41,44,41,.08)'}}>
          <div style={{fontSize: 34, marginBottom: 8}}>🙏</div>
          <h1 style={{margin: '0 0 8px', fontSize: 20}}>حصلت مشكلة مؤقتة</h1>
          <p style={{margin: '0 0 18px', fontSize: 14, lineHeight: 1.9, color: '#7d726b'}}>مش مشكلة عندك — جرّب تحديث الصفحة، ولو استمرت ابعتلنا.</p>
          <div style={{display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap'}}>
            <button type="button" onClick={() => reset()} style={{background: '#8b3034', color: '#fff', border: 0, borderRadius: 10, padding: '10px 18px', fontSize: 14, fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer'}}>جرّب تاني</button>
            <a href="/" style={{border: '1.5px solid #eadfd7', color: '#8b3034', borderRadius: 10, padding: '10px 18px', fontSize: 14, fontWeight: 800, textDecoration: 'none'}}>الرئيسية</a>
          </div>
        </div>
      </body>
    </html>
  );
}
