'use strict';
const editRequired={
  project:['mainWork','leadUnit','province','contractStatus','startStatus','dueStatus'],
  resources:['unit','needed','ownerId'],
  tasks:['workId','code','teamId','supervisorId','assigned']
};
const bidKeys=new Set(bidExtras.map(field=>field.key));
const issueTypes={docs:'Pháp lý và Hồ sơ',resources:'Nguồn lực',tasks:'Thi công',phases:'Thi công'};
const virtualKeys=['date','issueDate','materialDate','latestReport','done','submitted','effective','expiry'];
const featureLabels={
  milestone:'Mốc thực hiện',issueDate:'Ngày phát sinh',submitted:'Ngày nộp',effective:'Có hiệu lực',expiry:'Hết hiệu lực',design:'Theo thiết kế',
  work:'Hạng mục',workId:'Hạng mục',team:'Đội trưởng',supervisor:'Giám sát',assigned:'Khối lượng giao',weightShare:'Tỷ trọng hạng mục',
  parentId:'Liên kết / Cấp trên',duty:'Nhiệm vụ',unit:'Đơn vị / ĐVT',contact:'Liên hệ',quantity:'Khối lượng / Số lượng',notes:'Nội dung',
  shift:'Ca thi công',productivity:'Năng suất / ngày / đội',number:'Đợt',materialDate:'Đảm bảo vật tư',latestReport:'Ngày báo cáo',
  cumulative:'Kết quả lũy kế',done:'Hoàn thành thực tế',provider:'Đơn vị đảm bảo',brand:'Hãng',origin:'Xuất xứ',code:'Mã',taxId:'ĐKKD / MST'
};
function shortRow(row) {
  if(!row) return '—';
  if(row.type==='people') return row.fullName || row.title;
  return [row.code,row.title].filter(Boolean).join(' · ');
}
function refsFor(parent,source) {
  if(!parent) return [];
  if(source==='team'||source==='supervisor') {
    const role=source==='team'?'Đội trưởng thi công':'Giám sát thi công';
    return projectRows(parent.id,'people').filter(r=>r.kind===role&&r.status==='Đã phân công'&&r.fullName);
  }
  return projectRows(parent.id,source);
}
function wfFields(type,existing) {
  const fields=type==='project'?projectFields:registers[type].fields;
  return fields.filter(field=>{
    if(type==='project'&&field.key==='unit') return false;
    if(['docs','resources','tasks'].includes(type)&&field.key==='owner') return false;
    if(type==='resources'&&(field.key==='work'||field.key==='ready'&&!existing?.ready)) return false;
    if(type==='tasks'&&['weight','plan','actual','status','start','due','done'].includes(field.key)) return false;
    return true;
  }).map(field=>({...field,required:field.required||(editRequired[type]||[]).includes(field.key)}));
}
function formDefaults(type,existing={}) {
  if(type==='project') return {
    estimateStatus:noInfo,bidStatus:noInfo,contractStatus:existing.contractGross!=null?'Chính thức':noInfo,
    startStatus:existing.start?'Kế hoạch':noInfo,dueStatus:existing.due?'Kế hoạch':noInfo,
    ...existing,leadUnit:existing.leadUnit||(actUnits.includes(existing.unit)?existing.unit:'')
  };
  if(type==='docs') return {bidScenario:'Thông thường',directMode:'Thông thường',bidDateBasis:'Đã hoàn thành bước',...existing};
  return existing;
}
function lookupField(field,value,parent,record) {
  const choices=refsFor(parent,field.source).filter(row=>row.id!==record?.id);
  const selected=choices.some(row=>row.id===value);
  return '<select name="'+field.key+'" data-ref="'+field.source+'"'+(field.required?' required':'')+'>'+
    option('','Chọn '+field.label.toLocaleLowerCase('vi'),value)+
    (value&&!selected?option(value,shortRow(lookup(value)),value):'')+
    choices.map(row=>option(row.id,shortRow(row),value)).join('')+'</select>';
}
function suggestField(field,value,attrs) {
  const list='option-'+field.key;
  return '<input'+attrs+' list="'+list+'" value="'+esc(value)+'" maxlength="1000"><datalist id="'+list+'">'+
    field.options.map(v=>option(v,v,'')).join('')+'</datalist>';
}
function stepOverrides(raw='') {
  const overrides=new Map();
  for(const line of raw.split('\n').map(x=>x.trim()).filter(Boolean)) {
    const match=/^(\d+)\s*=\s*(\d+)$/.exec(line);
    if(!match||!bidSteps.includes(match[1])||Number(match[2])>3650||overrides.has(Number(match[1]))) throw Error('Các dòng điều chỉnh phải có dạng số bước=số ngày. Mỗi bước chỉ nhập một lần.');
    overrides.set(Number(match[1]),Number(match[2]));
  }
  return overrides;
}
function bidDayColumn(doc) {
  const form=doc.bidMethod==='Chỉ định'?(doc.directMode==='Rút gọn'?4:3):({'Chào hàng cạnh tranh':2,'Đấu thầu hạn chế':1,'Đấu thầu rộng rãi':0}[doc.bidMethod]);
  return form===undefined?null:2*form+(doc.bidScenario==='Nhanh'?0:1);
}
const shiftDay=(date,days)=>{
  const value=new Date(date+'T00:00:00Z');
  value.setUTCDate(value.getUTCDate()+days);
  return value.toISOString().slice(0,10);
};
const elapsed=(start,end)=>(Date.parse(end+'T00:00:00Z')-Date.parse(start+'T00:00:00Z'))/86400000;
function approval(doc) {
  if(doc.approvalDate) return {date:doc.approvalDate,actual:true};
  const step=Number(doc.bidStep), col=bidDayColumn(doc);
  const base=doc.bidDate||today();
  if(step===18&&doc.bidDateBasis!=='Bắt đầu bước') return {date:base,actual:!!doc.bidDate};
  if(!step||step>18||col===null) return null;
  const overrides=stepOverrides(doc.bidOverrides);
  const first=step+(doc.bidDateBasis==='Bắt đầu bước'?0:1);
  const remaining=bidTimeline.filter(x=>x.n>=first&&x.n<=18).reduce((sum,x)=>sum+(overrides.get(x.n)??x.days[col]),0);
  return {date:shiftDay(base,remaining),remaining,actual:false};
}
function bidRecord(p) {
  return projectRows(p.id,'docs').filter(r=>r.kind==='Hồ sơ thầu'&&r.bidStep)
    .sort((a,b)=>String(b.bidDate||'').localeCompare(a.bidDate||'')||Number(b.bidStep)-Number(a.bidStep))[0];
}
function legalStatus(p) {
  const bid=bidRecord(p);
  const signed=p.signedDate||projectRows(p.id,'docs').some(r=>r.status==='Đã ký'&&['Hồ sơ thầu','Hợp đồng / Phụ lục'].includes(r.kind))||
    Number(bid?.bidStep)===20&&bid.bidDateBasis!=='Bắt đầu bước';
  if(signed) return ['Đã ký Hợp đồng','green'];
  return bid&&Number(bid.bidStep)>=7?['Đang đấu thầu','amber']:['Chưa đấu thầu','gray'];
}
function resourceData(row) {
  const logs=projectRows(row.project,'resourceLog').filter(x=>x.parentId===row.id);
  const ready=num(row.ready)+sum(logs.filter(x=>x.kind==='Đã đảm bảo'),'quantity');
  const pending=sum(logs.filter(x=>x.kind==='Dự kiến'),'quantity');
  return {ready,pending,gap:Math.max(0,num(row.needed)-ready),status:resourceStates[ready>=num(row.needed)&&row.needed>0?2:ready>0?1:0]};
}
function latestReports(phase) {
  return projectRows(phase.project,'reports').filter(r=>r.parentId===phase.id).sort((a,b)=>a.date.localeCompare(b.date));
}
function phaseStats(row) {
  const reports=latestReports(row);
  const cumulative=sum(reports,'quantity');
  const plan=row.start>today()?0:row.due<=today()?row.quantity:
    row.quantity*(elapsed(row.start,today())+1)/(elapsed(row.start,row.due)+1);
  return {cumulative,actual:row.quantity>0?100*cumulative/row.quantity:0,plan,latest:reports.at(-1)?.date};
}
function taskStats(row) {
  const phases=projectRows(row.project,'phases').filter(r=>r.parentId===row.id);
  if(!phases.length) return {plan:num(row.plan),actual:num(row.actual),quantity:num(row.assigned),started:row.status==='Đang thực hiện'||row.status==='Tạm dừng'||num(row.actual)>0,complete:row.status==='Hoàn tất',due:row.due,paused:row.status==='Tạm dừng'};
  const values=phases.map(phaseStats);
  const quantity=num(row.assigned)||sum(phases,'quantity');
  const real=sum(values,'cumulative');
  return {quantity,plan:quantity?100*sum(values,'plan')/quantity:0,actual:quantity?100*real/quantity:0,
    started:real>0||phases.some(r=>r.status!=='Chưa bắt đầu'),
    complete:quantity>0&&real>=quantity&&phases.every(r=>r.status==='Hoàn thành'),
    due:phases.map(r=>r.due).sort().at(-1),paused:phases.some(r=>r.status==='Tạm dừng')&&!phases.some(r=>r.status==='Đang thi công')};
}
function executionStatus(p) {
  const taskRows=projectRows(p.id,'tasks');
  const stats=taskRows.map(taskStats);
  if(stats.length&&stats.every(x=>x.complete)) return ['Đã hoàn thành','green'];
  if(!stats.some(x=>x.started||x.complete)) return ['Chưa thực hiện','gray'];
  if((p.due&&p.due<today())||stats.some(x=>!x.complete&&x.due&&x.due<today())) return ['Chậm tiến độ','red'];
  const done=progress(p);
  if(done.actual+0.01<done.plan) return ['Chậm tiến độ','red'];
  if(done.actual-0.01>done.plan) return ['Vượt tiến độ','green'];
  return ['Đúng tiến độ',''];
}
function weightShare(task) {
  const work=lookup(task.workId);
  if(!work) return null;
  const total=num(work.quantity)||sum(projectRows(task.project,'tasks').filter(r=>r.workId===work.id),'assigned');
  return total>0?100*num(task.assigned)/total:null;
}
function checks(type,row,parent,existing,batch=[]) {
  const all=[...projectRows(parent.id),...batch];
  const required=wfFields(type,existing).filter(x=>x.required);
  for(const field of required) if(row[field.key]===null||row[field.key]===undefined||row[field.key]==='') throw Error('Vui lòng nhập '+field.label.toLocaleLowerCase('vi')+'.');
  for(const field of registers[type].fields.filter(x=>x.source)) {
    if(!row[field.key]) continue;
    const expected=field.source==='team'||field.source==='supervisor'?'people':field.source;
    const target=all.find(x=>x.id===row[field.key]&&x.type===expected);
    if(!target) throw Error('Chọn '+field.label.toLocaleLowerCase('vi')+' thuộc gói thầu này.');
    if((field.source==='team'||field.source==='supervisor')&&!refsFor(parent,field.source).some(r=>r.id===target.id)) throw Error('Chọn nhân sự đã phân công đúng vai trò.');
  }
  if(row.parentId&&['partners','departments','workitems'].includes(type)) {
    const seen=new Set([existing?.id||row.id]);
    let cursor=row.parentId;
    while(cursor) {
      if(seen.has(cursor)) throw Error('Quan hệ cấp trên không được tạo vòng lặp.');
      seen.add(cursor);
      cursor=all.find(x=>x.id===cursor)?.parentId;
    }
  }
  if(type==='docs') {
    if(row.expiry&&row.effective&&row.expiry<row.effective) throw Error('Ngày hết hiệu lực phải từ ngày có hiệu lực trở đi.');
    if(row.kind==='Hồ sơ thầu') {
      if(!row.bidMethod||!row.bidChannel||!row.bidStep) throw Error('Chọn hình thức lựa chọn nhà thầu, hình thức đấu thầu và bước pháp lý hiện tại.');
      row.bidDate ||= today();
      stepOverrides(row.bidOverrides);
    }
  }
  if(type==='people'&&row.status==='Đã phân công'&&!row.fullName) throw Error('Nhập họ tên nhân sự đã phân công.');
  if(['tasks','resources','resourceLog','phases','norms'].includes(type)) {
    const key={tasks:'assigned',resources:'needed',resourceLog:'quantity',phases:'quantity',norms:'productivity'}[type];
    if(!(row[key]>0)) throw Error('Khối lượng, số lượng hoặc năng suất phải lớn hơn 0.');
  }
  if(row.code&&['tasks',...catalogTypes].includes(type)&&all.some(r=>r.id!==existing?.id&&r.id!==row.id&&r.type===type&&normalized(r.code)===normalized(row.code))) throw Error('Mã đã tồn tại trong gói thầu.');
  if(type==='tasks') {
    const work=all.find(r=>r.id===row.workId);
    const assigned=sum(all.filter(r=>r.type==='tasks'&&r.workId===row.workId&&r.id!==existing?.id),'assigned')+row.assigned;
    if(work.quantity>0&&assigned>work.quantity+1e-8) throw Error('Tổng khối lượng giao vượt tổng khối lượng hạng mục.');
    if(sum(all.filter(r=>r.type==='phases'&&r.parentId===existing?.id),'quantity')>row.assigned+1e-8) throw Error('Khối lượng giao thấp hơn tổng khối lượng các đợt đã lập.');
    row.unit ||= work.unit;
  }
  if(type==='workitems'&&row.quantity>0&&sum(all.filter(r=>r.type==='tasks'&&r.workId===existing?.id),'assigned')>row.quantity+1e-8) throw Error('Tổng khối lượng hạng mục thấp hơn khối lượng đã giao.');
  if(type==='phases') {
    if(!/^\d{1,4}$/.test(row.number)||Number(row.number)<1) throw Error('Đợt thi công phải là số nguyên dương.');
    row.number=String(Number(row.number));
    const others=all.filter(r=>r.type==='phases'&&r.parentId===row.parentId&&r.id!==existing?.id);
    if(others.some(r=>r.number===row.number)) throw Error('Công việc đã có đợt này.');
    const work=all.find(r=>r.id===row.parentId);
    if(work.assigned>0&&sum(others,'quantity')+row.quantity>work.assigned+1e-8) throw Error('Tổng khối lượng các đợt vượt khối lượng giao cho công việc.');
    const done=sum(all.filter(r=>r.type==='reports'&&r.parentId===existing?.id),'quantity');
    if(done>row.quantity+1e-8) throw Error('Khối lượng đợt thấp hơn khối lượng lũy kế.');
    if(all.some(r=>r.type==='reports'&&r.parentId===existing?.id&&row.done&&r.date>row.done)) throw Error('Ngày hoàn thành thực tế không được trước ngày báo cáo đã lưu.');
    if(row.status!=='Hoàn thành'&&row.done) throw Error('Chọn trạng thái hoàn thành khi nhập ngày hoàn thành thực tế.');
    if(row.status==='Hoàn thành'&&(!row.done||done+1e-8<row.quantity)) throw Error('Cần đủ sản lượng lũy kế và ngày hoàn thành thực tế để đóng đợt.');
  }
  if(type==='reports') {
    const phase=all.find(r=>r.id===row.parentId);
    const others=all.filter(r=>r.type==='reports'&&r.parentId===row.parentId&&r.id!==existing?.id);
    if(phase.done&&row.date>phase.done) throw Error('Ngày báo cáo không được sau ngày hoàn thành thực tế.');
    if(others.some(r=>r.date===row.date)) throw Error('Đợt đã có báo cáo ngày này.');
    if(sum(others,'quantity')+row.quantity>phase.quantity+1e-8) throw Error('Lũy kế vượt khối lượng giao của đợt.');
    if(phase.status==='Hoàn thành'&&sum(others,'quantity')+row.quantity+1e-8<phase.quantity) throw Error('Mở lại đợt thi công trước khi giảm sản lượng lũy kế.');
  }
}
function linkedTitle(type,row) {
  const linked=lookup(row.parentId||row.workId);
  if(type==='phases') return 'Đợt '+row.number+' · '+shortRow(linked);
  if(type==='reports') return dateText(row.date)+' · '+shortRow(linked);
  if(type==='resourceLog') return row.kind+' · '+dateText(row.date)+' · '+shortRow(linked);
  if(type==='norms') return shortRow(linked)+' · '+row.kind;
  return row.title;
}
function operationalRows(type,p) {
  return p?projectRows(p.id,type):activeItems().filter(r=>r.type===type&&(!view.scope||r.project===view.scope));
}
function sectionRegister(type,p,rows=operationalRows(type,p)) {
  const r=registers[type];
  return panel(r.label,r.help,registerTable(type,rows),p?.demo?'':btn('new-record',r.add,'plus',dataType(type),'primary'));
}
function actionLink(page,label,p) {
  return btn('go-module',label,'',dataType(page)+' '+dataId(p.id));
}
function moduleScope() {
  return '<div class="filters filterbar">'+scopeSelect()+'</div>';
}
function docsModule(p) {
  const packages=p?[p]:scopedProjects();
  const rows=packages.map(project=>{
    const doc=bidRecord(project);
    const outcome=doc?approval(doc):null;
    const step=doc?bidTimeline.find(s=>String(s.n)===doc.bidStep):null;
    return '<tr><td>'+openProjectLink(project)+'</td><td>'+pill(...legalStatus(project))+'</td><td>'+
      esc(doc?.bidMethod||'—')+'</td><td class="name-cell">'+(doc?recordLink(doc,step.n+'. '+step.label):'—')+
      (doc?'<small>'+dateText(doc.bidDate)+(doc.bidDateBasis?' · '+esc(doc.bidDateBasis):'')+'</small>':'')+
      '</td><td class="nowrap">'+(outcome?dateText(outcome.date)+' '+pill(outcome.actual?'Thực tế':'Dự báo',outcome.actual?'green':'amber'):'—')+'</td></tr>';
  });
  return '<div class="stack">'+panel('Thông tin tiến độ pháp lý gói thầu',
    'Dự báo theo ngày lịch trong Timeline đấu thầu. Các mốc điều chỉnh được lưu trên từng hồ sơ thầu.',
    table(['Gói thầu','Tình trạng pháp lý','Hình thức lựa chọn','Bước hiện tại','Phê duyệt kết quả lựa chọn nhà thầu'],rows))+
    registerPage('docs',p)+'</div>';
}
function resourceModule(p) {
  const assigned=operationalRows('people',p).filter(r=>['Đội trưởng thi công','Giám sát thi công'].includes(r.kind));
  return '<div class="stack">'+registerPage('resources',p)+sectionRegister('resourceLog',p)+
    panel('Nhân lực thi công','Chọn Đội trưởng và Giám sát đã được phân công từ danh sách nhân sự của gói thầu.',
      registerTable('people',assigned),p?actionLink('organization','Quản lý nhân sự',p):btn('nav','Quản lý nhân sự','',dataType('organization')))+'</div>';
}
function tasksModule(p) {
  const packages=p?[p]:scopedProjects();
  const statuses=packages.map(project=>{
    const x=progress(project);
    return '<tr><td>'+openProjectLink(project)+'</td><td>'+pill(...executionStatus(project))+'</td><td>'+
      (x.plan===null?'—':x.plan+'%')+'</td><td>'+(x.actual===null?'—':x.actual+'%')+'</td></tr>';
  });
  return '<div class="stack">'+panel('Thông tin tiến độ triển khai',
    'Kế hoạch phân bổ đều theo ngày của từng đợt. Đối chiếu với sản lượng lũy kế và hạn hoàn thành.',
    table(['Gói thầu','Tình trạng thực hiện hợp đồng','Kế hoạch đến hôm nay','Thực tế'],statuses))+
    registerPage('tasks',p)+sectionRegister('phases',p)+sectionRegister('reports',p)+sectionRegister('norms',p)+sectionRegister('conditions',p)+'</div>';
}
function recordLink(r,label=shortRow(r)) {
  return '<button type="button" class="text-btn" data-act="inspect" '+dataId(r.id)+'>'+esc(label)+'</button>';
}
function orgTree(rows,people=[]) {
  if(!rows.length&&!people.length) return empty('Chưa có dữ liệu sơ đồ.');
  const ids=new Set(rows.map(r=>r.id));
  const group=records=>{
    const result=new Map();
    for(const row of records) {
      const key=ids.has(row.parentId)?row.parentId:'';
      if(!result.has(key)) result.set(key,[]);
      result.get(key).push(row);
    }
    return result;
  };
  const buckets=group(rows);
  const staff=group(people);
  const nodes=(parent,visited=new Set())=>(buckets.get(parent)||[]).filter(r=>!visited.has(r.id)).map(r=>{
    const kids=visited.size<35?nodes(r.id,new Set([...visited,r.id])):'';
    const personnel=(staff.get(r.id)||[]).map(person=>'<li>'+recordLink(person)+' <small>'+esc(person.kind)+'</small></li>').join('');
    const name=r.type==='project'?esc(r.client):recordLink(r);
    return '<li><div class="org-node">'+name+'<small>'+esc(r.kind||'Chủ đầu tư')+'</small>'+
      (r.duty?'<p>'+esc(r.duty)+'</p>':'')+(personnel?'<ul class="org-people">'+personnel+'</ul>':'')+
      '</div>'+(kids?'<ul>'+kids+'</ul>':'')+'</li>';
  }).join('');
  const unassigned=(staff.get('')||[]).map(r=>'<li>'+recordLink(r)+'</li>').join('');
  return '<div class="org-scroll"><ul class="org-tree">'+nodes('')+'</ul>'+
    (unassigned?'<p class="notes">Nhân sự chưa gắn bộ phận / tổ đội</p><ul>'+unassigned+'</ul>':'')+'</div>';
}
function organizationModule(p) {
  if(!p) return heading('Sơ đồ tổ chức dự án','Chọn gói thầu để xem sơ đồ và vị trí nhân sự.')+moduleScope()+
    (view.scope?organizationModule(lookup(view.scope)):'');
  return diagramOrganization(p);
}
function catalogModule(p) {
  if(!p) return heading('Danh mục & điều khoản chính','Chọn gói thầu để quản lý danh mục, hạng mục và điều khoản.')+moduleScope()+
    (view.scope?catalogModule(lookup(view.scope)):'');
  const available=[['','Tất cả danh mục'],...catalogTypes.map(t=>[t,registers[t].label])];
  const shown=catalogTypes.filter(t=>!view.type||view.type===t);
  return '<div class="filters filterbar">'+select('type','Danh mục',available,view.type)+'</div><div class="stack">'+shown.map(type=>{
    const r=registers[type];
    const actions=p.demo?'':'<div class="actions">'+btn('catalog-import','Nhập CSV / Excel','upload',dataType(type)+' '+dataId(p.id))+
      btn('new-record',r.add,'plus',dataType(type),'primary')+'</div>';
    return panel(r.label,'',registerTable(type,projectRows(p.id,type)),actions);
  }).join('')+'</div>';
}
function issuesModule(p) {
  const keys=new Set((p?[p]:scopedProjects()).map(x=>x.id));
  const q=normalized(view.query);
  const issues=activeItems().filter(row=>issueTypes[row.type]&&row.issue&&keys.has(row.project)&&
    normalized([row.title,row.issue,row.solution,row.resolution,row.owner].join(' ')).includes(q)&&
    (!view.group||issueTypes[row.type]===view.group));
  const sorted=issues.sort((a,b)=>issueTypes[a.type].localeCompare(issueTypes[b.type],'vi')||String(b.issueDate||'').localeCompare(a.issueDate||''));
  const summary=table(['Phân loại','Nguồn / Gói thầu','Ngày phát sinh','Vướng mắc','Phương án xử lý','Tiến độ giải quyết'],sorted.map(r=>'<tr><td>'+pill(issueTypes[r.type])+
    '</td><td class="name-cell">'+recordLink(r)+'<small>'+esc(shortRow(lookup(r.project)))+'</small></td><td>'+dateText(r.issueDate)+
    '</td><td class="log">'+esc(r.issue)+'</td><td class="log">'+esc(r.solution||'—')+'</td><td class="log">'+esc(r.resolution||'—')+'</td></tr>'));
  return '<div class="stack">'+registerPage('coord',p)+panel('Vướng mắc đồng bộ từ các phân hệ',
    'Cập nhật tại bản ghi nguồn để đồng bộ nội dung tại đây.',summary)+'</div>';
}
const workflowPages={docs:docsModule,organization:organizationModule,resources:resourceModule,tasks:tasksModule,coord:issuesModule,catalogs:catalogModule};
function projectFacts(p) {
  const show=(v)=>esc(v||'—');
  const price=key=>pill(p[key+'Status']||noInfo,'gray')+(p[key+'Gross']!=null?' '+vnd(p[key+'Gross'])+' đ':'');
  const stateLine=(values,page)=>'<div class="state-line">'+pill(...values)+actionLink(page,'Xem nguồn',p)+'</div>';
  const dateBlock=(status,date)=>show(status|| (date?'Kế hoạch':noInfo))+(date?' · '+dateText(date):'');
  return [
    ['Tên / Mã gói thầu',show(p.title)+(p.code?' · '+esc(p.code):'')],['Chủ đầu tư / Mã số ĐKKD, MST',show(p.client)+(p.taxId?' · '+esc(p.taxId):'')],
    ['Tên dự án theo giấy phép đầu tư',show(p.investment)],['Đơn vị chủ trì',show(p.leadUnit||p.unit)],['Tỉnh / Thành phố',show(p.province)],['Địa điểm công trường',show(p.site)],
    ['Số hợp đồng / Ngày ký',show(p.contractRef)+(p.signedDate?' · '+dateText(p.signedDate):'')],['Chỉ huy trưởng / QLDA',show(p.owner)],['Giai đoạn kiểm soát',stagePill(p.stage)],
    ['Tình trạng pháp lý',stateLine(legalStatus(p),'docs')],['Tình trạng thực hiện hợp đồng',stateLine(executionStatus(p),'tasks')],
    ['Giá dự toán gồm VAT',price('estimate')],['Giá dự thầu gồm VAT',price('bid')],['Giá hợp đồng gồm VAT',price('contract')],
    ['Ngày bắt đầu',dateBlock(p.startStatus,p.start)],['Ngày hoàn thành',dateBlock(p.dueStatus,p.due)],
    ['Nội dung công việc chính','<span class="log">'+show(p.mainWork)+'</span>']
  ];
}
function extendedCell(row,key) {
  if(['raci','raciFlow','raciResult','diagramNode','diagramEdge'].includes(row.type)&&registers[row.type].fields.some(f=>f.key===key&&f.source)){const target=lookup(row[key]);return '<td>'+(target?recordLink(target):'Chưa xác minh')+'</td>';}
  if(virtualKeys.includes(key)&&key!=='date') {
    const value=key==='latestReport'?phaseStats(row).latest:row[key];
    return '<td class="nowrap">'+dateText(value)+'</td>';
  }
  if(['parentId','workId','team','supervisor','work'].includes(key)) {
    const target=lookup(row[{team:'teamId',supervisor:'supervisorId',work:'workId'}[key]||key]);
    return '<td>'+(target?recordLink(target):esc(key==='work'?(row.work||'—'):key==='team'?(row.owner||'—'):'—'))+'</td>';
  }
  if(key==='owner'&&row.ownerId) return '<td>'+esc(shortRow(lookup(row.ownerId)))+'</td>';
  if(row.type==='resources'&&['ready','gap','status'].includes(key)) {
    const value=resourceData(row)[key];
    return '<td>'+(key==='status'?pill(value,value===resourceStates[2]?'green':value===resourceStates[1]?'amber':'gray'):vnd(value)+' '+esc(row.unit||''))+'</td>';
  }
  if(key==='weightShare') {
    const value=weightShare(row);
    return '<td class="num">'+(value===null?'—':vnd(Math.round(value*100)/100)+'%')+'</td>';
  }
  if(['design','assigned','quantity','productivity'].includes(key)) return '<td class="num">'+vnd(num(row[key]))+'</td>';
  if(row.type==='tasks'&&['plan','actual','status','due'].includes(key)) {
    const s=taskStats(row);
    if(key==='due') return '<td>'+dateText(s.due)+'</td>';
    if(key==='status') return '<td>'+pill(taskLabel(s))+'</td>';
    const pct=Math.min(100,Math.round(s[key]));
    return '<td class="progress-cell">'+pct+'%'+(key==='actual'?track(pct,'Tiến độ '+row.title):'')+'</td>';
  }
  if(['phases','reports'].includes(row.type)&&['actual','cumulative'].includes(key)) {
    const phase=row.type==='phases'?row:lookup(row.parentId);
    if(!phase) return '<td>—</td>';
    const total=row.type==='phases'?phaseStats(row).cumulative:sum(latestReports(phase).filter(r=>r.date<=row.date),'quantity');
    return '<td class="num">'+(key==='actual'?vnd(phase.quantity>0?Math.round(10000*total/phase.quantity)/100:0)+'%':vnd(total))+'</td>';
  }
  return null;
}
function relatedEditor(type,existing) {
  if(!existing) return '';
  const routings={resources:['resourceLog'],tasks:['phases'],phases:['reports']};
  const children=routings[type]||[];
  return children.map(child=>{
    const rows=projectRows(existing.project,child).filter(r=>r.parentId===existing.id);
    return '<section class="related-editor"><div class="panel-head"><h3>'+esc(registers[child].label)+'</h3>'+
      btn('child-record',registers[child].add,'plus',dataType(child)+' '+dataId(existing.id))+'</div>'+
      registerTable(child,rows)+'</section>';
  }).join('');
}
function stepLabel(value) {
  const step=bidTimeline.find(row=>String(row.n)===value);
  return step?step.n+'. '+step.label:value;
}
function taskLabel(stats) {
  return stats.complete?'Hoàn tất':stats.paused?'Tạm dừng':stats.started?'Đang thực hiện':'Chưa bắt đầu';
}
function taskTimelineRows(rows) {
  return rows.flatMap(task=>{
    const phases=projectRows(task.project,'phases').filter(r=>r.parentId===task.id);
    return phases.length?phases.map(phase=>({...phase,title:'Đợt '+phase.number+' · '+task.title,actual:Math.round(phaseStats(phase).actual)})):[task];
  });
}
function validateLinks(items) {
  const index=new Map(items.map(row=>[row.id,row]));
  for(const row of items) {
    if(row.type==='project') continue;
    for(const field of registers[row.type].fields.filter(f=>f.source)) {
      if(!row[field.key]) continue;
      const target=index.get(row[field.key]);
      const expected=['team','supervisor'].includes(field.source)?'people':field.source;
      if(target?.type!==expected||target.project!==row.project) throw Error('Bản sao có liên kết không hợp lệ trong '+registers[row.type].label+'.');
    }
    if(!['partners','departments','workitems'].includes(row.type)||!row.parentId) continue;
    const seen=new Set([row.id]);
    let cursor=row.parentId;
    while(cursor) {
      if(seen.has(cursor)) throw Error('Quan hệ cấp trên trong bản sao có vòng lặp.');
      seen.add(cursor);
      cursor=index.get(cursor)?.parentId;
    }
  }
}
function assertDeletable(row) {
  const linked=projectRows(row.project).some(other=>registers[other.type].fields.some(f=>f.source&&other[f.key]===row.id));
  if(linked) throw Error('Bản ghi còn được sử dụng trong gói thầu. Hãy cập nhật hoặc xóa bản ghi liên kết trước.');
  if(row.type==='reports'&&lookup(row.parentId)?.status==='Hoàn thành'&&row.quantity>0) throw Error('Mở lại đợt thi công trước khi xóa báo cáo sản lượng.');
}
function formNote(type,p,existing) {
  const notes={
    docs:'Người phụ trách lấy từ Sơ đồ tổ chức dự án. Chọn nhóm Hồ sơ thầu để hiển thị các trường tiến độ đấu thầu.',
    resources:'Người phụ trách lấy từ danh sách nhân sự dự án. Lưu nguồn lực trước để ghi các mốc dự kiến và đã đảm bảo.',
    tasks:'Lấy hạng mục từ Danh mục. Đội trưởng và Giám sát lấy từ nhân lực thi công đã phân công. Lưu công việc trước để lập đợt và báo cáo ngày.',
    phases:'Lưu đợt trước để ghi báo cáo ngày. Lũy kế và phần trăm hoàn thành được tính từ báo cáo theo thứ tự ngày.',
    reports:'Nhập riêng sản lượng của ngày báo cáo. Hệ thống tính lại lũy kế theo ngày sau mỗi lần lưu.'
  };
  const readiness=type==='resources'&&existing?resourceData(existing):null;
  const stats=type==='phases'&&existing?phaseStats(existing):null;
  const body=(notes[type]?'<p class="notes">'+esc(notes[type])+'</p>':'')+
    (existing?.owner&&['docs','resources','tasks'].includes(type)?'<p class="notes">Phụ trách trước đây · '+esc(existing.owner)+'</p>':'')+
    (readiness?'<p class="notes">'+esc(readiness.status)+' · Đã đảm bảo '+vnd(readiness.ready)+' · Còn thiếu '+vnd(readiness.gap)+' · Dự kiến bổ sung '+vnd(readiness.pending)+'</p>':'')+
    (stats?'<p class="notes">Báo cáo gần nhất '+dateText(stats.latest)+' · Lũy kế '+vnd(stats.cumulative)+' · Hoàn thành '+vnd(Math.round(stats.actual*100)/100)+'%</p>':'')+
    (type==='tasks'&&existing?'<p class="notes">Tỷ trọng hạng mục '+(weightShare(existing)===null?'—':vnd(Math.round(weightShare(existing)*100)/100)+'%')+'</p>':'');
  return body;
}
function bindBidEditor() {
  const form=dialog.querySelector('form');
  const output=form.querySelector('[data-forecast]');
  const refresh=()=>{
    const values=Object.fromEntries(new FormData(form));
    const enabled=values.kind==='Hồ sơ thầu';
    for(const field of form.querySelectorAll('[data-bid-field]')) {
      field.hidden=!enabled||(field.dataset.bidField==='directMode'&&values.bidMethod!=='Chỉ định');
      const control=field.querySelector('input,select,textarea');
      control.disabled=field.hidden;
      control.required=enabled&&['bidMethod','bidChannel','bidStep'].includes(control.name);
    }
    output.hidden=!enabled;
    if(!enabled) return;
    try {
      const forecast=approval({...values,bidDate:values.bidDate||today()});
      output.textContent=forecast?'Phê duyệt kết quả lựa chọn nhà thầu · '+dateText(forecast.date)+
        (forecast.actual?' · Thực tế':' · Dự báo'+(forecast.remaining!=null?' · '+forecast.remaining+' ngày lịch':'')):
        'Bổ sung bước, hình thức và ngày phê duyệt thực tế nếu đã qua bước phê duyệt.';
    } catch(e) { output.textContent=e.message; }
  };
  form.addEventListener('input',refresh);
  refresh();
}
function splitLegacyDepartments(items) {
  const occupied=new Set(items.map(r=>r.id));
  for(const old of [...items]) {
    if(old.type!=='departments'||old.title!=='Ban Giám đốc / Ban Điều hành Dự án') continue;
    const base=old.id.slice(0,75)+'-execution';
    let nextId=base,n=1;
    while(occupied.has(nextId)) nextId=base+'-'+n++;
    occupied.add(nextId);
    old.title='Ban Giám đốc';
    old.kind='Ban Giám đốc';
    for(const child of items) if(child.type==='departments'&&child.project===old.project&&child.parentId===old.id) child.parentId=nextId;
    items.push({id:nextId,type:'departments',project:old.project,title:'Ban Điều hành Dự án',kind:'Ban Điều hành Dự án',parentId:old.id,
      duty:'Điều phối thực hiện dự án, quản lý tiến độ và phối hợp các bộ phận; báo cáo Ban Giám đốc.'});
  }
  return items;
}
function seedDepartments(p) {
  if(!p||p.demo) return;
  const current=projectRows(p.id,'departments');
  const matches=name=>current.find(r=>r.title===name);
  const rootId=matches(departmentNames[0])?.id||id();
  const executionId=matches(departmentNames[1])?.id||id();
  const defaults=[
    'Chỉ đạo tổng thể, phê duyệt theo thẩm quyền và xử lý vấn đề vượt thẩm quyền Ban Điều hành Dự án.',
    'Điều phối thực hiện dự án, quản lý tiến độ và phối hợp các bộ phận; báo cáo Ban Giám đốc.',
    'Đảm bảo vật tư, nhân lực, thiết bị, phương tiện và kho bãi theo kế hoạch.',
    'Tổ chức đội thi công, phân bổ khối lượng và cập nhật tiến độ.',
    'Giám sát hiện trường, tiến độ, chất lượng và nghiệm thu công việc.',
    'Theo dõi an toàn lao động, vệ sinh môi trường và phòng chống cháy nổ.',
    'Tập hợp hồ sơ nghiệm thu, hoàn công, bàn giao và quyết toán.'
  ];
  const missing=departmentNames.flatMap((name,i)=>matches(name)?[]:[{id:i===0?rootId:i===1?executionId:id(),title:name,kind:i<2?name:'Bộ phận',
    ...(i?{parentId:i===1?rootId:executionId}:{}),duty:defaults[i],project:p.id,type:'departments'}]);
  if(!missing.length) return toast('Các bộ phận mẫu đã có trong gói thầu.');
  change([...db.items,...missing],p,'Bổ sung bộ phận mẫu',missing.map(r=>r.title).join(', '));
}
