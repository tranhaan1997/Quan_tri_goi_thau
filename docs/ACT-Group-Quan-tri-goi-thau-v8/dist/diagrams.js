'use strict';
const diagramKinds=['Mối quan hệ','Tổ chức quản lý'];
const diagramColors={Xanh:'#17618e',Cam:'#e77218',Lục:'#44886b',Vàng:'#b98c1d',Đỏ:'#c73343',Xám:'#58677a'};
const diagramFields=[choice('diagram','Sơ đồ',diagramKinds)];
registers.diagramNode=define('Các khối trên sơ đồ','Thêm khối / phân khu','users',['title','diagram','kind','color'],[
 title('Tên khối / Tiêu đề thay thế'),...diagramFields,choice('kind','Loại khối',['Đơn vị / Bộ phận','Phân khu']),
 choice('color','Màu sắc',Object.keys(diagramColors)),areaNote('body','Nội dung / Chức năng (để trống để lấy từ liên kết)'),
 refField('partnerId','Liên kết đơn vị tham gia','partners'),refField('departmentId','Liên kết bộ phận','departments'),refField('personId','Liên kết nhân sự','people'),
 choice('useSource','Tiêu đề hiển thị',['Tên khối đã nhập','Tên từ dữ liệu liên kết']),
 qty('x','Vị trí ngang X (0–2400)',true),qty('y','Vị trí dọc Y (0–2400)',true),qty('width','Chiều rộng (180–1500)',true),qty('height','Chiều cao (80–1800)',true),desc('Ghi chú nguồn / tình trạng xác minh')]);
registers.diagramEdge=define('Các đường nối trên sơ đồ','Thêm đường nối','trend',['title','diagram','fromNode','toNode','relation'],[
 title('Nhãn quan hệ'),...diagramFields,refField('fromNode','Từ khối','diagramNode',true),refField('toNode','Đến khối','diagramNode',true),
 choice('relation','Loại quan hệ',['Chỉ đạo / Báo cáo','Hợp đồng','Phối hợp','Hỗ trợ / Giám sát','Khác']),
 choice('lineStyle','Kiểu nét',['Liền','Đứt']),choice('direction','Hướng mũi tên',['Một chiều','Hai chiều','Không mũi tên']),
 choice('route','Dạng đường',['Thẳng','Gấp khúc']),choice('fromPort','Điểm nối đầu',['Trên','Dưới','Trái','Phải']),choice('toPort','Điểm nối cuối',['Trên','Dưới','Trái','Phải']),
 f('labelDx','Dịch nhãn ngang','signed'),f('labelDy','Dịch nhãn dọc','signed'),desc()]);
