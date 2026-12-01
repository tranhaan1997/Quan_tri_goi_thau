const fs=require('fs'),vm=require('vm'),assert=require('assert');
const ctx=vm.createContext({TextDecoder,console,Intl,Date,URL,Set,Map,crypto:require('crypto').webcrypto,document:{addEventListener(){},querySelector(){return {}}},window:{},setTimeout,clearTimeout});
for(const f of ['data.js','bid-timeline.js','workflow-data.js','workflow.js','catalog-import.js','raci.js','diagrams.js','app.js']){let s=fs.readFileSync('dist/'+f,'utf8');if(f==='app.js')s=s.slice(0,s.indexOf("document.addEventListener('click'"));vm.runInContext(s,ctx);}
vm.runInContext(`
const p={id:'p1',type:'project',title:'Test',client:'CĐT',stage:0};
const u={id:'u1',project:'p1',type:'partners',title:'ACT Telecom',kind:'Nhà thầu phụ'};
const r={id:'r1',project:'p1',type:'raci',title:'Nghiệm thu',status:'Dự thảo',rUnit:'u1',aUnit:'u1'};
const parsed=parseBackup({version:1,items:[p,u,r],history:[],showDemo:false});
if(parsed.items.length!==3||parsed.items[2].rUnit!=='u1')throw Error('Roundtrip failed');
db=parsed;
if(!raciModule(parsed.items[0]).includes('ACT Telecom'))throw Error('Matrix render failed');
if(!registerTable('raci',[r]).includes('ACT Telecom'))throw Error('Reference display failed');
function rejects(fn){let failed=false;try{fn();}catch(e){failed=true;}if(!failed)throw Error('Expected rejection');}
rejects(()=>raciRules('raci',{...r,status:'Đã xác nhận'}));
rejects(()=>raciRules('raciResult',{share:101}));
rejects(()=>raciRules('raciResult',{share:50}));
rejects(()=>parseBackup({version:1,items:[p,{...u,project:'p2'},r],history:[]}));
const valid={...r,status:'Đã xác nhận',output:'Biên bản nghiệm thu',owner:'Người kiểm tra',confirmed:'2026-11-29',link:'https://example.com/evidence'};
raciRules('raci',valid);
if(groups[1][1].slice(0,3).map(x=>x[0]).join(',')!=='docs,raci,organization')throw Error('Navigation order');
`,ctx);
console.log('PASS: RACI persistence, reference display, confirmation rules, allocation bounds, project isolation, navigation.');
vm.runInContext(`
const legacy=[{id:'root',project:'p1',type:'departments',title:'Ban Giám đốc / Ban Điều hành Dự án',kind:'Bộ phận',duty:'Nhiệm vụ đã nhập'},{id:'child',project:'p1',type:'departments',title:'Đảm bảo',parentId:'root'},{id:'person',project:'p1',type:'people',parentId:'root'},{id:'elsewhere',project:'p2',type:'departments',parentId:'root'}];
splitLegacyDepartments(legacy);
if(legacy.length!==5||legacy[0].title!=='Ban Giám đốc'||legacy[0].duty!=='Nhiệm vụ đã nhập'||legacy[2].parentId!=='root'||legacy[3].parentId!=='root')throw Error('Migration lost data');
if(legacy[1].parentId!==legacy[4].id||legacy[4].parentId!=='root')throw Error('Wrong hierarchy');
splitLegacyDepartments(legacy);if(legacy.length!==5)throw Error('Migration not idempotent');
`,ctx);
console.log('PASS: organization split, preserved personnel and duties, project isolation, idempotence.');
vm.runInContext(`
for(const kind of diagramKinds){
 const generated=diagramTemplate(p,kind);
 const payload=parseBackup({version:1,items:[p,...generated],history:[],showDemo:false});
 if(payload.items.length!==generated.length+1)throw Error('Diagram backup lost records');
 db=payload;
 const html=diagramOrganization(p);if(!html.includes('<svg')||!html.includes('marker-end'))throw Error('Diagram rendering failed');
 const nodes=generated.filter(r=>r.type==='diagramNode'),edges=generated.filter(r=>r.type==='diagramEdge');
 const broken=edges[0];let rejected=false;
 try{validateDiagramLinks([...nodes,{...broken,diagram:kind===diagramKinds[0]?diagramKinds[1]:diagramKinds[0]}]);}catch(e){rejected=true;}
 if(!rejected)throw Error('Cross-diagram edge accepted');
}
`,ctx);
console.log('PASS: both diagram templates, backup roundtrip, SVG rendering, cross-diagram validation.');
vm.runInContext(`
for(const [vw,vh] of [[320,568],[390,844],[844,390],[1366,768],[1920,1080]])for(const [w,h] of [[1510,1110],[1970,1390]]){
 const s=fitDiagramScale(w,h,vw-48,Math.max(200,Math.min(850,vh*.72))-24);
 if(w*s>vw-48+.01||h*s>Math.max(200,Math.min(850,vh*.72))-24+.01)throw Error('Fit exceeds viewport');
}
const label={textContent:''},testPanel={querySelector:()=>label};
const canvas={clientWidth:390,style:{},scrollLeft:90,scrollTop:100,closest:()=>testPanel};
const svg={dataset:{project:'zoom-test',diagram:'Mối quan hệ'},style:{},viewBox:{baseVal:{width:1510,height:1110}},closest:()=>canvas};
window.innerHeight=844;applyDiagramZoom(svg,true);
if(canvas.scrollLeft||canvas.scrollTop||!label.textContent.includes('Vừa màn hình'))throw Error('Fit reset');
const fitted=Number(svg.dataset.scale);
diagramZoomState.set('zoom-test|Mối quan hệ',fitted*1.25);applyDiagramZoom(svg);
if(Number(svg.dataset.scale)<=fitted)throw Error('Zoom in');
canvas.clientWidth=844;applyDiagramZoom(svg);
if(Number(svg.dataset.scale)!==fitted*1.25)throw Error('Manual zoom not preserved');
diagramZoomState.set('zoom-test|Mối quan hệ','fit');applyDiagramZoom(svg);
if(Number(svg.dataset.scale)<=fitted)throw Error('Fit not recalculated after resize');
`,ctx);
console.log('PASS: fit at phone/landscape/desktop sizes, zoom, resize, reset.');
