'use client';
import {useRef,useState} from 'react';
import {MAX_BYTES,previewCsv,type CsvPreviewRow} from '@/lib/server/csv-review-preview.cjs';

const fields:Record<string,string>={NAME:'الاسم',CATEGORY:'التصنيف',ADDRESS:'العنوان',PHONE:'الهاتف',HOURS:'المواعيد',DESCRIPTION:'الوصف',COLUMN_COUNT:'عدد الأعمدة'};
const categories:Record<string,string>={restaurant:'مطعم',cafe:'كافيه',entertainment:'ترفيه'};

// Preview only: the selected file remains in this browser and is never uploaded.
// This component intentionally has no save or import capability.
export default function CsvReviewPreview(){
 const [rows,setRows]=useState<CsvPreviewRow[]>([]),[message,setMessage]=useState(''),[fileName,setFileName]=useState('');
 const selection=useRef(0);
 async function choose(file?:File){
  const current=++selection.current;setRows([]);setMessage('');setFileName('');
  if(!file)return;
  if(file.size>MAX_BYTES){setMessage('الملف أكبر من ١ ميجابايت.');return}
  try{
   const bytes=new Uint8Array(await file.arrayBuffer());if(current!==selection.current)return;
   const result=previewCsv(bytes);
   if(!result.length){setMessage('الملف لا يحتوي على أماكن للمعاينة.');return}
   setRows(result);setFileName(file.name);
  }catch{if(current===selection.current)setMessage('تعذّرت قراءة الملف. تأكد من ترميز UTF-8 والأعمدة الستة وترتيبها وصيغة CSV الصحيحة. الحد ٥٠٠ صف.')}
 }
 const good=rows.filter(row=>row.errors.length===0).length;
 return <section className="csv-preview" aria-labelledby="csv-preview-title">
  <h2 id="csv-preview-title">معاينة ملف CSV التجريبية</h2>
  <p><strong>معاينة على جهازك فقط:</strong> الملف لا يُرسل أو يُحفظ، ولن تُضاف أماكن. لا تستخدم بيانات حقيقية في بيئة الاختبار.</p>
  <p>الأعمدة بالترتيب: <code dir="ltr">name,category,address,phone,hours,description</code>. التصنيف: restaurant أو cafe أو entertainment. الحد ١ ميجابايت و٥٠٠ صف.</p>
  <p><a className="csv-template-link" href="/templates/places-import.csv" download="yalla-nakhrog-places-template.csv">تنزيل قالب CSV الفارغ</a> — يحتوي على أسماء الأعمدة فقط، دون أماكن.</p>
  <label className="csv-preview-file">اختر ملف CSV<input type="file" accept=".csv,text/csv" onChange={event=>void choose(event.currentTarget.files?.[0])}/></label>
  <p role="status" aria-live="polite">{message||(rows.length?`الملف: ${fileName} — ${good} صالح، ${rows.length-good} به أخطاء.`:'')}</p>
  {rows.length>0&&<div className="csv-preview-list">{rows.map(row=><article key={row.line} className="csv-preview-row">
   <h3>السطر {row.line} · {row.errors.length?'يحتاج تصحيحًا':'صالح للمعاينة'}</h3>
   {row.errors.length?<p>تحقق من: {row.errors.map(error=>fields[error]||'بيانات السطر').join('، ')}.</p>:row.value&&<dl>
    <div><dt>الاسم</dt><dd>{row.value.name}</dd></div><div><dt>التصنيف</dt><dd>{categories[row.value.category]||row.value.category}</dd></div>
    <div><dt>العنوان</dt><dd>{row.value.address||'—'}</dd></div><div><dt>الهاتف</dt><dd dir="auto">{row.value.phone||'—'}</dd></div>
    <div><dt>المواعيد</dt><dd>{row.value.hours||'—'}</dd></div><div><dt>الوصف</dt><dd>{row.value.description||'—'}</dd></div>
   </dl>}
  </article>)}</div>}
 </section>;
}
