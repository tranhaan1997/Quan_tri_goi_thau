'use strict';
const stages = ['Pháp lý & hợp đồng','Chuẩn bị thi công','Thi công','Nghiệm thu','Hoàn công & quyết toán','Hóa đơn & thu tiền','Đã đóng'];
const gateTemplates = [
  ['Hợp đồng và phụ lục được xác nhận','Thiết kế, phạm vi và hồ sơ pháp lý áp dụng được rà soát','Bảo lãnh, bảo hiểm và điều kiện khởi công theo hồ sơ gói thầu'],
  ['Mặt bằng và đầu mối phối hợp được bàn giao','Biện pháp thi công, kế hoạch chất lượng và an toàn được duyệt','Vật tư, nhân lực, phương tiện, thiết bị và kho bãi sẵn sàng'],
  ['Các hạng mục thi công đạt mốc bàn giao','Các vấn đề tiến độ, chất lượng và an toàn trọng yếu được xử lý'],
  ['Biên bản nghiệm thu và bảng xác nhận khối lượng đầy đủ','Danh sách tồn tại được xử lý hoặc có thỏa thuận bàn giao'],
  ['Bản vẽ hoàn công và hồ sơ bàn giao đã nộp','Quyết toán và phát sinh được xác nhận','Trách nhiệm bảo hành và khoản giữ lại được ghi nhận'],
  ['Hóa đơn theo hồ sơ đã được đối chiếu','Công nợ, tạm ứng và khoản giữ lại đã đối chiếu hoặc có kế hoạch theo dõi']
];
const lifecycle = ['Chưa thực hiện','Đang xử lý','Chờ xác nhận','Hoàn tất'];
const issueStates = ['Mở','Đang xử lý','Chờ xác nhận','Đã đóng'];
const groups = [
  ['Điều hành', [['home','Tổng quan','grid'],['projects','Danh mục gói thầu','folder']]],
  ['Nghiệp vụ', [['docs','Pháp lý & hồ sơ','file'],['resources','Nguồn lực','box'],['tasks','Tiến độ thi công','calendar'],['coord','Phối hợp & vướng mắc','users'],['quality','Chất lượng & an toàn','shield'],['close','Hoàn công & quyết toán','check'],['finance','P&L & công nợ','wallet']]],
  ['Hệ thống', [['history','Nhật ký thay đổi','history']]]
];
const f = (key,label,type='text',options,required=false) => ({key,label,type,options,required});
const title = label => f('title',label,'text',null,true);
const person = (label='Người phụ trách') => f('owner',label);
const due = (label='Hạn xử lý') => f('due',label,'date');
const state = (options=lifecycle) => f('status','Trạng thái','select',options,true);
const choice = (key,label,options) => f(key,label,'select',options,true);
const desc = (label='Ghi chú') => f('notes',label,'textarea');
const link = (label='Liên kết hồ sơ (http/https)') => f('link',label,'url');
const amount = (key,label) => f(key,label,'money');
const fields = (label, extras) => [title(label),...extras];
const registers = {
  docs:{label:'Pháp lý & hồ sơ', help:'Theo dõi phiên bản, thời hạn và tình trạng phê duyệt hồ sơ của từng gói thầu.', icon:'file', add:'Thêm hồ sơ', columns:['title','kind','owner','due','status','link'], fields:fields('Tên hồ sơ',[choice('kind','Nhóm hồ sơ',['Pháp lý','Hợp đồng / Phụ lục','Bảo lãnh / Bảo hiểm','Thiết kế / Bản vẽ','Biện pháp thi công','Bàn giao mặt bằng','Hồ sơ khác']),f('ref','Số hiệu / Phiên bản'),person(),due('Hạn nộp / Ngày hết hiệu lực'),state(['Chưa nộp','Đã nộp','Cần bổ sung','Đã duyệt / Có hiệu lực']),link(),desc()])},
  resources:{label:'Nguồn lực',help:'Đối chiếu số lượng cần và số lượng đã sẵn sàng theo từng hạng mục và mốc huy động.',icon:'box',add:'Thêm nguồn lực',columns:['title','kind','needed','ready','gap','due','owner'],fields:fields('Tên nguồn lực',[choice('kind','Nhóm nguồn lực',['Vật tư','Nhân lực','Phương tiện','Thiết bị','Kho bãi','Nhà thầu phụ','Nguồn lực khác']),f('work','Hạng mục sử dụng'),f('unit','Đơn vị tính'),f('needed','Số lượng cần','quantity'),f('ready','Đã sẵn sàng','quantity'),due('Ngày cần'),person(),f('source','Nhà cung cấp / Vị trí'),desc()])},
  tasks:{label:'Tiến độ thi công',help:'Theo dõi tiến độ thực tế và kế hoạch từng hạng mục. Tỷ trọng dùng để tính tiến độ chung.',icon:'calendar',add:'Thêm công việc',columns:['title','start','due','plan','actual','variance','owner','status'],fields:fields('Tên công việc / Hạng mục',[f('code','Mã WBS'),f('area','Khu vực / Mũi thi công'),f('predecessor','Mã công việc trước'),person('Đội thi công / Phụ trách'),f('start','Ngày bắt đầu','date'),due('Hạn hoàn thành'),f('weight','Tỷ trọng','quantity'),f('plan','Kế hoạch kỳ này (%)','percent'),f('actual','Hoàn thành thực tế (%)','percent'),f('done','Ngày hoàn thành thực tế','date'),state(['Chưa bắt đầu','Đang thực hiện','Tạm dừng','Hoàn tất']),desc('Vướng mắc / Nhật ký thi công')])},
  coord:{label:'Phối hợp & vướng mắc',help:'Ghi nhận yêu cầu, quyết định và cam kết xử lý giữa CĐT, tư vấn, ACT và các đơn vị liên quan.',icon:'users',add:'Thêm đầu việc phối hợp',columns:['title','partner','priority','owner','due','status'],fields:fields('Nội dung cần phối hợp',[choice('kind','Loại',['Yêu cầu thông tin (RFI)','Họp / Quyết định','Mặt bằng','Vướng mắc kỹ thuật','Thay đổi / Phát sinh','Rủi ro','Phối hợp khác']),f('partner','Đơn vị / Đầu mối phối hợp'),person('Người đầu mối ACT'),choice('priority','Ưu tiên',['Bình thường','Cao','Khẩn']),due(),state(issueStates),desc('Quyết định / Hành động tiếp theo'),link('Liên kết biên bản (http/https)')])},
  quality:{label:'Chất lượng & an toàn',help:'Quản lý kiểm tra, yêu cầu nghiệm thu, sai lỗi và hành động khắc phục tại công trường.',icon:'shield',add:'Thêm mục kiểm soát',columns:['title','kind','result','owner','due','status','link'],fields:fields('Hạng mục / Nội dung kiểm soát',[choice('kind','Loại kiểm soát',['Kiểm tra vật tư đầu vào','Kiểm tra thi công','Thí nghiệm / Kiểm định','Yêu cầu nghiệm thu (IR)','Sai lỗi chất lượng (NCR)','An toàn lao động (HSE)','Môi trường']),f('criteria','Tiêu chí / Tài liệu đối chiếu'),person(),due('Hạn kiểm tra / Khắc phục'),choice('result','Kết quả',['Chưa đánh giá','Đạt','Không đạt','Cần kiểm tra lại']),state(issueStates),link('Liên kết minh chứng (http/https)'),desc('Sai lỗi / Hành động khắc phục')])},
  close:{label:'Hoàn công & quyết toán',help:'Quản lý hồ sơ nghiệm thu, hoàn công, bàn giao, quyết toán và nghĩa vụ bảo hành.',icon:'check',add:'Thêm mốc hồ sơ',columns:['title','kind','owner','amount','due','status','link'],fields:fields('Nội dung hồ sơ / Mốc',[choice('kind','Loại',['Xác nhận khối lượng','Nghiệm thu giai đoạn','Nghiệm thu bàn giao','Bản vẽ hoàn công','Hồ sơ bàn giao / Vận hành','Quyết toán','Bảo hành / Khoản giữ lại']),f('ref','Biên bản / Số hồ sơ'),person(),due('Hạn xác nhận'),state(['Chưa lập','Đang lập','Đã nộp','Cần bổ sung','Đã xác nhận']),amount('amount','Giá trị đối chiếu trước VAT (đồng)'),link(),desc()])},
  changes:{label:'Phát sinh hợp đồng',icon:'file',add:'Thêm phát sinh',columns:['title','owner','amount','due','status','link'],fields:fields('Nội dung phát sinh',[f('ref','Số phụ lục / Phiếu đề nghị'),person(),f('amount','Điều chỉnh trước VAT (đồng)','signed'),due('Hạn phê duyệt'),state(['Đề xuất','Đang thẩm định','Đã duyệt','Từ chối']),link(),desc()])},
  revenue:{label:'Doanh thu ghi nhận',icon:'wallet',add:'Ghi nhận doanh thu',columns:['title','ref','due','amount','status'],fields:fields('Đợt ghi nhận',[f('ref','Biên bản nghiệm thu / Chứng từ'),due('Ngày ghi nhận'),f('amount','Giá trị trước VAT (đồng)','signed'),state(['Dự kiến','Đã ghi nhận']),desc()])},
  cost:{label:'Chi phí',icon:'wallet',add:'Thêm chi phí',columns:['title','kind','committed','amount','due'],fields:fields('Khoản chi phí',[choice('kind','Nhóm chi phí',['Vật tư','Nhân công','Nhà thầu phụ','Phương tiện / Thiết bị','Kho bãi','Chi phí chung','Khác']),f('ref','Mã PO / Chứng từ'),amount('committed','Tổng cam kết trước VAT (đồng)'),amount('amount','Đã phát sinh trước VAT (đồng)'),due('Ngày chứng từ'),desc()])},
  invoice:{label:'Hóa đơn & công nợ',icon:'file',add:'Thêm hóa đơn',columns:['title','date','due','gross','paid','balance','status','link'],fields:fields('Số hóa đơn / Đợt lập hóa đơn',[f('ref','Đợt nghiệm thu / Quyết toán'),f('date','Ngày xuất hóa đơn','date'),due('Hạn thanh toán'),state(['Dự kiến','Đã xuất','Đã hủy']),amount('amount','Tiền trước VAT (đồng)'),amount('vat','Tiền VAT (đồng)'),amount('paid','Đã thu / Đã bù trừ gồm VAT (đồng)'),amount('retained','Khoản giữ lại trong số chưa thu (đồng)'),f('received','Ngày thu / Bù trừ gần nhất','date'),link('Liên kết hóa đơn (http/https)'),desc('Tham chiếu thu tiền / Bù trừ tạm ứng / Hạn thu khoản giữ lại')])},
  gates:{label:'Điều kiện chuyển giai đoạn',icon:'check',add:'Thêm điều kiện',columns:['title','owner','due','status','link'],fields:fields('Điều kiện',[person(),due(),state(['Chưa đạt','Đạt','Không áp dụng']),link('Liên kết minh chứng (http/https)'),desc('Căn cứ xác nhận / Lý do không áp dụng')])}
};
const projectFields = [
  f('code','Mã gói thầu','text',null,true),title('Tên gói thầu'),
  f('client','Chủ đầu tư','text',null,true),person('Chỉ huy trưởng / QLDA'),
  f('unit','Đơn vị thực hiện'),f('site','Địa điểm công trường'),
  f('contractRef','Số hợp đồng'),f('start','Ngày bắt đầu','date'),due('Hạn bàn giao theo hợp đồng'),
  amount('contract','Hợp đồng gốc trước VAT (đồng)'),amount('budget','Ngân sách chi phí trước VAT (đồng)'),
  f('remaining','Chi phí ước tính còn lại trước VAT (đồng)','moneyOptional'),desc('Phạm vi / Ghi chú')
];
const blank = () => ({version:1,items:[],history:[],showDemo:true});
function setGates(id, stage, makeId) {
  return (gateTemplates[stage] || []).map(name => ({ id:makeId(), project:id, type:'gates', stage, title:name, status:'Chưa đạt' }));
}
function seed(now) {
  const rel = offset => {
    const date = new Date(now + 'T12:00:00Z');
    date.setUTCDate(date.getUTCDate()+offset);
    return date.toISOString().slice(0,10);
  };
  const items = [
    ['xl01','XL-2601','Hạ tầng viễn thông KCN An Phú','CĐT KCN An Phú','Nguyễn Minh Quân',2,18500000000,14700000000,7100000000,44,-40],
    ['xl02','XL-2602','Tuyến cáp quang khu đô thị Đông Nam','Ban QLDA Đông Nam','Trần Thế Anh',4,9800000000,8100000000,850000000,20,-80],
    ['xl03','XL-2603','Hệ thống phủ sóng trong tòa nhà Riverside','CĐT Riverside','Lê Hoàng Nam',1,14300000000,12100000000,null,65,-16],
    ['xl04','XL-2604','Cải tạo mạng ngoại vi cụm công nghiệp Bắc An','Ban QLDA Bắc An','Vũ Anh Duy',5,7600000000,6130000000,220000000,-4,-120],
    ['xl05','XL-2605','Hạ tầng kỹ thuật tòa nhà Central','CĐT Central','Phạm Quốc Việt',0,8200000000,6700000000,null,94,-4]
  ].map(([id,code,title,client,owner,stage,contract,budget,remaining,end,start])=>({id,type:'project',code,title,client,owner,stage,contract,budget,remaining,start:rel(start),due:rel(end),unit:'ACT Group',demo:true}));
  let serial=0;
  const append = (p,type,record) => items.push({id:'demo-'+(++serial),type,project:p,...record});
  for(const p of [...items]) for(let i=0;i<=p.stage;i++) {
    const gates=setGates(p.id,i,()=> 'demo-'+(++serial));
    gates.forEach((row,index)=>items.push({...row,owner:p.owner,due:rel(5+index),status:i<p.stage||index===0&&p.stage>=2?'Đạt':'Chưa đạt'}));
  }
  append('xl01','docs',{title:'Phụ lục phạm vi thi công tuyến cáp',kind:'Hợp đồng / Phụ lục',ref:'PL-01',owner:'Pháp chế dự án',due:rel(-2),status:'Cần bổ sung'});
  append('xl01','tasks',{title:'Thi công tuyến ống trục chính',code:'WBS-01',owner:'Đội xây lắp số 1',start:rel(-31),due:rel(-2),plan:100,actual:72,weight:60,status:'Đang thực hiện'});
  append('xl01','tasks',{title:'Kéo cáp và kiểm tra suy hao',code:'WBS-02',owner:'Đội cáp quang',start:rel(-12),due:rel(12),plan:50,actual:42,weight:40,status:'Đang thực hiện'});
  append('xl02','tasks',{title:'Thi công và nghiệm thu tuyến',owner:'Trần Thế Anh',start:rel(-70),due:rel(-9),plan:100,actual:100,weight:1,status:'Hoàn tất',done:rel(-8)});
  append('xl03','tasks',{title:'Lắp đặt hệ thống IBS',owner:'Đội IBS',start:rel(5),due:rel(51),plan:0,actual:0,weight:1,status:'Chưa bắt đầu'});
  append('xl04','tasks',{title:'Bàn giao hạ tầng mạng ngoại vi',owner:'Vũ Anh Duy',start:rel(-90),due:rel(-14),plan:100,actual:100,weight:1,status:'Hoàn tất',done:rel(-15)});
  append('xl03','resources',{title:'Cáp feeder 7/8',kind:'Vật tư ACT cấp',work:'Hệ thống IBS',unit:'m',needed:2400,ready:1600,due:rel(2),owner:'Điều phối vật tư'});
  append('xl01','resources',{title:'Tổ thi công tuyến trục',kind:'Nhân lực',unit:'người',needed:16,ready:16,due:rel(-25),owner:'Chỉ huy trưởng'});
  append('xl01','coord',{title:'Giải phóng mặt bằng đoạn B2',kind:'Mặt bằng',partner:'Ban QLDA CĐT',priority:'Khẩn',owner:'Nguyễn Minh Quân',due:rel(1),status:'Đang xử lý'});
  append('xl01','quality',{title:'Kiểm tra lại mối hàn tuyến A1',kind:'Sai lỗi chất lượng (NCR)',owner:'QA/QC công trường',due:rel(1),result:'Không đạt',status:'Đang xử lý'});
  append('xl02','close',{title:'Nộp bản vẽ hoàn công',kind:'Bản vẽ hoàn công',owner:'Trần Thế Anh',due:rel(3),status:'Đang lập'});
  append('xl01','changes',{title:'Điều chỉnh tuyến ống kỹ thuật',amount:350000000,due:rel(-7),status:'Đã duyệt'});
  append('xl01','revenue',{title:'Khối lượng nghiệm thu đợt 1',amount:6200000000,due:rel(-12),status:'Đã ghi nhận'});
  append('xl02','revenue',{title:'Nghiệm thu lũy kế',amount:9450000000,due:rel(-5),status:'Đã ghi nhận'});
  append('xl04','revenue',{title:'Nghiệm thu bàn giao',amount:7600000000,due:rel(-15),status:'Đã ghi nhận'});
  append('xl01','cost',{title:'Chi phí thi công lũy kế',kind:'Chi phí chung',committed:8200000000,amount:6460000000,due:rel(-1)});
  append('xl02','cost',{title:'Chi phí thi công lũy kế',kind:'Chi phí chung',committed:7900000000,amount:7310000000,due:rel(-1)});
  append('xl04','cost',{title:'Chi phí thi công lũy kế',kind:'Chi phí chung',committed:5930000000,amount:5760000000,due:rel(-1)});
  append('xl04','invoice',{title:'HĐ minh họa 004',date:rel(-30),due:rel(-3),status:'Đã xuất',amount:4000000000,vat:400000000,paid:2500000000,retained:200000000});
  return items;
}
