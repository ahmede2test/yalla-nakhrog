'use client';
import {useState} from 'react';
import {FileUp} from 'lucide-react';

type Result={imported:number;submitted:number;failed:{line:number;error:string}[]};

// Owner CSV import: six columns (name,category,address,phone,hours,description).
// Valid rows are saved as this owner's places and submitted for review;
// nothing is published without an admin decision.
export default function CsvImport(){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[summary,setSummary]=useState<Result|null>(null),[fileName,setFileName]=useState('');
 async function choose(file?:File){
  setMessage('');setSummary(null);setFileName('');
  if(!file)return;
  if(file.size>1024*1024){setMessage('الملف أكبر من ١ ميجابايت.');return}
  setFileName(file.name);setBusy(true);
  try{
   const text=await file.text();
   const res=await fetch('/api/csv-import',{method:'POST',cache:'no-store',headers:{'Content-Type':'text/csv; charset=utf-8'},body:text});
   const data=await res.json().catch(()=>({}));
   if(res.status===401){setMessage('سجّل دخولك الأول من صفحة الحساب، وبعدين ارجع استورد الملف.');return}
   if(!res.ok)throw Error(typeof data?.error==='string'?data.error:'تعذّر استيراد الملف');
   setSummary(data as Result);
   setMessage(`تم استيراد ${data.imported} مكان وإرسال ${data.submitted} للمراجعة.`);
  }catch(err){setMessage(err instanceof Error?err.message:'تعذّر استيراد الملف')}finally{setBusy(false)}
 }
 return <div className="catalog-page"><div className="catalog-wrap"><section id="owner-csv" className="owner-workspace-card" aria-label="استيراد أماكن من ملف">
  <h2>استيراد أماكن من ملف CSV</h2>
  <p>الملف لازم يكون UTF-8 بأعمدة ستة بالترتيب ده في أول سطر: <span dir="ltr">name,category,address,phone,hours,description</span>. الأنواع المقبولة: <span dir="ltr">restaurant / cafe / entertainment</span>. الصفوف السليمة هتتحفظ وتتبعت للمراجعة، والصفوف غير السليمة هنبلغك بيها بسطرها.</p>
  <label><FileUp size={17}/> اختار ملف CSV<input type="file" accept=".csv,text/csv" disabled={busy} onChange={e=>void choose(e.target.files?.[0])}/></label>
  {fileName&&<p>الملف: {fileName}</p>}
  {busy&&<p role="status">جارٍ الاستيراد…</p>}
  {message&&<p role="status">{message}</p>}
  {summary&&summary.failed.length>0&&<ul>{summary.failed.map((f,i)=><li key={i}>سطر {f.line}: {f.error}</li>)}</ul>}
 </section></div></div>;
}
