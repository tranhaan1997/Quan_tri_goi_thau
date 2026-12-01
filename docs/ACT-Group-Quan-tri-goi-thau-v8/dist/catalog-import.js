'use strict';
const importParents={workitems:'Mã hạng mục cha'};
function catalogHeaders(type) {
  return registers[type].fields.map(field=>({...field,heading:field.key==='parentId'?importParents[type]:field.label}));
}
function downloadCatalogTemplate(type) {
  const cells=catalogHeaders(type).map(field=>'"'+field.heading.replaceAll('"','""')+'"');
  const url=URL.createObjectURL(new Blob(['\ufeff'+cells.join(',')+'\r\n'],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;
  link.download='ACT-'+type+'-mau.csv';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function csvRows(raw) {
  const text=raw.replace(/^\ufeff/,'').replace(/^sep=.\r?\n/i,'');
  const first=text.split(/\r?\n/,1)[0];
  const sep=(first.match(/\t/g)||[]).length?'\t':((first.match(/;/g)||[]).length>(first.match(/,/g)||[]).length?';':',');
  const rows=[];
  let row=[], cell='',quoted=false;
  for(let i=0;i<text.length;i++) {
    const char=text[i];
    if(quoted&&char==='"'&&text[i+1]==='"') { cell+='"'; i++; }
    else if(char==='"'&&(quoted||!cell)) quoted=!quoted;
    else if(!quoted&&char===sep) { row.push(cell); cell=''; }
    else if(!quoted&&(char==='\n'||char==='\r')) {
      if(char==='\r'&&text[i+1]==='\n') i++;
      rows.push([...row,cell]); row=[]; cell='';
    } else cell+=char;
  }
  if(quoted) throw Error('CSV có ô văn bản chưa đóng dấu ngoặc kép.');
  if(cell||row.length) rows.push([...row,cell]);
  return rows;
}
const decodeSheet=new TextDecoder();
function spreadsheetZip(buffer) {
  const zip=new DataView(buffer);
  const u16=i=>zip.getUint16(i,true);
  const u32=i=>zip.getUint32(i,true);
  let footer=zip.byteLength-22;
  const end=Math.max(0,footer-65535);
  while(footer>=end&&u32(footer)!==0x06054b50) footer--;
  if(footer<end) throw Error('Không đọc được cấu trúc tệp XLSX.');
  const entries=new Map();
  let i=u32(footer+16);
  for(let n=0;n<u16(footer+10);n++) {
    if(u32(i)!==0x02014b50) throw Error('Danh mục tệp XLSX không hợp lệ.');
    const nameLength=u16(i+28);
    const name=decodeSheet.decode(new Uint8Array(buffer,i+46,nameLength));
    entries.set(name,{method:u16(i+10),length:u32(i+20),uncompressed:u32(i+24),local:u32(i+42)});
    i+=46+nameLength+u16(i+30)+u16(i+32);
  }
  return async function read(name) {
    const file=entries.get(name);
    if(!file) return null;
    if(file.uncompressed>8*1024*1024) throw Error('Một thành phần của tệp Excel vượt 8 MB.');
    if(u32(file.local)!==0x04034b50) throw Error('Một thành phần của tệp Excel không hợp lệ.');
    const offset=file.local+30+u16(file.local+26)+u16(file.local+28);
    const bytes=new Uint8Array(buffer,offset,file.length);
    if(file.method===0) return decodeSheet.decode(bytes);
    if(file.method!==8||!globalThis.DecompressionStream) throw Error('Trình duyệt không đọc được kiểu nén của tệp Excel. Hãy lưu dưới dạng CSV UTF-8.');
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const decoder=new TextDecoder();
    let text='', total=0;
    while(true) {
      const chunk=await stream.read();
      if(chunk.done) return text+decoder.decode();
      total+=chunk.value.byteLength;
      if(total>8*1024*1024) { await stream.cancel(); throw Error('Dữ liệu Excel đã giải nén vượt 8 MB.'); }
      text+=decoder.decode(chunk.value,{stream:true});
    }
  };
}
async function excelRows(file) {
  const read=spreadsheetZip(await file.arrayBuffer());
  const xml=async path=>{
    const raw=await read(path);
    if(raw===null) return null;
    const doc=new DOMParser().parseFromString(raw,'application/xml');
    if(doc.querySelector('parsererror')) throw Error('Nội dung trang tính không hợp lệ.');
    return doc;
  };
  const [workbook,rel,strings]=await Promise.all([xml('xl/workbook.xml'),xml('xl/_rels/workbook.xml.rels'),xml('xl/sharedStrings.xml')]);
  const sheet=workbook?.getElementsByTagNameNS('*','sheet')[0];
  const ref=sheet?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')||sheet?.getAttribute('r:id');
  const path=rel&&[...rel.getElementsByTagNameNS('*','Relationship')].find(node=>node.getAttribute('Id')===ref)?.getAttribute('Target');
  const sheetXml=await xml(path?path.startsWith('/')?path.slice(1):'xl/'+path:'xl/worksheets/sheet1.xml');
  if(!sheetXml) throw Error('Không tìm thấy trang tính đầu tiên.');
  const textParts=node=>[...node.getElementsByTagNameNS('*','t')].map(t=>t.textContent).join('');
  const shared=strings?[...strings.getElementsByTagNameNS('*','si')].map(textParts):[];
  return [...sheetXml.getElementsByTagNameNS('*','row')].map(row=>{
    const cells=[];
    for(const cell of row.getElementsByTagNameNS('*','c')) {
      const letters=/^[A-Z]+/.exec(cell.getAttribute('r')||'')?.[0];
      const col=letters?[...letters].reduce((n,letter)=>n*26+letter.charCodeAt(0)-64,0)-1:cells.length;
      if(col>255) continue;
      const type=cell.getAttribute('t');
      const raw=cell.getElementsByTagNameNS('*','v')[0]?.textContent||'';
      cells[col]=type==='s'?shared[Number(raw)]||'':type==='inlineStr'?textParts(cell):raw;
    }
    return Array.from(cells,x=>x||'');
  });
}
const headerToken=text=>normalized(text).replace(/[^a-z0-9]/g,'');
function stageCatalog(type,p,rows) {
  const nonempty=rows.map((cells,i)=>({cells,line:i+1})).filter(row=>row.cells.some(x=>String(x).trim()));
  if(nonempty.length<2) throw Error('Tệp cần có dòng tiêu đề và ít nhất một dòng dữ liệu.');
  if(nonempty.length>2001) throw Error('Mỗi lần nhập tối đa 2.000 dòng.');
  const headings=nonempty[0].cells.map(headerToken);
  const config=catalogHeaders(type);
  const schema=config.map(field=>({...field,column:headings.findIndex(h=>[field.heading,field.key].map(headerToken).includes(h))}));
  const missing=schema.filter(f=>f.required&&f.column<0).map(f=>f.heading);
  if(missing.length) throw Error('Thiếu cột: '+missing.join(', ')+'. Tải mẫu để xem tên cột.');
  const pending=[];
  const skipped=[];
  const current=projectRows(p.id,type);
  const byCode=new Map(current.filter(r=>r.code).map(r=>[normalized(r.code),r.id]));
  const titles=new Set(current.map(r=>normalized(r.title)));
  for(const {cells,line} of nonempty.slice(1)) {
    try {
      const values={};
      for(const field of schema.filter(f=>f.column>=0)) {
        const original=String(cells[field.column]??'').trim();
        values[field.key]=field.type==='select'?(field.options.find(x=>normalized(x)===normalized(original))||original):original;
      }
      if((values.code&&byCode.has(normalized(values.code)))||(type==='terms'&&titles.has(normalized(values.title)))) {
        skipped.push(line);
        continue;
      }
      const parentCode=values.parentId;
      delete values.parentId;
      const parsed=validatedFields(values,registers[type].fields);
      const row={...parsed,id:id(),project:p.id,type};
      if(row.code) byCode.set(normalized(row.code),row.id);
      titles.add(normalized(row.title));
      pending.push({row,line,parentCode});
    } catch(e) { throw Error('Dòng '+line+' · '+e.message); }
  }
  for(const entry of pending) {
    if(!entry.parentCode) continue;
    entry.row.parentId=byCode.get(normalized(entry.parentCode));
    if(!entry.row.parentId) throw Error('Dòng '+entry.line+' · Không tìm thấy mã hạng mục cha.');
  }
  const added=pending.map(x=>x.row);
  for(const entry of pending) {
    try { checks(type,entry.row,p,undefined,added); }
    catch(e) { throw Error('Dòng '+entry.line+' · '+e.message); }
  }
  return {added,skipped};
}
function catalogImporter(type,p) {
  if(!p||p.demo||!catalogTypes.includes(type)) return;
  const base=loadedRaw;
  modal('Nhập '+registers[type].label.toLocaleLowerCase('vi'),
    '<p class="dialog-text">Dùng CSV UTF-8 hoặc XLSX có dòng tiêu đề theo mẫu. Với Excel, Site đọc trang tính đầu tiên. Các mã đã có được bỏ qua.</p>'+
    '<div class="actions storage-actions">'+btn('catalog-template','Tải mẫu CSV','download',dataType(type))+'</div>'+
    '<label class="field catalog-upload"><span>Tệp danh mục</span><input type="file" accept=".csv,.xlsx,text/csv" data-catalog-file></label>'+
    '<p class="notes" data-import-summary>Chọn tệp để xem kết quả trước khi nhập.</p>',
    ()=>{
      if(base!==loadedRaw) throw Error('Dữ liệu đã thay đổi. Mở lại danh mục để nhập.');
      if(!preview?.added.length) throw Error('Chưa có dòng mới hợp lệ.');
      const entry={at:new Date().toISOString(),project:p.id,code:p.code||'',action:'Nhập '+registers[type].label,detail:preview.added.length+' dòng mới'};
      save(parseBackup({...db,items:[...db.items,...preview.added],history:[...db.history,entry].slice(-1000)}),
        'Đã nhập '+preview.added.length+' dòng danh mục.');
    },{submit:'Nhập danh mục'});
  const upload=dialog.querySelector('[data-catalog-file]');
  const summary=dialog.querySelector('[data-import-summary]');
  const submit=dialog.querySelector('button[type=submit]');
  let preview;
  let revision=0;
  submit.disabled=true;
  upload.addEventListener('change',async()=>{
    const file=upload.files[0];
    const token=++revision;
    preview=undefined;
    submit.disabled=true;
    if(!file) return;
    summary.textContent='Đang đọc danh mục…';
    try {
      if(file.size>8*1024*1024) throw Error('Tệp vượt 8 MB.');
      const rows=file.name.toLowerCase().endsWith('.xlsx')?await excelRows(file):csvRows(await file.text());
      if(token!==revision) return;
      preview=stageCatalog(type,p,rows);
      summary.textContent=preview.added.length+' dòng mới · '+preview.skipped.length+' dòng trùng được bỏ qua.';
      submit.disabled=!preview.added.length;
    } catch(e) {
      if(token===revision) summary.textContent=e instanceof RangeError?'Cấu trúc tệp Excel không hợp lệ.':e.message;
    }
  });
}