Object.assign(featureLabels,{diagram:'Sơ đồ',color:'Màu',fromNode:'Từ khối',toNode:'Đến khối',relation:'Quan hệ'});
function diagramRules(type,r){
 if(type==='diagramNode'){
  if(r.x<0||r.y<0||r.x>2400||r.y>2400||r.width<180||r.width>1500||r.height<80||r.height>1800)throw Error('Vị trí hoặc kích thước ngoài phạm vi cho phép.');
  if(['partnerId','departmentId','personId'].filter(k=>r[k]).length>1)throw Error('Mỗi khối chỉ liên kết một đơn vị, bộ phận hoặc nhân sự.');
 }
 if(type==='diagramEdge'&&r.fromNode===r.toNode)throw Error('Hai đầu đường nối phải là hai khối khác nhau.');
}
function validateDiagramLinks(items){
 const map=new Map(items.map(r=>[r.id,r]));
 for(const e of items.filter(r=>r.type==='diagramEdge'))for(const key of ['fromNode','toNode']){
  const n=map.get(e[key]);if(n?.kind==='Phân khu'||n?.diagram!==e.diagram)throw Error('Đường nối phải nối các khối thông tin trong cùng sơ đồ.');
 }
}
function diagramSource(n){return lookup(n.partnerId||n.departmentId||n.personId);}
function diagramInfo(n){const s=diagramSource(n);return {title:n.useSource==='Tên từ dữ liệu liên kết'&&s?shortRow(s):n.title,body:n.body||s?.duty||'',staff:n.departmentId?projectRows(n.project,'people').filter(r=>r.parentId===n.departmentId).map(r=>[r.fullName||r.title,r.kind].filter(Boolean).join(' · ')).join('\n'):''};}
function diagramPort(n,side){return side==='Trên'?[n.x+n.width/2,n.y]:side==='Dưới'?[n.x+n.width/2,n.y+n.height]:side==='Trái'?[n.x,n.y+n.height/2]:[n.x+n.width,n.y+n.height/2];}
function diagramSvg(p,kind,nodes,edges){
 const width=Math.max(1500,...nodes.map(n=>n.x+n.width+40)),height=Math.max(800,...nodes.map(n=>n.y+n.height+40));
 const prefix=kind===diagramKinds[0]?'rel':'org';
 let svg='<svg xmlns="http://www.w3.org/2000/svg" class="diagram-svg" data-project="'+esc(p.id)+'" data-diagram="'+esc(kind)+'" viewBox="0 0 '+width+' '+height+'" style="width:100%;height:auto" role="group" aria-label="'+esc(kind)+'"><defs><marker id="'+prefix+'-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" fill="#52667a"/></marker></defs>';
 const card=n=>{const zone=n.kind==='Phân khu',c=diagramColors[n.color]||diagramColors.Xanh,info=diagramInfo(n);return '<g data-node="'+esc(n.id)+'" transform="translate('+n.x+' '+n.y+')"><rect width="'+n.width+'" height="'+n.height+'" rx="18" fill="'+(zone?c+'15':'#fff')+'" stroke="'+c+'" stroke-width="'+(zone?1:2)+'" '+(zone?'stroke-dasharray="8 6"':'')+'/>'+(zone?'':'<path d="M18 0 H'+(n.width-18)+' Q'+n.width+' 0 '+n.width+' 18 V52 H0 V18 Q0 0 18 0" fill="'+c+'"/>')+'<foreignObject x="12" y="8" width="'+(n.width-24)+'" height="'+(n.height-16)+'"><div xmlns="http://www.w3.org/1999/xhtml" style="font-family:Arial,sans-serif;color:'+(zone?c:'#243a50')+';height:100%;overflow:auto;box-sizing:border-box"><button data-act="inspect" data-id="'+esc(n.id)+'" style="background:none;border:0;color:'+(zone?c:'white')+';font:700 17px Arial;cursor:pointer;text-align:left;min-height:36px;width:100%">'+esc(info.title)+'</button>'+(!zone?'<div style="font-size:15px;line-height:1.5;white-space:pre-wrap;padding:14px 6px">'+esc(info.body)+(info.staff?'\n\n'+esc(info.staff):'')+'</div>':'')+'</div></foreignObject>'+(p.demo?'':'<rect data-drag-node="'+esc(n.id)+'" x="'+(n.width-24)+'" y="'+(n.height-24)+'" width="20" height="20" rx="4" fill="'+c+'" opacity=".6" style="cursor:move;touch-action:none"><title>Kéo để di chuyển khối</title></rect>')+'</g>';};
 svg+=nodes.filter(n=>n.kind==='Phân khu').map(card).join('');
 let labels='';
 for(const e of edges){const a=nodes.find(n=>n.id===e.fromNode),b=nodes.find(n=>n.id===e.toNode);if(!a||!b)continue;const [x1,y1]=diagramPort(a,e.fromPort),[x2,y2]=diagramPort(b,e.toPort);const mid=(y1+y2)/2;const horizontal=['Trái','Phải'].includes(e.fromPort)&&['Trái','Phải'].includes(e.toPort);const elbow=e.fromPort===e.toPort?(e.fromPort==='Trái'?Math.min(x1,x2)-35:Math.max(x1,x2)+35):(x1+x2)/2;const d=e.route==='Gấp khúc'?(horizontal?'M'+x1+' '+y1+' H'+elbow+' V'+y2+' H'+x2:'M'+x1+' '+y1+' V'+mid+' H'+x2+' V'+y2):'M'+x1+' '+y1+' L'+x2+' '+y2;
 svg+='<path d="'+d+'" fill="none" stroke="#52667a" stroke-width="2.5" '+(e.lineStyle==='Đứt'?'stroke-dasharray="9 7" ':'')+(e.direction!=='Không mũi tên'?'marker-end="url(#'+prefix+'-arrow)" ':'')+(e.direction==='Hai chiều'?'marker-start="url(#'+prefix+'-arrow)" ':'')+'/>';
 labels+='<g data-act="inspect" data-id="'+esc(e.id)+'" style="cursor:pointer"><title>Sửa đường nối</title><text x="'+((x1+x2)/2+(e.labelDx||0))+'" y="'+((y1+y2)/2+(e.labelDy||0))+'" text-anchor="middle" fill="#243a50" stroke="white" stroke-width="7" paint-order="stroke" style="font:14px Arial">'+esc(e.title)+'</text></g>';
 }
 return svg+nodes.filter(n=>n.kind!=='Phân khu').map(card).join('')+labels+'</svg>';
}
function diagramPanel(p,kind){const nodes=projectRows(p.id,'diagramNode').filter(n=>n.diagram===kind),edges=projectRows(p.id,'diagramEdge').filter(n=>n.diagram===kind);
 const data=dataId(p.id)+' data-diagram="'+esc(kind)+'"';
 const controls=(p.demo?'':btn('diagram-template','Thêm mẫu theo ảnh','plus',data)+btn('diagram-existing','Tạo từ dữ liệu hiện có','users',data))+btn('diagram-zoom','− Thu nhỏ','',data+' data-zoom="out"')+btn('diagram-zoom','+ Phóng to','',data+' data-zoom="in"')+btn('diagram-zoom','Vừa màn hình','',data+' data-zoom="fit"')+btn('diagram-zoom','100%','',data+' data-zoom="1"')+'<span class="diagram-zoom-level" role="status" aria-live="polite"></span>'+(nodes.length?btn('diagram-export','Tải SVG','download',data):'');
 const body='<div class="panel-body"><p class="notes">Nhấn tên khối hoặc nhãn đường nối để sửa. Kéo ô vuông ở góc dưới phải để di chuyển; trên điện thoại có thể nhập X/Y trong biểu mẫu. Mẫu theo ảnh là bản tham khảo, không tự xác nhận vai trò pháp lý.</p><div class="actions diagram-tools">'+controls+'</div></div>'+(nodes.length?'<div class="diagram-scroll" data-canvas="'+esc(kind)+'">'+diagramSvg(p,kind,nodes,edges)+'</div>':empty('Chưa thiết kế sơ đồ này. Chọn mẫu theo ảnh hoặc tạo từ dữ liệu đã khai báo.'));
 return panel(kind===diagramKinds[0]?'Sơ đồ mối quan hệ các đơn vị tham gia':'Sơ đồ tổ chức quản lý dự án của ACT',p.title,body);
}
function diagramNodes(p,kind,spec){return spec.map((s,i)=>({id:id(),project:p.id,type:'diagramNode',diagram:kind,title:s[0],x:s[1],y:s[2],width:s[3],height:s[4],color:s[5],kind:s[6]||'Đơn vị / Bộ phận',body:s[7]||'',useSource:'Tên khối đã nhập',notes:'Khung tham khảo theo ảnh; cần cập nhật theo dự án.'}));}
function diagramTemplate(p,kind){
 const relation=kind===diagramKinds[0];
 const specs=relation?[
 ['Quản lý chung dự án',30,25,1440,250,'Xanh','Phân khu'],['Phạm vi gói thầu',30,310,1440,760,'Lục','Phân khu'],
 ['PMU / Ban quản lý dự án',70,110,480,120,'Xanh','','Đại diện quản lý chung — cập nhật tên và đầu mối'],['Tổng thầu dự án',970,110,450,120,'Vàng'],
 ['Chủ đầu tư gói thầu',70,420,480,160,'Đỏ','','Tên pháp nhân / Đại diện / Thông tin liên hệ'],['Nhà thầu chính · ACT',970,420,450,160,'Cam','','Xác nhận pháp nhân ký hợp đồng theo hồ sơ thầu'],
 ['Tư vấn thiết kế',60,830,390,170,'Xanh'],['Tư vấn giám sát',560,830,390,170,'Lục'],['Nhà thầu phụ',1060,830,360,170,'Xám']
 ]:[
 ['Các bộ phận chức năng',25,390,680,960,'Xanh','Phân khu'],['Điều hành thi công trực tiếp',805,390,670,960,'Cam','Phân khu'],
 ['Ban Giám đốc dự án · ACT',500,25,500,115,'Xám','','Chỉ đạo tổng thể / Phê duyệt theo thẩm quyền'],['Ban Điều hành Dự án',500,220,500,115,'Xanh','','Điều phối nguồn lực, tiến độ và phối hợp các bộ phận'],
 ['Quản lý dự án · PM, QA/QC, Admin',55,470,620,300,'Xanh','','• Lập kế hoạch và quản lý nguồn lực\n• Quản lý chất lượng, đánh giá nhà cung cấp\n• Hỗ trợ thủ tục hành chính\n• Kiểm tra vật tư, thi công và nghiệm thu\n• Báo cáo và đảm bảo tiến độ'],
 ['Pháp lý & hoàn công quyết toán',55,825,620,190,'Lục','','• Đấu thầu, hợp đồng và phụ lục\n• Hoàn công, bàn giao và quyết toán'],
 ['Quản lý chi phí',55,1070,620,230,'Vàng','','• Lập dự toán và quản lý ngân sách\n• Hợp đồng thầu phụ, mua sắm, nhân công\n• Theo dõi chi phí và báo cáo sai lệch'],
 ['Chỉ huy trưởng công trình',850,470,570,130,'Cam','','Trực tiếp điều hành thi công tại công trường'],
 ['Giám sát thi công',920,690,500,100,'Cam'],['Giám sát ATLĐ & PCCN',920,860,500,100,'Cam'],['Các tổ / đội thi công',920,1030,500,100,'Cam','','Truyền dẫn / Kết nối / Cơ điện / Thiết bị'],['Nhà thầu phụ',920,1200,500,100,'Xám'],['Các bên phối hợp tại công trường',1530,470,400,220,'Lục','','CĐT / PMU / Tổng thầu / Tư vấn thiết kế / Tư vấn giám sát\nCập nhật đơn vị và đầu mối theo dự án']
 ];
 const nodes=diagramNodes(p,kind,specs),edges=[];
 const edge=(a,b,label,fromPort='Dưới',toPort='Trên',direction='Một chiều',lineStyle='Liền')=>edges.push({id:id(),project:p.id,type:'diagramEdge',diagram:kind,title:label,fromNode:nodes[a].id,toNode:nodes[b].id,fromPort,toPort,direction,lineStyle,route:'Thẳng',relation:label.includes('Hợp đồng')?'Hợp đồng':'Phối hợp',labelDx:0,labelDy:-8});
 if(relation){edge(2,3,'Quản lý / Giám sát chung','Phải','Trái','Hai chiều');edge(2,4,'Chấp thuận / Phối hợp','Dưới','Trên','Hai chiều','Đứt');edge(3,5,'Bàn giao mặt bằng');edge(4,5,'Hợp đồng thi công','Phải','Trái');edge(4,6,'Hợp đồng thiết kế');edge(4,7,'Hợp đồng giám sát');edge(6,5,'Phối hợp kỹ thuật','Phải','Trái');edge(7,5,'Giám sát chất lượng','Trên','Dưới');edge(5,8,'Giao thầu phụ');edge(7,8,'Giám sát chất lượng','Phải','Trái');}
 else{edge(2,3,'Chỉ đạo / Báo cáo');edge(3,4,'Điều phối');edge(3,7,'Điều hành');edge(4,7,'Hỗ trợ / Phối hợp','Phải','Trái','Hai chiều','Đứt');edge(4,5,'Phối hợp hồ sơ');edge(5,6,'Đối soát chi phí');edge(7,12,'Phối hợp tại công trường','Phải','Trái','Hai chiều');for(const b of [8,9,10,11]){edge(7,b,'Chỉ đạo','Trái','Trái');edges.at(-1).route='Gấp khúc';edges.at(-1).labelDx=-90;}}
 return [...nodes,...edges];
}
function diagramFromExisting(p,kind){const source=projectRows(p.id,kind===diagramKinds[0]?'partners':'departments');if(!source.length)throw Error('Chưa có đơn vị / bộ phận. Hãy khai báo trong danh sách bên dưới.');const map=new Map(source.map(r=>[r.id,r]));const levels=new Map();const depth=r=>{if(levels.has(r.id))return levels.get(r.id);levels.set(r.id,0);const d=map.has(r.parentId)?depth(map.get(r.parentId))+1:0;levels.set(r.id,d);return d;};source.forEach(depth);const counts=new Map(),ids=new Map();const nodes=source.map(r=>{const level=levels.get(r.id),col=counts.get(level)||0;counts.set(level,col+1);const n=diagramNodes(p,kind,[[r.title,40+col*430,40+level*300,380,220,level===0?'Xanh':'Cam']])[0];n[kind===diagramKinds[0]?'partnerId':'departmentId']=r.id;n.useSource='Tên từ dữ liệu liên kết';n.notes='Liên kết dữ liệu dự án';ids.set(r.id,n.id);return n;});const edges=source.filter(r=>ids.has(r.parentId)).map(r=>({id:id(),project:p.id,type:'diagramEdge',diagram:kind,title:'Quan hệ đã khai báo',fromNode:ids.get(r.parentId),toNode:ids.get(r.id),relation:kind===diagramKinds[0]?'Phối hợp':'Chỉ đạo / Báo cáo',lineStyle:'Liền',direction:'Một chiều',route:'Gấp khúc',fromPort:'Dưới',toPort:'Trên'}));return [...nodes,...edges];}
function diagramOrganization(p){return '<div class="stack">'+diagramKinds.map(k=>diagramPanel(p,k)).join('')+'<details class="panel diagram-details"><summary>Thiết kế tùy chỉnh · Khối và đường nối</summary>'+sectionRegister('diagramNode',p)+sectionRegister('diagramEdge',p)+'</details><details class="panel diagram-details"><summary>Dữ liệu nguồn · Đơn vị, bộ phận và nhân sự</summary>'+sectionRegister('partners',p)+panel('Khung bộ phận','Ban Giám đốc → Ban Điều hành Dự án → Bộ phận → Tổ / Đội','',p.demo?'':btn('seed-departments','Bổ sung bộ phận mẫu','plus',dataId(p.id)))+sectionRegister('departments',p)+sectionRegister('people',p)+'</details></div>';}
document.addEventListener('click',event=>{const el=event.target.closest('[data-act^="diagram-"]');if(!el)return;try{const p=lookup(el.dataset.id),kind=el.dataset.diagram;if(!p)return;const current=projectRows(p.id,'diagramNode').filter(n=>n.diagram===kind);
 if(['diagram-template','diagram-existing'].includes(el.dataset.act)){if(p.demo)return;if(current.length)throw Error('Sơ đồ đã có thiết kế. Hãy chỉnh các khối / đường nối hiện có; không ghi đè để tránh mất tùy chỉnh.');const rows=el.dataset.act==='diagram-template'?diagramTemplate(p,kind):diagramFromExisting(p,kind);modal('Tạo sơ đồ · '+kind,'<p class="dialog-text">Tạo '+rows.filter(r=>r.type==='diagramNode').length+' khối. Mẫu tham khảo cần cập nhật tên, nội dung và quan hệ theo thực tế. Không thay đổi danh sách đơn vị, nhân sự hoặc vai trò pháp lý đã có.</p>',()=>{if(projectRows(p.id,'diagramNode').some(n=>n.diagram===kind))throw Error('Sơ đồ đã được tạo.');change([...db.items,...rows],p,'Thiết kế sơ đồ',kind);dialog.close();},{submit:'Tạo sơ đồ'});}
 if(el.dataset.act==='diagram-zoom'){const svg=document.querySelector('svg[data-diagram="'+kind+'"]');if(svg){const action=el.dataset.zoom,current=Number(svg.dataset.scale)||1;diagramZoomState.set(p.id+'|'+kind,action==='fit'?'fit':action==='1'?1:Math.max(.03,Math.min(3,current*(action==='in'?1.25:.8))));applyDiagramZoom(svg,true);}}
 if(el.dataset.act==='diagram-export'){const svg=document.querySelector('svg[data-diagram="'+kind+'"]');if(!svg)return;const copy=svg.cloneNode(true);copy.querySelectorAll('[data-drag-node]').forEach(n=>n.remove());const blob=new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='ACT-so-do-'+(kind===diagramKinds[0]?'quan-he':'to-chuc')+'.svg';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 }catch(e){toast(e.message);}});
let diagramDrag=null;
document.addEventListener('pointerdown',e=>{const handle=e.target.closest('[data-drag-node]');if(!handle)return;const row=lookup(handle.dataset.dragNode);if(!row||isDemo(row)||storageIssue)return;const svg=handle.closest('svg'),rect=svg.getBoundingClientRect();diagramDrag={id:row.id,row,handle,group:handle.closest('g'),x:e.clientX,y:e.clientY,scale:svg.viewBox.baseVal.width/rect.width};handle.setPointerCapture(e.pointerId);e.preventDefault();});
document.addEventListener('pointermove',e=>{if(!diagramDrag)return;const d=diagramDrag;d.nextX=Math.round(Math.max(0,Math.min(2400,d.row.x+(e.clientX-d.x)*d.scale)));d.nextY=Math.round(Math.max(0,Math.min(2400,d.row.y+(e.clientY-d.y)*d.scale)));d.group.setAttribute('transform','translate('+d.nextX+' '+d.nextY+')');});
document.addEventListener('pointerup',()=>{const d=diagramDrag;diagramDrag=null;if(!d||d.nextX===undefined)return;try{change(db.items.map(r=>r.id===d.id?{...r,x:d.nextX,y:d.nextY}:r),lookup(d.row.project),'Di chuyển khối sơ đồ',d.row.title);}catch(e){render();toast(e.message);}});
document.addEventListener('pointercancel',()=>{diagramDrag=null;render();});

const diagramZoomState=new Map();
let diagramResizeObserver=null;
function fitDiagramScale(width,height,availableWidth,availableHeight){return Math.min(1,Math.max(1,availableWidth)/width,Math.max(1,availableHeight)/height);}
function applyDiagramZoom(svg,reset=false){
 const canvas=svg.closest('.diagram-scroll');if(!canvas)return;
 const available=Math.max(1,canvas.clientWidth-24);
 const maxHeight=Math.max(200,Math.min(850,window.innerHeight*.72));
 const state=diagramZoomState.get(svg.dataset.project+'|'+svg.dataset.diagram)||'fit';
 const box=svg.viewBox.baseVal;
 const scale=state==='fit'?fitDiagramScale(box.width,box.height,available,maxHeight-24):state;
 svg.style.width=(box.width*scale)+'px';svg.style.height=(box.height*scale)+'px';svg.dataset.scale=String(scale);
 canvas.style.maxHeight=maxHeight+'px';
 const label=canvas.closest('.panel').querySelector('.diagram-zoom-level');
 if(label)label.textContent=Math.round(scale*100)+'%'+(state==='fit'?' · Vừa màn hình':'');
 if(reset){canvas.scrollLeft=0;canvas.scrollTop=0;}
}
function syncDiagramZoom(){
 diagramResizeObserver?.disconnect();
 const svgs=document.querySelectorAll('.diagram-svg');
 svgs.forEach(svg=>applyDiagramZoom(svg));
 if(typeof ResizeObserver!=='undefined'){
  diagramResizeObserver=new ResizeObserver(()=>svgs.forEach(svg=>applyDiagramZoom(svg)));
  svgs.forEach(svg=>diagramResizeObserver.observe(svg.closest('.diagram-scroll')));
 }
}
window.addEventListener?.('resize',()=>document.querySelectorAll('.diagram-svg').forEach(svg=>applyDiagramZoom(svg)));
