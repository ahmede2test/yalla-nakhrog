'use strict';
// Offline validation only. No database writes, network access, or publication.
// File and row caps apply before parsing so admin uploads can be rejected early.
const MAX_BYTES=1024*1024, MAX_ROWS=500, MAX_COLUMNS=8, MAX_CELL=3000;
const HEADERS=['name','category','address','description'];
const categories=new Set(['restaurant','cafe','entertainment']);
function parseCsv(buffer){
 if(!Buffer.isBuffer(buffer)||buffer.length>MAX_BYTES)throw Error('FILE_SIZE');
 let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(buffer)}catch{throw Error('INVALID_UTF8')}
 text=text.replace(/^\uFEFF/,'');if(text.includes('\0'))throw Error('NUL');
 const rows=[];let row=[],cell='',quoted=false,closed=false;
 function pushCell(){if(cell.length>MAX_CELL)throw Error('CELL_SIZE');row.push(cell);cell='';closed=false;if(row.length>MAX_COLUMNS)throw Error('COLUMN_COUNT')}
 function pushRow(){pushCell();if(row.some(c=>c!=='')){rows.push(row);if(rows.length>MAX_ROWS+1)throw Error('ROW_COUNT')}row=[]}
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else{quoted=false;closed=true}}else{cell+=c}if(cell.length>MAX_CELL)throw Error('CELL_SIZE');continue}
  if(c==='"'){if(cell||closed)throw Error('BAD_QUOTES');quoted=true;continue}
  if(c===','){pushCell();continue}
  if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;pushRow();continue}
  if(closed)throw Error('BAD_QUOTES');cell+=c;if(cell.length>MAX_CELL)throw Error('CELL_SIZE');
 }
 if(quoted)throw Error('BAD_QUOTES');if(row.length||cell||closed)pushRow();if(!rows.length)throw Error('EMPTY');
 const header=rows.shift().map(c=>c.trim());if(header.length!==HEADERS.length||header.some((x,i)=>x!==HEADERS[i]))throw Error('HEADERS');
 return rows.map((values,i)=>{
  if(values.length!==HEADERS.length)throw Error(`ROW_${i+2}_COLUMNS`);
  const [name,category,address,description]=values.map(x=>x.trim());
  // CSV exported to spreadsheet software must not become an executable formula.
  if([name,category,address,description].some(x=>/^[\s\u0000-\u001f]*[=+\-@]/u.test(x)))throw Error(`ROW_${i+2}_FORMULA`);
  if(!name||name.length>120||!categories.has(category)||address.length>300||description.length>3000)throw Error(`ROW_${i+2}_INVALID`);
  return {name,category,address,description};
 });
}
module.exports={parseCsv,MAX_BYTES,MAX_ROWS};
