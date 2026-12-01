'use strict';
const raciGroups=['Xúc tiến & phát triển khách hàng','Dự thầu & tư cách pháp lý','Hợp đồng với CĐT & phân giao nội bộ','Thiết kế & giải pháp kỹ thuật','Kế hoạch, ngân sách & nguồn vốn','Mua sắm, vật tư & nhà thầu phụ','Nhân lực & tổ chức thi công','Chất lượng, an toàn & nghiệm thu','Hoàn công, bàn giao & bảo hành','Hóa đơn, thanh toán & công nợ','Doanh thu, chi phí & đối soát nội bộ','Báo cáo kết quả & phân bổ chỉ tiêu'];
const unitRef=(key,label,required=false)=>refField(key,label,'partners',required);
const raciState=()=>state(['Dự thảo','Chờ xác nhận','Đã xác nhận']);
Object.assign(registers,{
 raci:define('Phân công nhiệm vụ RACI','Thêm nhóm nhiệm vụ','users',['title','kind','rUnit','aUnit','status'],[
  title('Nhiệm vụ / Phạm vi đầu ra'),optionalChoice('kind','Nhóm nghiệp vụ',raciGroups),
  unitRef('rUnit','R — Đơn vị chủ trì thực hiện'),areaNote('rOthers','R — Các đơn vị cùng thực hiện (ghi rõ phần việc)'),
  unitRef('aUnit','A — Một đơn vị chịu trách nhiệm cuối cùng'),areaNote('cUnits','C — Đơn vị cần tham vấn'),areaNote('iUnits','I — Đơn vị cần được thông báo'),
  refField('ownerId','Đầu mối phối hợp','people'),areaNote('output','Đầu ra / Tiêu chí hoàn thành'),areaNote('handoff','Cơ chế phối hợp / Điểm bàn giao'),
  areaNote('escalation','Thẩm quyền xử lý / Cấp giải quyết khi vướng mắc'),due('Hạn đầu ra'),refField('docId','Căn cứ hồ sơ / phân công','docs'),link('Liên kết căn cứ bổ sung'),raciState(),person('Người xác nhận'),day('confirmed','Ngày xác nhận'),desc()]),
 raciFlow:define('Luồng hồ sơ & chứng từ','Thêm luồng hồ sơ','file',['title','raciId','fromUnit','checkUnit','signUnit','toUnit','status'],[
  title('Tên luồng / Bộ hồ sơ'),refField('raciId','Nhiệm vụ RACI liên quan','raci'),optionalChoice('kind','Nhóm chứng từ',['Hồ sơ thầu','Hợp đồng CĐT','Thỏa thuận / Hợp đồng nội bộ','Mua sắm / Chi phí','Nghiệm thu / Bàn giao','Hóa đơn / Thanh toán','Đối soát / Ghi nhận kết quả','Khác']),
  unitRef('fromUnit','Đơn vị lập / gửi'),unitRef('checkUnit','Đơn vị kiểm tra'),unitRef('signUnit','Đơn vị ký / phát hành'),unitRef('toUnit','Đơn vị nhận / lưu'),
  areaNote('externalParty','Bên nhận ngoài ACT / CĐT (nếu có)'),areaNote('signer','Người ký / Căn cứ ủy quyền'),areaNote('documents','Thành phần hồ sơ & điều kiện chuyển bước'),f('sla','Thời hạn xử lý / phản hồi'),
  areaNote('returnRule','Xử lý hồ sơ thiếu / trả lại / leo thang'),refField('docId','Hồ sơ pháp lý liên quan','docs'),link(),raciState(),desc()]),
 raciResult:define('Vai trò pháp lý & ghi nhận kết quả','Thêm cơ chế theo đơn vị','wallet',['title','unitId','legalRole','revenueUnit','costUnit','basis','status'],[
  title('Tên cơ chế / Phạm vi phân giao'),unitRef('unitId','Đơn vị được phân giao',true),refField('raciId','Nhiệm vụ RACI liên quan','raci'),
  optionalChoice('legalRole','Vai trò theo hồ sơ thầu / hợp đồng',['Nhà thầu ký với CĐT','Thành viên liên danh','Nhà thầu phụ','Đơn vị cung cấp nội bộ','Đơn vị điều phối / hỗ trợ','Chưa xác minh']),
  unitRef('contractUnit','Pháp nhân ký hợp đồng với CĐT'),unitRef('invoiceUnit','Pháp nhân xuất hóa đơn cho CĐT'),unitRef('revenueUnit','Đơn vị ghi nhận doanh thu kế toán'),unitRef('costUnit','Đơn vị tập hợp / ghi nhận chi phí'),
  areaNote('scope','Phạm vi công việc & trách nhiệm chi phí'),areaNote('internalContract','Cơ chế giao dịch nội bộ / Bên mua, bên bán / Chứng từ'),
  areaNote('recognition','Điều kiện và kỳ ghi nhận doanh thu, chi phí đã được xác nhận'),
  f('pool','Mã nhóm chỉ tiêu quản trị (cùng mã để kiểm tra tỷ trọng)'),f('period','Kỳ đánh giá'),f('metric','Tên chỉ tiêu kết quả'),areaNote('basis','Cơ sở tính, công thức và nguồn số liệu'),
  f('share','Tỷ trọng phân bổ chỉ tiêu quản trị (%)','moneyOptional'),areaNote('elimination','Nguyên tắc loại trừ trùng / Đối soát nội bộ'),
  refField('docId','Căn cứ hợp đồng / quyết định phân giao','docs'),link('Liên kết căn cứ bổ sung'),raciState(),person('Người xác nhận'),day('confirmed','Ngày xác nhận'),desc()])
});
groups[1][1].splice(groups[1][1].findIndex(x=>x[0]==='organization'),0,['raci','Phân công nhiệm vụ RACI','users']);
Object.assign(featureLabels,{rUnit:'R · Thực hiện',aUnit:'A · Chịu trách nhiệm',raciId:'Nhiệm vụ RACI',fromUnit:'Lập / Gửi',checkUnit:'Kiểm tra',signUnit:'Ký / Phát hành',toUnit:'Nhận / Lưu',unitId:'Đơn vị',legalRole:'Vai trò pháp lý',revenueUnit:'Doanh thu kế toán',costUnit:'Chi phí',basis:'Cơ chế chỉ tiêu'});
function raciRules(type,row){
 if(!['raci','raciFlow','raciResult'].includes(type))return;
 if(type==='raciResult'&&row.share!==null&&row.share!==undefined&&(row.share<0||row.share>100))throw Error('Tỷ trọng quản trị phải từ 0 đến 100%.');
 if(type==='raciResult'&&row.share!==null&&row.share!==undefined&&(!row.pool||!row.period||!row.metric))throw Error('Nhập mã nhóm, kỳ và tên chỉ tiêu trước khi phân bổ tỷ trọng.');
 if(row.status!=='Đã xác nhận')return;
 const keys=type==='raci'?['rUnit','aUnit','output','owner','confirmed']:type==='raciFlow'?['raciId','fromUnit','checkUnit','signUnit','toUnit','documents']:['unitId','scope','basis','owner','confirmed'];
 if(keys.some(k=>!row[k]))throw Error('Chưa đủ thông tin để xác nhận. Bổ sung vai trò, đầu ra / luồng chứng từ và thông tin xác nhận; hoặc lưu Dự thảo.');
 if(!row.docId&&!row.link)throw Error('Cần liên kết hồ sơ căn cứ trước khi xác nhận.');
 if(type==='raciResult'&&(!row.legalRole||row.legalRole==='Chưa xác minh'))throw Error('Vai trò pháp lý chưa được xác minh.');
}
function raciModule(p){
 if(!p)return heading('Phân công nhiệm vụ RACI','Vai trò liên đơn vị, luồng chứng từ và kết quả theo từng gói thầu.')+moduleScope()+(view.scope?raciModule(lookup(view.scope)):'');
 const rows=projectRows(p.id,'raci'), results=projectRows(p.id,'raciResult');
 const units=projectRows(p.id,'partners');
 const cell=v=>esc(v||'Chưa phân công');
 const matrix=table(['Nhóm nghiệp vụ / Nhiệm vụ','R · Thực hiện','A · Chịu trách nhiệm cuối cùng','C · Tham vấn','I · Nhận thông tin','Đầu ra / Phối hợp','Trạng thái'],rows.map(r=>'<tr><td><button class="text-btn" data-act="inspect" '+dataId(r.id)+'>'+esc(r.title)+'</button><small>'+esc(r.kind)+'</small></td><td>'+cell(lookup(r.rUnit)?.title)+(r.rOthers?'<small>'+esc(r.rOthers)+'</small>':'')+'</td><td>'+cell(lookup(r.aUnit)?.title)+'</td><td>'+cell(r.cUnits)+'</td><td>'+cell(r.iUnits)+'</td><td>'+cell(r.output)+'<small>'+esc(r.handoff)+'</small></td><td>'+pill(r.status)+'</td></tr>'));
 const pools=new Map();
 for(const r of results)if(r.pool&&r.period&&r.metric){const key=JSON.stringify([r.pool,r.period,r.metric]);if(!pools.has(key))pools.set(key,[]);pools.get(key).push(r);}
 const allocations=table(['Nhóm / Kỳ / Chỉ tiêu','Tổng tỷ trọng đã nhập','Kiểm tra'],[...pools].map(([key,list])=>{const total=list.reduce((a,r)=>a+(r.share??0),0),missing=list.some(r=>r.share==null);return '<tr><td>'+esc(JSON.parse(key).join(' · '))+'</td><td>'+vnd(total)+'%</td><td>'+pill(total>100?'Vượt 100% — cần đối soát':missing?'Còn tỷ trọng chưa nhập':total<100?'Chưa phân bổ đủ 100%':'Đủ 100% về số học',total>100?'red':'amber')+'</td></tr>';}));
 return '<div class="stack">'+panel('Nguyên tắc phối hợp liên đơn vị','R: thực hiện · A: chịu trách nhiệm cuối cùng · C: tham vấn · I: nhận thông tin','<div class="panel-body"><p>Mỗi nhiệm vụ đã xác nhận có một A và ít nhất một R; A có thể đồng thời là R. Vai trò được xác định theo từng gói thầu, không mặc định cho Holding, Telecom hay IDS.</p><p>Đơn vị và đầu mối dùng chung với Sơ đồ tổ chức dự án. '+(units.length?'Đã khai báo '+units.length+' bên tham gia.':'Hãy khai báo các pháp nhân tham gia trước khi phân công.')+'</p><p>RACI là phân công nghiệp vụ, không phải quyền truy cập phần mềm. Phân công không tự xác lập tư cách nhà thầu, quyền xuất hóa đơn hoặc doanh thu kế toán. Nội dung chưa có căn cứ giữ ở trạng thái Dự thảo.</p></div>',actionLink('organization','Khai báo đơn vị & nhân sự',p))+
 panel('Ma trận RACI theo nhóm nghiệp vụ','Nhấn nhiệm vụ để cập nhật. Khung mẫu chỉ bổ sung tên nhóm; chưa gán trách nhiệm.',matrix,p.demo?'':btn('seed-raci','Bổ sung khung nghiệp vụ','plus',dataId(p.id))+btn('new-record','Thêm nhiệm vụ','plus',dataType('raci')))+
 sectionRegister('raciFlow',p,projectRows(p.id,'raciFlow'))+
 sectionRegister('raciResult',p,results)+panel('Kiểm tra phân bổ chỉ tiêu quản trị','Tỷ trọng được kiểm tra theo cùng mã nhóm, kỳ và tên chỉ tiêu. Không tự cộng vào P&L hoặc doanh thu kế toán.',allocations)+
 panel('Liên kết hồ sơ và kết quả','', '<div class="panel-body"><p>Đối chiếu hồ sơ thầu / hợp đồng → phân giao nội bộ → thực hiện và nghiệm thu → chứng từ doanh thu, chi phí → đối soát và đánh giá chỉ tiêu. Ghi rõ bên lập, kiểm tra, ký và nhận ở từng bước.</p><p>Doanh thu kế toán, giao dịch nội bộ và doanh thu quy đổi để đánh giá đóng góp được theo dõi riêng. Tổng tỷ trọng 100% chỉ là kiểm tra số học, chưa xác nhận cơ sở pháp lý hoặc số liệu.</p></div>',actionLink('docs','Pháp lý & hồ sơ',p)+actionLink('finance','P&L & công nợ',p))+'</div>';
}
workflowPages.raci=raciModule;
document.addEventListener('click',event=>{
 const el=event.target.closest('[data-act="seed-raci"]');if(!el)return;
 try{const p=lookup(el.dataset.id);if(!p||p.demo)return;
 const existing=projectRows(p.id,'raci');const missing=raciGroups.filter(kind=>!existing.some(r=>r.kind===kind));
 if(!missing.length)return toast('Đã có đủ nhóm nghiệp vụ trong khung.');
 change([...db.items,...missing.map(kind=>({id:id(),project:p.id,type:'raci',title:kind,kind,status:'Dự thảo'}))],p,'Bổ sung khung RACI','Thêm '+missing.length+' nhóm chưa phân công');
 }catch(e){toast(e.message);}
});
