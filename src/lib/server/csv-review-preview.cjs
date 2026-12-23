'use strict';
// Offline preview only: does not access users, databases, storage, or publication.
const MAX_BYTES=1024*1024,MAX_ROWS=500,MAX_CELL=3000;
const HEADERS=['name','category','address','phone','hours','description'];
const forbiddenName=/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/u;
const forbiddenText=/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u;
const spreadsheetFormula=/^[\s\u0000-\u001f]*[=+\-@]/u;
function previewCsv(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length>MAX_BYTES)throw Error('FILE_SIZE');
 let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{throw Error('INVALID_UTF8')}
 text=text.replace(/^\uFEFF/,'');if(text.includes('\0'))throw Error('NUL');
 const rows=[];let cells=[],cell='',quoted=false,closed=false,line=1,start=1;
 function pushCell(){if(cell.length>MAX_CELL)throw Error('CELL_SIZE');cells.push(cell);if(cells.length>HEADERS.length)throw Error('COLUMN_COUNT');cell='';closed=false}
 function pushRow(){pushCell();if(cells.some(c=>c!=='')){rows.push({line:start,cells});if(rows.length>MAX_ROWS+1)throw Error('ROW_COUNT')}cells=[];start=line+1}
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else{quoted=false;closed=true}}else{cell+=c;if(c==='\n')line++;else if(c==='\r'&&text[i+1]!=='\n')line++}if(cell.length>MAX_CELL)throw Error('CELL_SIZE');continue}
  if(c==='"'){if(cell||closed)throw Error('BAD_QUOTES');quoted=true;continue}
  if(c===','){pushCell();continue}
  if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;pushRow();line++;start=line;continue}
  if(closed)throw Error('BAD_QUOTES');cell+=c;if(cell.length>MAX_CELL)throw Error('CELL_SIZE');
 }
 if(quoted)throw Error('BAD_QUOTES');if(cells.length||cell||closed)pushRow();
 if(!rows.length)throw Error('EMPTY');const header=rows.shift().cells.map(c=>c.trim());
 if(header.length!==HEADERS.length||header.some((c,i)=>c!==HEADERS[i]))throw Error('HEADERS');
 return rows.map(({line,cells})=>{
  if(cells.length!==HEADERS.length)return {line,errors:['COLUMN_COUNT']};
  const [rawName,rawCategory,rawAddress,rawPhone,rawHours,rawDescription]=cells;
  const name=rawName.normalize('NFC').trim().replace(/\s+/gu,' '),category=rawCategory.trim();
  const clean=s=>s.replace(/\r\n?/g,'\n').normalize('NFC').trim();
  const address=clean(rawAddress),phone=rawPhone.normalize('NFC').trim(),hours=clean(rawHours),description=clean(rawDescription),errors=[];
  if(forbiddenName.test(rawName)||!name||name.length>80||!/[\p{L}\p{N}]/u.test(name)||spreadsheetFormula.test(rawName))errors.push('NAME');
  if(!['restaurant','cafe','entertainment'].includes(category))errors.push('CATEGORY');
  if(address.length>500||forbiddenText.test(rawAddress)||spreadsheetFormula.test(rawAddress))errors.push('ADDRESS');
  // Phone is not spreadsheet-safe: never export it to CSV/XLSX without escaping.
  if(phone.length>30||(phone&&!/^\+?[0-9\u0660-\u0669\u06f0-\u06f9 ()-]+$/u.test(phone)))errors.push('PHONE');
  if(hours.length>500||forbiddenText.test(rawHours)||spreadsheetFormula.test(rawHours))errors.push('HOURS');
  if(description.length>1000||forbiddenText.test(rawDescription)||spreadsheetFormula.test(rawDescription))errors.push('DESCRIPTION');
  return errors.length?{line,errors}:{line,errors:[],value:{name,category,address,phone,hours,description}};
 });
}
module.exports={previewCsv,HEADERS,MAX_BYTES,MAX_ROWS};
