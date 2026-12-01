'use strict';
const paths = {
  grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 12h8m-8 4h8"/>',
  box:'<path d="m3 8 9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5m-9 5v8M7.5 5.5l9 5"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-12 5h2m3 0h2"/>',
  users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4m-3-12a4 4 0 0 1 0 8"/><circle cx="9" cy="7" r="4"/>',
  shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
  check:'<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M9 4V2h6v2m-7 9 3 3 5-5"/>',
  wallet:'<path d="M20 8V6a2 2 0 0 0-2-2H6a3 3 0 0 0 0 6h14m-17-3v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8a1 1 0 0 0-1-1m1 3h-5a2 2 0 0 0 0 4h5"/>',
  history:'<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  edit:'<path d="m15 5 4 4M4 20l4-.5L20 7l-4-4L4 15z"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  alert:'<path d="m12 3 10 18H2zM12 9v5m0 3h.01"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  download:'<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>',
  upload:'<path d="M12 16V4m-4 4 4-4 4 4M4 16v4h16v-4"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  trend:'<path d="m3 17 6-6 4 4 7-8m-5 0h5v5"/>'
};
const icon = name => '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">'+(paths[name]||'')+'</svg>';
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normalized = value => String(value ?? '').toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d');
const num = value => Number.isFinite(value) ? value : 0;
const vnd = n => new Intl.NumberFormat('vi-VN',{maximumFractionDigits:3}).format(n);
const tvnd = n => new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2}).format(n/1e9)+' tỷ';
const dateText = value => value ? value.split('-').reverse().join('/') : '—';
const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
const id = () => globalThis.crypto?.randomUUID?.() ?? 'act-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const storage = 'act-construction-store-v1';
const recoveryStorage = storage + '-recovery';
const unreadableStorage = storage + '-unreadable';
const siteUrl = 'https://act-quan-tri-xay-lap.sunlitgull6.chatgpt.site';
const nav = new Map(groups.flatMap(([, entries])=>entries.map(([key,label])=>[key,label])));
const $ = selector => document.querySelector(selector);
const main = $('#main');
const dialog = $('#dialog');
let db = blank();
let storageIssue = '';
let recoveryNotice = '';
let loadedRaw = null;
let unreadableRaw = null;
let sample = seed(today());
let view = {page:'home',scope:'',tab:'summary',query:'',status:'',type:'',group:''};
const activeItems = () => [...db.items,...(db.showDemo ? sample : [])];
const projects = () => activeItems().filter(row=>row.type==='project');
const lookup = key => activeItems().find(row=>row.id===key);
const projectRows = (project,type) => activeItems().filter(row=>row.project===project && (!type || row.type===type));
const isDemo = row => row?.demo === true || lookup(row?.project)?.demo === true;
const iconButton = (action,iconName,label,data='') => '<button type="button" class="icon-btn" data-act="'+action+'" '+data+' title="'+esc(label)+'" aria-label="'+esc(label)+'">'+icon(iconName)+'</button>';
const btn = (action,label,iconName='',data='',style='') => '<button type="button" class="btn '+style+'" data-act="'+action+'" '+data+'>'+(iconName?icon(iconName):'')+esc(label)+'</button>';
const dataId = key => 'data-id="'+esc(key)+'"';
const dataType = key => 'data-type="'+esc(key)+'"';
const tone = status => {
  if(['Hoàn tất','Đã đóng','Đạt','Đã xác nhận','Đã duyệt','Đã duyệt / Có hiệu lực','Đã ghi nhận','Đã xuất'].includes(status)) return 'green';
  if(['Khẩn','Cao','Không đạt','Cần bổ sung','Tạm dừng','Từ chối'].includes(status)) return 'red';
  if(['Chờ xác nhận','Cần kiểm tra lại','Đang xử lý','Đang lập','Chưa đạt','Đang thẩm định'].includes(status)) return 'amber';
  if(['Chưa bắt đầu','Chưa thực hiện','Không áp dụng','Đã hủy','Chưa nộp','Dự kiến'].includes(status)) return 'gray';
  return '';
};
const pill = (value,color=tone(value)) => '<span class="pill '+color+'">'+esc(value)+'</span>';
const empty = message => '<div class="empty">'+esc(message)+'</div>';
const noRows = 'Chưa có bản ghi phù hợp.';
const stagePill = stage => pill(stages[stage],['gray','purple','','green','amber','green','gray'][stage]);
const track = (percent,label) => '<div class="track" role="meter" aria-label="'+esc(label)+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+percent+'"><div class="fill" style="width:'+percent+'%"></div></div>';
const kpi = (title,val,foot,shape,color='') => '<article class="kpi"><span class="tile '+color+'">'+icon(shape)+'</span><h3>'+esc(title)+'</h3><strong>'+esc(val)+'</strong><small>'+esc(foot)+'</small></article>';
const heading = (title,subtitle,action='') => '<div class="pagehead"><div><h1>'+esc(title)+'</h1>'+(subtitle?'<p>'+esc(subtitle)+'</p>':'')+'</div>'+action+'</div>';
const panel = (title,subtitle,body,action='') => '<section class="panel"><header class="panel-head"><div><h2>'+esc(title)+'</h2>'+(subtitle?'<p>'+esc(subtitle)+'</p>':'')+'</div>'+action+'</header>'+body+'</section>';
const option = (value,label,selected) => '<option value="'+esc(value)+'"'+(value===selected?' selected':'')+'>'+esc(label)+'</option>';
const select = (name,label,entries,selected) => '<select data-filter="'+name+'" aria-label="'+esc(label)+'">'+entries.map(([key,text])=>option(key,text,selected)).join('')+'</select>';
const scopeSelect = () => select('scope','Lọc gói thầu',[['','Tất cả gói thầu'],...projects().map(p=>[p.id,shortRow(p)])],view.scope);
const searchBox = placeholder => '<input class="searchbox" type="search" data-filter="query" aria-label="'+esc(placeholder)+'" placeholder="'+esc(placeholder)+'" value="'+esc(view.query)+'">';
const openProjectLink = (p,label=p.title) => '<button class="text-btn" type="button" data-act="open-project" '+dataId(p.id)+'>'+esc(label)+'</button>';
const validLink = str => { try { return ['http:','https:'].includes(new URL(str).protocol); } catch { return false; } };
const linkCell = url => validLink(url) ? '<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">Mở hồ sơ</a>' : '—';
const table = (heads,rows) => rows.length ? '<div class="table-scroll"><table><thead><tr>'+heads.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>' : empty(noRows);
const tranche = (sum,n) => sum+n;
const sum = (rows,key) => rows.map(row=>num(row[key])).reduce(tranche,0);
const gap = r => resourceData(r).gap;
const gross = r => num(r.amount)+num(r.vat);
const balance = r => r.status==='Đã xuất' ? gross(r)-num(r.paid) : 0;
const passed = r => r.status==='Đạt' || r.status==='Không áp dụng';
const finished = r => ['Hoàn tất','Đã đóng','Đã xác nhận','Đã duyệt','Từ chối','Đã duyệt / Có hiệu lực','Đã ghi nhận','Đã hủy','Đã ký','Hoàn thành'].includes(r.status);
function overdue(r) {
  if(r.type==='docs'&&r.expiry&&r.expiry<today()&&lookup(r.project)?.stage!==6) return true;
  if(!r.due || r.due>=today()) return false;
  if(r.type==='invoice') return r.status==='Đã xuất' && balance(r)>num(r.retained);
  if(lookup(r.project)?.stage===6) return false;
  if(r.type==='resources') return gap(r)>0;
  if(r.type==='gates') return !passed(r);
  if(r.type==='project') return r.stage<5;
  return !finished(r);
}
function progress(project) {
  const tasks=projectRows(project.id,'tasks');
  const rows=tasks.map(row=>({...taskStats(row),weight:num(row.weight)}));
  const weighted=rows.some(row=>row.weight>0);
  const phase = field => {
    if(!rows.length) return null;
    const weight=row=>weighted?(row.weight||1):1;
    const total=rows.reduce((acc,row)=>acc+weight(row),0);
    const value=rows.reduce((acc,row)=>acc+Math.min(100,num(row[field]))*weight(row),0);
    return Math.round(value/total);
  };
  return {plan:phase('plan'),actual:phase('actual')};
}
function financial(project) {
  const list=type=>projectRows(project.id,type);
  const signedChanges=sum(list('changes').filter(r=>r.status==='Đã duyệt'),'amount');
  const revenue=sum(list('revenue').filter(r=>r.status==='Đã ghi nhận'),'amount');
  const cost=sum(list('cost'),'amount');
  const revised=num(project.contract)+signedChanges;
  const invoices=list('invoice').filter(r=>r.status==='Đã xuất');
  const forecast = Number.isFinite(project.remaining) ? cost+project.remaining : null;
  return {signedChanges,revised,revenue,cost,profit:revenue-cost,forecast,
    forecastProfit:forecast===null ? null : revised-forecast,
    committed:sum(list('cost'),'committed'),
    gross:invoices.reduce((acc,r)=>acc+gross(r),0),paid:sum(invoices,'paid'),
    receivable:invoices.reduce((acc,r)=>acc+balance(r),0),retained:sum(invoices,'retained'),
    late:invoices.filter(overdue).reduce((acc,r)=>acc+balance(r)-num(r.retained),0)};
}
function setView(page,scope='',tab='summary') {
  view={page,scope,tab,query:'',status:'',type:'',group:''};
  $('.shell').classList.remove('open');
  render();
  window.scrollTo(0,0);
}
function demoBanner() {
  return db.showDemo ? '<div class="demo">'+icon('info')+'<span>Đang hiển thị 5 gói thầu minh họa. Dữ liệu minh họa được loại khỏi bản sao lưu.</span><button type="button" data-act="demo">Ẩn minh họa</button></div>' : '';
}
function dataBanner() {
  if(!storageIssue&&!recoveryNotice) return '';
  const message=storageIssue||recoveryNotice;
  return '<div class="demo storage-banner" role="'+(storageIssue?'alert':'status')+'">'+icon(storageIssue?'alert':'info')+
    '<span>'+esc(message)+'</span>'+(storageIssue?btn('storage-help','Kiểm tra dữ liệu'):'')+'</div>';
}
function missingData() {
  if(db.items.some(row=>row.type==='project')||storageIssue) return '';
  return '<div class="storage-banner storage-empty">'+icon('info')+'<p><strong>Chưa tìm thấy gói thầu đã lưu trong trình duyệt này.</strong><br>'+
    'Nếu đã nhập trên máy hoặc hồ sơ trình duyệt khác, hãy mở Site trên thiết bị đó để tải bản sao JSON.</p>'+
    btn('storage-help','Tìm dữ liệu đã lưu')+'</div>';
}
function storageHelp() {
  const total=db.items.filter(row=>row.type==='project').length;
  const rootLink='<a href="'+siteUrl+'" target="_blank" rel="noopener noreferrer">Mở địa chỉ Site trực tiếp</a>';
  modal('Dữ liệu, chia sẻ và phân quyền',
    '<p class="dialog-text"><strong>'+total+' gói thầu đã lưu trên trình duyệt này.</strong> '+rootLink+' nếu anh đang xem Site trong cửa sổ nhúng.</p>'+
    '<p class="dialog-text">Khi chuyển thiết bị, chọn <strong>Sao lưu</strong> trên trình duyệt đã nhập dữ liệu. Trên trình duyệt này, chọn <strong>Nhập bản sao</strong> để bổ sung gói còn thiếu và hồ sơ đi kèm.</p>'+
    '<p class="dialog-text"><strong>Vì sao hai thiết bị thấy gói thầu khác nhau?</strong> Dữ liệu chỉ lưu trong trình duyệt đã nhập, chưa có cơ sở dữ liệu dùng chung. Cùng tài khoản và cùng đường dẫn cũng không tự đồng bộ.</p>'+
    '<p class="dialog-text"><strong>Gộp danh mục hiện có:</strong> Sao lưu JSON trên cả hai thiết bị trước. Chuyển bản sao từ iPhone sang laptop, nhập và kiểm tra danh sách gói sẽ bổ sung; sau đó sao lưu danh mục đã gộp từ laptop và nhập lại trên iPhone. Không xóa dữ liệu trình duyệt trước khi có bản sao.</p>'+
    '<p class="dialog-text"><strong>Giới hạn nhập bản sao:</strong> Chỉ bổ sung gói chưa có. Gói trùng mã hoặc bản ghi bị bỏ qua; thay đổi của gói đã tồn tại không được hợp nhất. Đây không phải đồng bộ nhiều người.</p>'+
    '<p class="dialog-text"><strong>Chia sẻ quyền truy cập:</strong> Mở phần Chia sẻ (Share) của Site trong ChatGPT, thêm đúng email người cần truy cập nếu tùy chọn này khả dụng, rồi gửi đường dẫn Site. Người nhận đăng nhập bằng tài khoản được cấp quyền. Quyền xem/chỉnh sửa Site là quyền của nền tảng, không phải phân quyền nhập liệu theo từng gói thầu.</p>'+
    '<p class="dialog-text"><strong>Cập nhật chung:</strong> Phiên bản này chưa có phân quyền nghiệp vụ chỉ xem / cập nhật / quản trị và chưa lưu dữ liệu chung. Người được truy cập có thể thao tác trên bản cục bộ của mình. Để làm việc nhóm cần bổ sung cơ sở dữ liệu chung, kiểm tra quyền trên máy chủ, nhật ký người sửa và xử lý xung đột.</p>'+
    '<div class="actions storage-actions">'+btn('choose-backup','Nhập bản sao','upload')+
      (total?btn('export-current','Sao lưu','download'):'')+
      (unreadableRaw!==null?btn('export-unreadable','Tải dữ liệu chưa đọc được','download'):'')+'</div>');
}
function scopedProjects() { return projects().filter(p=>!view.scope||p.id===view.scope); }
function projectTable(rows) {
  return table(['Gói thầu / Chủ đầu tư','Giai đoạn','Phụ trách','Tiến độ','Hạn bàn giao','HĐ điều chỉnh',''],rows.map(p=>{
    const pct=progress(p).actual;
    return '<tr><td class="name-cell">'+openProjectLink(p)+'<small>'+esc([p.code,p.client].filter(Boolean).join(' · '))+'</small></td>'+
      '<td>'+stagePill(p.stage)+'</td><td>'+esc(p.owner||'—')+'</td>'+
      '<td class="progress-cell">'+(pct===null?'—':pct+'%'+track(pct,'Tiến độ '+p.code))+'</td>'+
      '<td class="nowrap '+(overdue(p)?'late':'')+'">'+dateText(p.due)+'</td><td class="num">'+tvnd(financial(p).revised)+'</td>'+
      '<td>'+(isDemo(p)?'':iconButton('edit-project','edit','Sửa gói thầu',dataId(p.id)))+'</td></tr>';
  }));
}
function dashboard() {
  const ps=scopedProjects();
  const keys=new Set(ps.map(p=>p.id));
  const rows=activeItems().filter(r=>keys.has(r.project)&&(r.type==='invoice'||lookup(r.project).stage<6));
  const alerts = rows.filter(r=>r.type!=='gates' && (overdue(r)||r.type==='resources'&&gap(r)>0||r.type==='coord'&&!finished(r)&&r.priority==='Khẩn'||r.type==='quality'&&!finished(r)&&r.result==='Không đạt'));
  const open=ps.filter(p=>p.stage<6).length;
  const totals=ps.map(financial);
  const counts=stages.map((_,i)=>ps.filter(p=>p.stage===i).length);
  const max=Math.max(...counts,1);
  const relevant=alerts.sort((a,b)=>Number(overdue(b))-Number(overdue(a))||String(a.due||'9999').localeCompare(b.due||'9999')).slice(0,5);
  const bar=counts.map((n,i)=>'<div class="chart-row"><span>'+esc(stages[i])+'</span>'+track(Math.round(n/max*100),stages[i])+'<strong>'+n+'</strong></div>').join('');
  const list=relevant.map(r=>'<button type="button" class="alert" data-act="inspect" '+dataId(r.id)+'><span class="tile '+(overdue(r)?'red':'amber')+'">'+icon(registers[r.type].icon)+'</span><span><b>'+esc(r.title)+'</b><small>'+esc(lookup(r.project).code)+' · '+(overdue(r)?'Quá hạn '+dateText(r.type==='docs'&&r.expiry&&r.expiry<today()?r.expiry:r.due):esc(registers[r.type].label)+(r.due?' · '+dateText(r.due):''))+'</small></span></button>').join('');
  return '<section class="hero"><div><small>ĐIỀU HÀNH DỰ ÁN XÂY LẮP</small><h1>Tổng quan gói thầu</h1><p>Theo dõi từ pháp lý, nguồn lực và thi công đến hoàn công, quyết toán và thu tiền.</p></div>'+btn('new-project','Thêm gói thầu','plus')+'</section>'+missingData()+demoBanner()+
    '<div class="kpis">'+kpi('Gói thầu đang mở',open,ps.length+' gói trong danh mục','folder')+
    kpi('Giá trị hợp đồng',tvnd(sum(totals,'revised')),'Trước VAT, gồm phát sinh đã duyệt','wallet','purple')+
    kpi('Vấn đề cần xử lý',alerts.length,alerts.filter(overdue).length+' mục quá hạn','alert','amber')+
    kpi('Công nợ phải thu',tvnd(sum(totals,'receivable')),tvnd(sum(totals,'late'))+' quá hạn ngoài giữ lại','trend','green')+
    '</div><div class="grid2">'+panel('Phân bổ theo giai đoạn','Số gói thầu tại từng giai đoạn','<div class="panel-body">'+bar+'</div>')+
    panel('Cảnh báo điều hành','Hồ sơ, tiến độ, nguồn lực, chất lượng và công nợ','<div class="panel-body alerts">'+(list||empty('Chưa có cảnh báo đang mở.'))+'</div>')+
    '</div>'+panel('Danh mục gói thầu','Mở từng gói để xem checklist và các mảng nghiệp vụ.',projectTable(ps),scopeSelect());
}
function catalog() {
  const q=normalized(view.query);
  const ps=projects().filter(p=>(!view.status||String(p.stage)===view.status) && normalized([p.code,p.title,p.client,p.owner,p.unit,p.leadUnit,p.province,p.investment,p.taxId].join(' ')).includes(q));
  return heading('Danh mục gói thầu','Quản lý hợp đồng, giai đoạn và người chịu trách nhiệm.',btn('new-project','Thêm gói thầu','plus','','primary'))+
    missingData()+demoControls()+'<div class="filters filterbar">'+searchBox('Tìm gói thầu, CĐT, người phụ trách')+select('status','Giai đoạn',[['','Tất cả giai đoạn'],...stages.map((label,i)=>[String(i),label])],view.status)+'</div>'+
    panel('Gói thầu','',projectTable(ps));
}
function demoControls() {
  return db.showDemo ? '<div class="filterbar">'+demoBanner()+'</div>' : '<div class="filterbar">'+btn('demo','Hiện dữ liệu minh họa','info')+'</div>';
}
const financeTypes=['changes','revenue','cost','invoice'];
const projectTabs=['summary','docs','raci','organization','resources','tasks','coord','catalogs','quality','close','finance'];
function projectPage() {
  const p=lookup(view.scope);
  if(!p) return catalog();
  const tabs=projectTabs.map(page=>btn('tab',page==='summary'?'Tổng quan gói':nav.get(page),'',dataType(page),view.tab===page?'current':'')).join('');
  const edit=isDemo(p) ? pill('Gói minh họa','amber') : btn('edit-project','Sửa thông tin','edit',dataId(p.id));
  const head=heading(p.title,[p.code,p.client].filter(Boolean).join(' · '),edit)+'<div class="tabs" aria-label="Nghiệp vụ theo gói">'+tabs+'</div>';
  if(view.tab==='finance') return head+financePage(p);
  if(view.tab!=='summary') return head+(workflowPages[view.tab]?.(p)??registerPage(view.tab,p));
  const progressData=progress(p), amount=financial(p);
  const allGates=projectRows(p.id,'gates');
  const outstanding=allGates.filter(r=>r.stage<=p.stage&&!passed(r));
  const current=allGates.filter(r=>r.stage===p.stage);
  const ready=current.length && !outstanding.length;
  const facts=projectFacts(p);
  const gateList=list=>'<div class="gate-list">'+list.map(r=>'<div class="gate-row">'+icon('check')+'<span>'+esc(r.title)+'<small class="muted">'+esc(r.owner||'Chưa phân công')+(r.due?' · '+dateText(r.due):'')+'</small></span>'+pill(r.status)+iconButton('inspect',isDemo(p)?'info':'edit',isDemo(p)?'Xem điều kiện':'Cập nhật điều kiện',dataId(r.id))+'</div>').join('')+'</div>';
  return head+'<div class="kpis three">'+kpi('Tiến độ thực tế',progressData.actual===null?'—':progressData.actual+'%',progressData.plan===null?'Chưa có công việc':'Kế hoạch '+progressData.plan+'%','calendar')+
    kpi('Giá trị HĐ điều chỉnh',tvnd(amount.revised),'Trước VAT','wallet','purple')+kpi('Công nợ phải thu',tvnd(amount.receivable),'Gồm VAT, sau thu và bù trừ','trend','green')+'</div>'+
    '<div class="stack">'+panel('Thông tin gói thầu','', '<div class="project-facts">'+facts.map(([label,value])=>'<div><small>'+esc(label)+'</small>'+value+'</div>').join('')+'</div>'+(p.notes?'<div class="panel-body log">'+esc(p.notes)+'</div>':''))+
    panel('Điều kiện chuyển giai đoạn',p.stage===6?'Gói thầu đã đóng.':stages[p.stage]+' · '+outstanding.length+' điều kiện chưa đạt đến giai đoạn hiện tại.',
      (current.length?gateList(current):empty('Không có điều kiện ở giai đoạn hiện tại.'))+
      (p.stage>0?'<details class="panel-body"><summary>Điều kiện các giai đoạn trước</summary>'+gateList(allGates.filter(r=>r.stage<p.stage))+'</details>':''),
      isDemo(p)||p.stage===6?'':'<div class="actions">'+btn('new-record','Thêm điều kiện','plus',dataType('gates'))+
      (ready?btn('advance','Chuyển giai đoạn','check',dataId(p.id),'primary'):'<button class="btn" type="button" disabled>Chuyển giai đoạn</button>')+'</div>')+'</div>';
}
const columnLabels={title:'Nội dung',kind:'Nhóm',owner:'Phụ trách',start:'Bắt đầu',due:'Hạn xử lý',date:'Ngày xuất',status:'Trạng thái',link:'Hồ sơ',needed:'Cần',ready:'Sẵn sàng',gap:'Còn thiếu',plan:'Kế hoạch',actual:'Thực tế',variance:'Lệch KH',partner:'Đơn vị phối hợp',priority:'Ưu tiên',result:'Kết quả',amount:'Trước VAT',ref:'Chứng từ',committed:'Cam kết',gross:'Gồm VAT',paid:'Thu / Bù trừ',balance:'Phải thu'};
function valueCell(row,key) {
  const extended=extendedCell(row,key);
  if(extended!==null) return extended;
  const value=row[key];
  const signed = (n,unit='') => '<span class="signed '+(n<0?'down':n>0?'up':'')+'">'+(n>0?'+':'')+vnd(n)+unit+'</span>';
  switch(key) {
    case 'title': {
      const p=lookup(row.project);
      const detail=[view.page!=='project'&&p?p.code:'',row.code||row.ref].filter(Boolean).join(' · ');
      return '<td class="name-cell"><button type="button" class="text-btn" data-act="inspect" '+dataId(row.id)+'>'+esc(row.title)+'</button>'+(detail?'<small>'+esc(detail)+'</small>':'')+'</td>';
    }
    case 'start': case 'due': case 'date':
      return '<td class="nowrap '+(key==='due'&&overdue(row)?'late':'')+'">'+dateText(value)+'</td>';
    case 'status': case 'priority': case 'result': return '<td>'+(value?pill(value):'—')+'</td>';
    case 'link': return '<td class="nowrap">'+linkCell(value)+'</td>';
    case 'needed': case 'ready': return '<td class="num">'+vnd(num(value))+' '+esc(row.unit)+'</td>';
    case 'gap': return '<td class="num">'+(gap(row)>0?pill(vnd(gap(row))+' '+(row.unit||''),'amber'):'0')+'</td>';
    case 'plan': return '<td class="num">'+num(value)+'%</td>';
    case 'actual': return '<td class="progress-cell">'+num(value)+'%'+track(num(value),'Tiến độ '+row.title)+'</td>';
    case 'variance': return '<td class="num">'+signed(num(row.actual)-num(row.plan),' đpt')+'</td>';
    case 'amount': case 'paid': case 'committed': return '<td class="num">'+vnd(num(value))+'</td>';
    case 'gross': return '<td class="num">'+vnd(gross(row))+'</td>';
    case 'balance': return '<td class="num '+(overdue(row)?'late':'')+'">'+(row.status==='Đã xuất'?vnd(balance(row)):'—')+'</td>';
    default: return '<td>'+esc(value||'—')+'</td>';
  }
}
function registerTable(type,rows) {
  const config=registers[type];
  const labels={...columnLabels,...featureLabels};
  if(type==='tasks'||type==='phases') labels.due='Hạn hoàn thành';
  if(type==='resourceLog') labels.date='Ngày đảm bảo';
  if(type==='reports') labels.date='Ngày báo cáo';
  if(type==='close') labels.due='Hạn xác nhận / phê duyệt';
  if(type==='resources') labels.due='Ngày cần';
  if(type==='invoice') labels.due='Hạn thanh toán';
  if(type==='revenue') labels.due='Ngày ghi nhận';
  if(type==='cost') { labels.due='Ngày chứng từ'; labels.amount='Đã phát sinh'; }
  return table([...config.columns.map(key=>labels[key]),''],rows.map(row=>'<tr>'+config.columns.map(key=>valueCell(row,key)).join('')+
    '<td>'+iconButton('inspect',isDemo(row)?'info':'edit',isDemo(row)?'Chi tiết minh họa':'Sửa bản ghi',dataId(row.id))+'</td></tr>'));
}
function timeline(rows) {
  const dated=rows.filter(r=>r.start&&r.due).sort((a,b)=>a.start.localeCompare(b.start));
  if(!dated.length) return '';
  const time = date => new Date(date+'T00:00:00Z').getTime()/86400000;
  const start=dated[0].start;
  const end=dated.map(r=>r.due).sort().at(-1);
  const days=Math.max(1,time(end)-time(start)+1);
  const marker=(time(today())-time(start))/days*100;
  return panel('Lịch thi công','Thanh xanh nhạt biểu thị thời lượng kế hoạch, phần đậm biểu thị tỷ lệ hoàn thành.', '<div class="panel-body"><div class="timeline-head"><span>'+dateText(start)+'</span><span>'+dateText(end)+'</span></div>'+
    dated.map(row=>'<div class="timeline-row"><button type="button" class="text-btn" data-act="inspect" '+dataId(row.id)+'>'+esc(row.title)+'</button><div class="timeline-track" title="'+dateText(row.start)+' – '+dateText(row.due)+' · '+num(row.actual)+'%">'+
      (marker>=0&&marker<=100?'<span class="marker" title="Hôm nay" style="left:'+marker+'%"></span>':'')+
      '<div class="timeline-bar" style="left:'+((time(row.start)-time(start))/days*100)+'%;width:'+((time(row.due)-time(row.start)+1)/days*100)+'%"><span style="width:'+num(row.actual)+'%"></span></div></div><small>'+num(row.actual)+'%</small></div>').join('')+'</div>');
}
function matches(r) {
  return normalized([r.title,r.kind,r.owner,r.partner,r.code,r.ref,r.notes,r.work,r.issue,r.solution,lookup(r.project)?.code,lookup(r.ownerId)?.fullName].join(' ')).includes(normalized(view.query)) &&
    (!view.status||(view.status==='overdue'?overdue(r):view.status==='short'?gap(r)>0:(r.type==='resources'?resourceData(r).status:r.type==='tasks'?taskLabel(taskStats(r)):r.status)===view.status)) &&
    (!view.group||r.kind===view.group);
}
function registerPage(type,p) {
  const config=registers[type];
  const rows=activeItems().filter(row=>row.type===type && (!view.scope||row.project===view.scope) && matches(row))
    .sort((a,b)=>Number(overdue(b))-Number(overdue(a))||String(a.due||'9999').localeCompare(b.due||'9999'));
  const add=p?.demo?'':btn('new-record',config.add,'plus',dataType(type),'primary');
  const status=type==='resources'?resourceStates:config.fields.find(f=>f.key==='status')?.options || [];
  const kinds=config.fields.find(f=>f.key==='kind')?.options || [];
  const filters='<div class="filters filterbar">'+(!p?scopeSelect():'')+searchBox('Tìm tên, đầu mối hoặc mã gói')+
    select('status','Lọc trạng thái',[['','Tất cả trạng thái'],['overdue','Quá hạn'],...(type==='resources'?[['short','Thiếu nguồn lực']]:[]),...status.map(s=>[s,s])],view.status)+
    (kinds.length?select('group','Lọc nhóm',[['','Tất cả nhóm'],...kinds.map(s=>[s,s])],view.group):'')+'</div>';
  return (p?'<p class="notes">'+esc(config.help)+'</p>':heading(config.label,config.help,add))+
    filters+'<div class="stack">'+panel(config.label,'',registerTable(type,rows),p?add:'')+(type==='tasks'?timeline(taskTimelineRows(rows)):'')+'</div>';
}
function financePage(p) {
  const ps=scopedProjects();
  const results=ps.map(project=>({project,...financial(project)}));
  const totals=key=>sum(results,key);
  const showMoney = x => x===null?'—':vnd(x);
  const margin=(value,revenue)=>value===null||revenue<=0?'—':vnd(Math.round(1000*value/revenue)/10)+'%';
  const reports=table(['Gói thầu','HĐ điều chỉnh','Doanh thu','Ngân sách chi phí','Chi phí thực tế','Lệch ngân sách dự báo','Cam kết chi','P&L đã ghi nhận','Biên thực tế','Ước chi cuối kỳ','P&L dự báo','Biên dự báo'],results.map(r=>
    '<tr><td class="name-cell">'+openProjectLink(r.project,r.project.code)+'<small>'+esc(r.project.title)+'</small></td>'+
    [r.revised,r.revenue,num(r.project.budget),r.cost,r.forecast===null?null:r.forecast-num(r.project.budget),r.committed,r.profit,margin(r.profit,r.revenue),r.forecast,r.forecastProfit,margin(r.forecastProfit,r.revised)].map((v,i)=>'<td class="num '+((i===4&&v>0)||([6,9].includes(i)&&v<0)?'late':'')+'">'+(typeof v==='string'?esc(v):showMoney(v))+'</td>').join('')+'</tr>'));
  const choose=select('type','Lọc sổ tài chính',[['','Tất cả sổ tài chính'],...financeTypes.map(t=>[t,registers[t].label])],view.type);
  const ledgerTypes=view.type?[view.type]:financeTypes;
  const ledgers=ledgerTypes.map(type=>{
    const config=registers[type];
    const rows=activeItems().filter(r=>r.type===type && (!view.scope||r.project===view.scope)&&matches(r));
    return panel(config.label,type==='invoice'?'Đơn vị đồng. Chỉ hóa đơn đã xuất được cộng vào công nợ.':'Đơn vị đồng, trước VAT.',registerTable(type,rows),
      p?.demo?'':btn('new-record',config.add,'plus',dataType(type),'primary'));
  }).join('');
  return (p?'':heading('P&L & công nợ','Theo dõi lợi nhuận gói thầu, hóa đơn và dòng thu theo chứng từ.'))+
    '<div class="filters filterbar">'+(!p?scopeSelect():'')+choose+searchBox('Tìm trong các sổ tài chính')+'</div>'+
    '<div class="kpis">'+kpi('Doanh thu ghi nhận',tvnd(totals('revenue')),'Trước VAT','wallet')+
    kpi('P&L đã ghi nhận',tvnd(totals('profit')),'Doanh thu trừ chi phí thực tế','trend',totals('profit')<0?'red':'green')+
    kpi('Đã xuất hóa đơn',tvnd(totals('gross')),tvnd(totals('paid'))+' đã thu / bù trừ','file','purple')+
    kpi('Còn phải thu',tvnd(totals('receivable')),tvnd(totals('retained'))+' giữ lại · '+tvnd(totals('late'))+' quá hạn','calendar','amber')+
    '</div><div class="stack">'+panel('P&L theo gói thầu','Đơn vị đồng, trước VAT.',reports+
      '<div class="panel-body notes">Dự báo chi phí cuối kỳ bằng chi phí thực tế cộng chi phí ước tính còn lại. Dự báo P&L dùng giá trị hợp đồng đã điều chỉnh làm doanh thu dự kiến. Cập nhật ước tính chi phí còn lại trong thông tin gói thầu.</div>')+ledgers+'</div>';
}
function historyPage() {
  const q=normalized(view.query);
  const rows=[...db.history].reverse().filter(r=>(!view.scope||r.project===view.scope)
    && normalized([r.code,r.action,r.detail].join(' ')).includes(q));
  return heading('Nhật ký thay đổi','Lịch sử thao tác trên dữ liệu gói thầu của trình duyệt này.')+
    '<div class="filters filterbar">'+scopeSelect()+searchBox('Tìm mã gói hoặc thao tác')+'</div>'+
    panel('Thao tác đã ghi nhận','Giờ Việt Nam.',table(['Thời điểm','Gói thầu','Thao tác','Chi tiết'],rows.map(r=>'<tr><td class="nowrap">'+
    esc(new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(r.at)))+
    '</td><td>'+esc(r.code)+'</td><td>'+esc(r.action)+'</td><td class="log">'+esc(r.detail)+'</td></tr>')));
}
function render() {
  const active=view.page==='project'?'projects':view.page;
  $('#navigation').innerHTML=groups.map(([group,entries])=>'<div class="nav-group"><div class="nav-title">'+esc(group)+'</div>'+
    entries.map(([key,label,i])=>'<button type="button" class="nav-btn '+(active===key?'active':'')+'" '+(active===key?'aria-current="page"':'')+' data-act="nav" '+dataType(key)+'>'+icon(i)+esc(label)+'</button>').join('')+'</div>').join('');
  const subtitle=view.page==='project'?lookup(view.scope)?.code:nav.get(view.page);
  $('#breadcrumb').innerHTML='<span>ACT Group</span><span class="sep">/</span><strong>'+esc(subtitle||'Danh mục gói thầu')+'</strong>';
  const pages={home:dashboard,projects:catalog,project:projectPage,finance:()=>financePage(),history:historyPage};
  main.innerHTML=dataBanner()+(pages[view.page]?.()??workflowPages[view.page]?.()??registerPage(view.page));
  syncDiagramZoom();
}
const monetary = new Set(['money','moneyOptional','signed']);
const numeric = new Set([...monetary,'quantity','percent']);
const dateValid = value => {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date=new Date(value+'T00:00:00Z');
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
};
function validatedFields(data,fields) {
  const result={};
  for(const field of fields) {
    const {key,label,type,options,required}=field;
    const value=data[key];
    if(value===''||value===null||value===undefined) {
      if(required) throw Error('Vui lòng nhập '+label.toLocaleLowerCase('vi')+'.');
      if(numeric.has(type)&&type!=='moneyOptional') result[key]=0;
      if(type==='moneyOptional') result[key]=null;
      continue;
    }
    if(numeric.has(type)) {
      const n=typeof value==='number'?value:typeof value==='string'&&value.trim()?Number(value):NaN;
      if(!Number.isFinite(n)||Math.abs(n)>1e15||(type!=='signed'&&n<0)||(type==='percent'&&n>100)||(monetary.has(type)&&!Number.isInteger(n))) throw Error(label+' có giá trị không hợp lệ.');
      result[key]=n;
      continue;
    }
    if(typeof value!=='string'||(required&&!value.trim())||value.length>(type==='textarea'?8000:1000)||
      type==='date'&&!dateValid(value)||type==='url'&&!validLink(value)||type==='select'&&!options.includes(value)) throw Error(label+' có giá trị không hợp lệ.');
    result[key]=value.trim();
  }
  if(result.start&&result.due&&result.start>result.due) throw Error('Hạn hoàn thành phải từ ngày bắt đầu trở đi.');
  if(result.done&&result.start&&result.done<result.start) throw Error('Ngày hoàn thành thực tế phải từ ngày bắt đầu trở đi.');
  return result;
}
function recordRules(type,row) {
  raciRules(type,row);
  diagramRules(type,row);
  if(type==='docs'&&row.kind==='Hồ sơ thầu') stepOverrides(row.bidOverrides);
  if(type==='tasks'&&row.status==='Hoàn tất'&&row.actual!==100) throw Error('Công việc hoàn tất cần có tiến độ thực tế 100%.');
  if(type==='tasks'&&row.done&&row.status!=='Hoàn tất') throw Error('Chọn trạng thái hoàn tất khi nhập ngày hoàn thành thực tế.');
  if(type==='gates'&&row.status==='Không áp dụng'&&!row.notes) throw Error('Nhập lý do điều kiện không áp dụng.');
  if(type==='invoice') {
    if(row.status==='Đã xuất'&&(!row.date||gross(row)<=0)) throw Error('Hóa đơn đã xuất cần có ngày xuất và tổng tiền lớn hơn 0.');
    if(row.paid>gross(row) || row.retained>gross(row)-row.paid) throw Error('Tiền đã thu và khoản giữ lại vượt tổng giá trị hóa đơn.');
    if(row.status!=='Đã xuất'&&(row.paid||row.retained)) throw Error('Chỉ ghi nhận thu tiền và khoản giữ lại cho hóa đơn đã xuất.');
  }
}
function parseBackup(data) {
  if(!data||data.version!==1||!Array.isArray(data.items)||data.items.length>15000||!Array.isArray(data.history)||data.history.length>1000) throw Error('Định dạng bản sao lưu không hợp lệ.');
  const idValid = x => typeof x==='string' && /^[\w-]{1,100}$/.test(x) && !/^demo-|^xl0[1-5]$/.test(x);
  const ids=new Set();
  const codes=new Set();
  const items=data.items.map(row=>{
    if(!row||!idValid(row.id)||ids.has(row.id)) throw Error('Bản sao lưu có ID bị trùng hoặc không hợp lệ.');
    ids.add(row.id);
    if(row.type==='project') {
      if(!Number.isInteger(row.stage)||row.stage<0||row.stage>=stages.length) throw Error('Giai đoạn gói thầu không hợp lệ.');
      const p=validatedFields(row,projectFields);
      if(p.code&&codes.has(normalized(p.code))) throw Error('Mã gói thầu bị trùng.');
      if(p.code) codes.add(normalized(p.code));
      return {...p,id:row.id,type:'project',stage:row.stage};
    }
    if(!Object.hasOwn(registers,row.type)||!idValid(row.project)) throw Error('Bản ghi nghiệp vụ không hợp lệ.');
    const legacy=row.type==='resources'&&row.kind==='Vật tư'?{...row,kind:'Vật tư ACT cấp'}:row;
    const record=validatedFields(legacy,registers[row.type].fields);
    if(legacy.title&&!record.title) record.title=validatedFields({title:legacy.title},[title('Nội dung')]).title;
    recordRules(row.type,record);
    if(row.type==='gates'&&(!Number.isInteger(row.stage)||row.stage<0||row.stage>=gateTemplates.length)) throw Error('Checklist có giai đoạn không hợp lệ.');
    return {...record,id:row.id,type:row.type,project:row.project,...(row.type==='gates'?{stage:row.stage}:{})};
  });
  splitLegacyDepartments(items);
  const parents=new Map(items.filter(row=>row.type==='project').map(row=>[row.id,row]));
  if(items.some(r=>r.type!=='project'&&(!parents.has(r.project)||r.type==='gates'&&r.stage>parents.get(r.project).stage))) throw Error('Bản ghi không khớp với gói thầu.');
  validateLinks(items);
  validateDiagramLinks(items);
  const history=data.history.map(row=>{
    if(!row||!Number.isFinite(Date.parse(row.at))||
      ['project','code','action','detail'].some(key=>typeof row[key]!=='string'||row[key].length>10000)) throw Error('Nhật ký thay đổi không hợp lệ.');
    return {at:row.at,project:row.project,code:row.code,action:row.action,detail:row.detail};
  });
  return {version:1,items,history,showDemo:data.showDemo!==false};
}
let toastTimer;
function toast(message) {
  $('#toast').textContent=message;
  $('#toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),4200);
}
function mirrorLocal(raw) {
  try {
    if(localStorage.getItem(storage)===raw&&localStorage.getItem(recoveryStorage)!==raw) localStorage.setItem(recoveryStorage,raw);
    return true;
  } catch {
    return false;
  }
}
function preserveUnreadable(raw) {
  const prior=localStorage.getItem(unreadableStorage);
  if(prior!==null&&prior!==raw) throw Error('Trình duyệt đang giữ một bản dữ liệu lỗi khác. Hãy tải dữ liệu chưa đọc được trước khi khôi phục.');
  if(prior===null) localStorage.setItem(unreadableStorage,raw);
}
function readLocal() {
  unreadableRaw=null;
  let primary;
  try {
    primary=localStorage.getItem(storage);
  } catch {
    storageIssue='Trình duyệt đang chặn quyền đọc dữ liệu. Hãy mở địa chỉ Site trực tiếp bằng trình duyệt đã nhập gói thầu.';
    return false;
  }

  if(primary!==null) {
    try {
      db=parseBackup(JSON.parse(primary));
      loadedRaw=primary;
      storageIssue='';
      recoveryNotice=mirrorLocal(primary)?'':'Không tạo được bản dự phòng cục bộ. Anh có thể tải bản sao JSON.';
      return true;
    } catch {
      unreadableRaw=primary;
    }
  }

  try {
    const mirror=localStorage.getItem(recoveryStorage);
    if(mirror!==null) {
      const recovered=parseBackup(JSON.parse(mirror));
      if(localStorage.getItem(storage)!==primary) {
        storageIssue='Dữ liệu vừa thay đổi trong thẻ khác. Tải lại trang để đọc bản mới nhất.';
        return false;
      }
      db=recovered;
      if(unreadableRaw!==null) preserveUnreadable(unreadableRaw);
      localStorage.setItem(storage,mirror);
      loadedRaw=mirror;
      unreadableRaw=null;
      storageIssue='';
      recoveryNotice='Đã khôi phục dữ liệu từ bản dự phòng trên trình duyệt này.';
      return true;
    }
  } catch {
    storageIssue='Không đọc được dữ liệu hoặc bản dự phòng trên trình duyệt này. Hãy kiểm tra trình duyệt đã nhập gói thầu hoặc dùng bản sao JSON.';
    return false;
  }

  if(primary!==null||loadedRaw!==null) {
    storageIssue='Không đọc được dữ liệu đã lưu trên trình duyệt này. Hãy kiểm tra trình duyệt đã nhập gói thầu hoặc dùng bản sao JSON.';
    return false;
  }

  storageIssue='';
  recoveryNotice='';
  return true;
}
function save(next, message='Đã lưu dữ liệu trên trình duyệt này.') {
  if(storageIssue) throw Error('Cần mở lại dữ liệu đã lưu trước khi thực hiện thay đổi.');
  next=parseBackup(next);
  const raw=JSON.stringify(next);
  let current;
  try { current=localStorage.getItem(storage); }
  catch { throw Error('Trình duyệt đang chặn quyền lưu dữ liệu.'); }
  if(current!==loadedRaw) {
    readLocal();
    render();
    throw Error('Dữ liệu vừa thay đổi trong thẻ khác. Mở lại biểu mẫu để thao tác trên dữ liệu mới.');
  }
  try { localStorage.setItem(storage,raw); }
  catch { throw Error('Không thể lưu. Kiểm tra quyền lưu hoặc dung lượng trình duyệt.'); }
  db=next;
  loadedRaw=raw;
  recoveryNotice=mirrorLocal(raw)?'':'Đã lưu dữ liệu chính. Không tạo được bản dự phòng cục bộ. Anh có thể tải bản sao JSON.';
  if(dialog.open) dialog.close();
  render();
  toast(message);
}
function change(items,project,action,detail) {
  const entry={at:new Date().toISOString(),project:project.id,code:project.code||'',action,detail};
  save({...db,items,history:[...db.history,entry].slice(-1000)});
}
function displayFields(fields,values,readonly=false,parent=null,record=null) {
  return fields.map(field=>{
    const {key,label,type,options,required}=field;
    const value=values[key]??'';
    if(readonly) {
      const formatted=type==='ref'?esc(shortRow(lookup(value))):key==='bidStep'&&value?esc(stepLabel(value)):type==='url'?linkCell(value):type==='date'?dateText(value):value===''?'—':numeric.has(type)?vnd(value)+(type==='percent'?'%':''):esc(value);
      return '<div class="'+(type==='textarea'?'wide log':'')+'"><small>'+esc(label)+'</small>'+formatted+'</div>';
    }
    const attrs=' name="'+key+'"'+(required?' required':'');
    let input;
    if(type==='select') input='<select'+attrs+'>'+
      (!value||!required?option('','Chọn',value):'')+
      options.map(v=>option(v,key==='bidStep'?stepLabel(v):v,value)).join('')+'</select>';
    else if(type==='ref') input=lookupField(field,value,parent,record);
    else if(type==='suggest') input=suggestField(field,value,attrs);
    else if(type==='textarea') input='<textarea maxlength="8000"'+attrs+'>'+esc(value)+'</textarea>';
    else if(numeric.has(type)) {
      const bounds=(type==='signed'?'':' min="0"')+(type==='percent'?' max="100"':'')+' step="'+(monetary.has(type)?'1':'any')+'"';
      input='<input type="number"'+attrs+bounds+' value="'+esc(value)+'">';
    } else {
      input='<input type="'+type+'"'+attrs+' value="'+esc(value)+'"'+(['text','url'].includes(type)?' maxlength="1000"':'')+'>';
    }
    const bidAttr=bidKeys.has(key)?' data-bid-field="'+key+'"':'';
    const mark=required||['bidMethod','bidChannel','bidStep'].includes(key);
    return '<label class="field '+(type==='textarea'?'wide':'')+'"'+bidAttr+'><span>'+esc(label)+(mark?' *':'')+'</span>'+input+'</label>';
  }).join('');
}
function modal(title,content,onSubmit,opts={}) {
  dialog.innerHTML='<header class="modal-head"><h2 id="dialog-title">'+esc(title)+'</h2>'+iconButton('dismiss','close','Đóng cửa sổ')+
    '</header><form class="modal-form">'+content+'<p class="form-error" role="alert"></p><footer class="modal-footer">'+
    (opts.deleteId?btn('delete','Xóa','','data-id="'+esc(opts.deleteId)+'"','danger'):'')+btn('dismiss',onSubmit?'Hủy':'Đóng')+
    (onSubmit?'<button class="btn '+(opts.danger?'danger':'primary')+'" type="submit">'+esc(opts.submit||'Lưu dữ liệu')+'</button>':'')+'</footer></form>';
  dialog.querySelector('form').addEventListener('submit',event=>{
    event.preventDefault();
    if(!onSubmit) return;
    const error=dialog.querySelector('.form-error');
    error.textContent='';
    try { onSubmit(Object.fromEntries(new FormData(event.currentTarget))); }
    catch(e) { error.textContent=e.message; }
  });
  if(dialog.open) dialog.close();
  dialog.showModal();
}
const formGrid = text => '<div class="form-grid">'+text+'</div>';
function projectEditor(existing) {
  const edit=wfFields('project',existing);
  modal(existing?'Sửa thông tin gói thầu':'Thêm gói thầu',formGrid(displayFields(edit,formDefaults('project',existing)))+
    '<p class="notes">Tình trạng pháp lý và tình trạng thực hiện hợp đồng cập nhật tự động từ các phân hệ. Nhập tiền thuế GTGT nếu muốn tính giá hợp đồng trước VAT từ giá hợp đồng gồm VAT.</p>',values=>{
    const fields=validatedFields(values,edit);
    if(fields.code&&projects().some(p=>p.id!==existing?.id&&normalized(p.code)===normalized(fields.code))) throw Error('Mã gói thầu đã tồn tại.');
    for(const k of ['estimate','bid','contract']) {
      if(fields[k+'Status']!==noInfo&&fields[k+'Gross']===null) throw Error('Nhập số tiền cho giá đã chọn trạng thái dự kiến hoặc chính thức.');
      if(fields[k+'Status']===noInfo&&fields[k+'Gross']!==null) throw Error('Chọn trạng thái dự kiến hoặc chính thức cho giá đã nhập.');
    }
    if(fields.contractVat!==null) {
      if(fields.contractGross===null||fields.contractVat>fields.contractGross) throw Error('VAT cần có giá hợp đồng gồm VAT và không vượt giá đó.');
      fields.contract=fields.contractGross-fields.contractVat;
    }
    const p={...fields,...(existing?.unit?{unit:existing.unit}:{}),id:existing?.id||id(),type:'project',stage:existing?.stage||0};
    const items=db.items.filter(r=>r.id!==p.id);
    items.push(p);
    if(!existing) items.push(...setGates(p.id,p.stage,id));
    change(items,p,existing?'Sửa gói thầu':'Tạo gói thầu',p.title);
    setView('project',p.id);
  },{deleteId:existing?.id,submit:'Lưu gói thầu'});
}
function recordEditor(type,existing,context) {
  const config=registers[type];
  const p=lookup(existing?.project||context?.project||view.scope);
  const demo=existing ? isDemo(existing) : p?.demo;
  if(demo) {
    if(existing) modal(existing.title,'<div class="record-details">'+displayFields(config.fields,existing,true)+'</div>');
    else toast('Chọn một gói thầu do anh tạo để ghi dữ liệu.');
    return;
  }
  const choices=projects().filter(row=>!row.demo);
  if(!p) {
    if(!choices.length) {
      modal('Tạo gói thầu trước','<p class="dialog-text">Bản ghi nghiệp vụ cần gắn với một gói thầu.</p>',()=>projectEditor(),{submit:'Thêm gói thầu'});
      return;
    }
    const options='<label class="field"><span>Gói thầu *</span><select name="project" required><option value="">Chọn gói thầu</option>'+
      choices.map(row=>option(row.id,shortRow(row),'')).join('')+'</select></label>';
    modal('Chọn gói thầu',options,values=>recordEditor(type,existing,{project:values.project}),{submit:'Tiếp tục'});
    return;
  }
  const edit=wfFields(type,existing);
  const defaults=formDefaults(type,{...existing,...(context?.parentId?{parentId:context.parentId}:{})});
  const note=formNote(type,p,existing);
  modal(existing?'Cập nhật · '+config.label:config.add,note+formGrid(displayFields(edit,defaults,false,p,{...existing,type}))+
    (type==='docs'?'<p class="notes" data-forecast></p>':'')+relatedEditor(type,existing),values=>{
    const fields=validatedFields(values,edit);
    if(type==='docs'&&fields.kind!=='Hồ sơ thầu') for(const key of bidKeys) delete fields[key];
    for(const key of ['owner','work','ready','weight','plan','actual','status','start','due','done']) {
      if(existing?.[key]!==undefined&&!edit.some(f=>f.key===key)) fields[key]=existing[key];
    }
    const row={...fields,id:existing?.id||id(),project:p.id,type};
    checks(type,row,p,existing);
    recordRules(type,row);
    if(type==='tasks'&&row.predecessor&&normalized(row.code)===normalized(row.predecessor)) throw Error('Mã công việc trước phải khác mã công việc hiện tại.');
    row.title=linkedTitle(type,row);
    if(type==='gates') row.stage=existing?.stage??p.stage;
    change([...db.items.filter(item=>item.id!==row.id),row],p,existing?'Cập nhật '+config.label:'Thêm '+config.label,row.title+(row.status?' · '+row.status:''));
    if(context?.parentId) recordEditor(lookup(context.parentId).type,lookup(context.parentId));
  },{deleteId:existing?.type==='gates'?undefined:existing?.id});
  if(type==='docs') bindBidEditor();
}
function advance(p) {
  const gates=projectRows(p.id,'gates');
  if(p.demo||p.stage>=6||!gates.some(r=>r.stage===p.stage)||gates.some(r=>r.stage<=p.stage&&!passed(r))) return;
  const next=p.stage+1;
  modal('Xác nhận chuyển giai đoạn','<p class="dialog-text">'+esc(p.code)+' sẽ chuyển sang <strong>'+esc(stages[next])+'</strong>.</p>',()=>{
    const items=db.items.map(row=>row.id===p.id?{...p,stage:next}:row);
    items.push(...setGates(p.id,next,id));
    change(items,p,'Chuyển giai đoạn',stages[p.stage]+' → '+stages[next]);
  },{submit:'Xác nhận chuyển giai đoạn'});
}
function removeEntry(row) {
  if(!row||isDemo(row)||row.type==='gates') return;
  if(row.type!=='project') assertDeletable(row);
  const p=row.type==='project'?row:lookup(row.project);
  const total=row.type==='project'?projectRows(row.id).length:0;
  modal('Xác nhận xóa','<p class="dialog-text">Xóa <strong>'+esc(row.title)+'</strong>'+(row.type==='project'?' và '+total+' bản ghi nghiệp vụ':'')+'?</p>',
    ()=> {
      if(row.type==='project'&&view.page==='project') view={...view,page:'projects',scope:''};
      if(row.type==='project'&&view.scope===row.id) view.scope='';
      change(db.items.filter(r=>r.id!==row.id&&r.project!==row.id),p,'Xóa '+(registers[row.type]?.label||'gói thầu'),row.title);
    },{submit:'Xóa dữ liệu',danger:true});
}
function downloadLocalFile(raw, prefix) {
  const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
  const a=document.createElement('a');
  a.href=url;
  a.download=prefix+today()+'.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function exportData() {
  if(storageIssue&&!db.items.length) return toast('Chưa đọc được dữ liệu để sao lưu.');
  downloadLocalFile(JSON.stringify(db,null,2),'ACT-Xay-lap-');
  toast('Đã tải bản sao lưu.');
}
function restoreAfterReadError(incoming,original) {
  if(localStorage.getItem(storage)!==original) throw Error('Dữ liệu đã thay đổi. Tải lại Site trước khi khôi phục.');
  preserveUnreadable(original);
  const raw=JSON.stringify(incoming);
  localStorage.setItem(storage,raw);
  readLocal();
  dialog.close();
  setView('projects');
  toast('Đã khôi phục từ bản sao. Bản dữ liệu chưa đọc được vẫn được lưu cục bộ.');
}
function mergeBackup(current,incoming) {
  const occupied=new Set(current.items.map(r=>r.id));
  const codes=new Set(current.items.filter(r=>r.type==='project'&&r.code).map(r=>normalized(r.code)));
  const deleted=new Set(current.history.filter(r=>r.action==='Xóa gói thầu').map(r=>r.project));
  const recordsByProject=new Map();
  const added=[];
  const skipped=[];
  for(const row of incoming.items) {
    if(!row.project) continue;
    if(!recordsByProject.has(row.project)) recordsByProject.set(row.project,[]);
    recordsByProject.get(row.project).push(row);
  }
  const accepted=new Set();
  const items=[...current.items];
  for(const p of incoming.items.filter(r=>r.type==='project')) {
    const bundle=[p,...(recordsByProject.get(p.id)||[])];
    if((p.code&&codes.has(normalized(p.code)))||deleted.has(p.id)||bundle.some(r=>occupied.has(r.id))) {
      skipped.push(p);
      continue;
    }
    added.push(p);
    accepted.add(p.id);
    bundle.forEach(r=>occupied.add(r.id));
    items.push(...bundle);
  }
  const history=[...current.history,...incoming.history.filter(r=>accepted.has(r.project))];
  const now=new Date().toISOString();
  for(const p of added) history.push({at:now,project:p.id,code:p.code||'',action:'Nhập gói thầu từ bản sao',detail:p.title});
  history.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
  const next={...current,items,history:history.slice(-1000)};
  return {next,added,skipped};
}
async function importFile(input) {
  const file=input.files[0];
  input.value='';
  if(!file) return;
  try {
    if(file.size>8*1024*1024) throw Error('Bản sao lưu vượt 8 MB.');
    const incoming=parseBackup(JSON.parse(await file.text()));
    if(storageIssue&&unreadableRaw!==null&&!db.items.length&&incoming.items.length) {
      const original=unreadableRaw;
      modal('Khôi phục từ bản sao','<p class="dialog-text">Dữ liệu chính trên trình duyệt này không đọc được. Site sẽ giữ nguyên một bản của dữ liệu đó trong trình duyệt trước khi mở dữ liệu từ tệp JSON.</p>',
        ()=>restoreAfterReadError(incoming,original),{submit:'Khôi phục từ bản sao'});
      return;
    }
    const base=loadedRaw;
    const {next,added,skipped}=mergeBackup(db,incoming);
    const list='<ul class="import-projects">'+added.slice(0,15).map(p=>'<li>'+esc(p.code)+' · '+esc(p.title)+'</li>').join('')+'</ul>';
    const summary=added.length?'<p class="dialog-text">Bổ sung <strong>'+added.length+' gói thầu</strong> và các bản ghi đi kèm.</p>'+list+
      (added.length>15?'<p class="notes">Cùng '+(added.length-15)+' gói thầu khác.</p>':''):'<p class="dialog-text">Bản sao này không có gói thầu mới để bổ sung.</p>';
    const conflicts=skipped.length?'<p class="dialog-text">'+skipped.length+' gói được bỏ qua vì đã có, đã xóa hoặc có mã/bản ghi trùng.</p>':'';
    const blocked=storageIssue?'<p class="dialog-text">Mở được dữ liệu cục bộ là điều kiện để bổ sung gói thầu mà vẫn bảo toàn dữ liệu hiện có.</p>':'';
    const confirm=!added.length||storageIssue?null:()=>{
      if(base!==loadedRaw) throw Error('Dữ liệu đã thay đổi. Chọn lại tệp để xem trước kết quả mới.');
      save(parseBackup(next),'Đã bổ sung '+added.length+' gói thầu.');
      if(added.length===1) setView('project',added[0].id);
      else setView('projects');
    };
    modal('Nhập bản sao gói thầu',summary+conflicts+blocked,confirm,{submit:'Bổ sung gói thầu'});
  } catch(e) { toast(e instanceof SyntaxError?'Tệp JSON không đọc được.':e.message); }
}
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-act]');
  if(!button) return;
  const {act,type,id:key}=button.dataset;
  const row=lookup(key);
  try {
    switch(act) {
      case 'nav': return setView(type);
      case 'open-project': return setView('project',key);
      case 'tab': return setView('project',view.scope,type);
      case 'go-module': return setView('project',key,type);
      case 'child-record': return recordEditor(type,null,{project:row.project,parentId:row.id});
      case 'seed-departments': return seedDepartments(row);
      case 'catalog-import': return catalogImporter(type,row);
      case 'catalog-template': return downloadCatalogTemplate(type);
      case 'dismiss': return dialog.close();
      case 'storage-help': return storageHelp();
      case 'choose-backup': dialog.close(); return $('#import-file').click();
      case 'export-current': return exportData();
      case 'export-unreadable':
        if(unreadableRaw!==null) downloadLocalFile(unreadableRaw,'ACT-Xay-lap-du-lieu-chua-doc-');
        return;
      case 'new-project': return projectEditor();
      case 'edit-project': return projectEditor(row);
      case 'new-record': return recordEditor(type);
      case 'inspect': return recordEditor(row.type,row);
      case 'advance': return advance(row);
      case 'delete': return removeEntry(row);
      case 'demo':
        if(isDemo(lookup(view.scope))) view.scope='';
        return save({...db,showDemo:!db.showDemo},db.showDemo?'Đã ẩn dữ liệu minh họa.':'Đã hiện dữ liệu minh họa.');
    }
  } catch(e) { toast(e.message); }
});
main.addEventListener('change',event=>{
  const {filter}=event.target.dataset;
  if(!filter||filter==='query') return;
  view[filter]=event.target.value;
  render();
  main.querySelector('[data-filter="'+filter+'"]')?.focus();
});
main.addEventListener('input',event=>{
  if(event.target.dataset.filter!=='query') return;
  const cursor=event.target.selectionStart;
  view.query=event.target.value;
  render();
  const search=main.querySelector('[data-filter="query"]');
  search.focus();
  if(cursor!==null) search.setSelectionRange(cursor,cursor);
});
$('#menu').innerHTML=icon('menu');
$('#menu').addEventListener('click',()=>$('.shell').classList.toggle('open'));
$('#backup').innerHTML=icon('download')+'<span>Sao lưu</span>';
$('#backup').addEventListener('click',exportData);
$('#import').innerHTML=icon('upload')+'<span>Nhập bản sao</span>';
$('#import').addEventListener('click',()=>$('#import-file').click());
$('#import-file').addEventListener('change',event=>importFile(event.target));
window.addEventListener('storage',event=>{
  if(event.key!==storage&&event.key!==null) return;
  if(event.key===storage&&event.newValue===loadedRaw) return;
  const ok=readLocal();
  if(dialog.open) {
    dialog.close();
    toast(ok?'Một thẻ khác đã cập nhật dữ liệu. Mở lại biểu mẫu để tiếp tục.':'Không đọc được bản cập nhật từ thẻ khác.');
  }
  if(view.scope&&!lookup(view.scope)) return setView('projects');
  render();
});
readLocal();
render();
