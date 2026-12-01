'use strict';
const noInfo='Chưa có thông tin';
const priceStates=[noInfo,'Dự kiến','Chính thức'];
const actUnits=['ACT Holding','ACT Telecom','ACT Service','ACT IDS','ACT NET','ACT Energy','ACT Solution','ACT Hightech','SDT','ACT Group','ACT Miền Nam'];
const provinces='An Giang|Bắc Ninh|Cà Mau|Cần Thơ|Cao Bằng|Đà Nẵng|Đắk Lắk|Điện Biên|Đồng Nai|Đồng Tháp|Gia Lai|Hà Nội|Hà Tĩnh|Hải Phòng|Hưng Yên|Huế|Khánh Hòa|Lai Châu|Lâm Đồng|Lạng Sơn|Lào Cai|Nghệ An|Ninh Bình|Phú Thọ|Quảng Ngãi|Quảng Ninh|Quảng Trị|Sơn La|Tây Ninh|Thái Nguyên|Thanh Hóa|TP.HCM|Tuyên Quang|Vĩnh Long'.split('|');
const optionalChoice=(key,label,options)=>f(key,label,'select',options);
const requiredText=(key,label)=>f(key,label,'text',null,true);
const qty=(key,label,required=false)=>f(key,label,'quantity',null,required);
const day=(key,label,required=false)=>f(key,label,'date',null,required);
const areaNote=(key,label)=>f(key,label,'textarea');
const refField=(key,label,source,required=false)=>({...f(key,label,'ref',null,required),source});
const priceFields=(key,label)=>[optionalChoice(key+'Status',label+' gồm VAT · trạng thái',priceStates),f(key+'Gross',label+' gồm VAT (đồng)','moneyOptional')];
const issueFields=[day('issueDate','Ngày phát sinh'),areaNote('issue','Vướng mắc'),areaNote('solution','Đề xuất / Phương án xử lý'),areaNote('resolution','Tiến độ giải quyết')];
projectFields.splice(0,projectFields.length,
  title('Tên gói thầu'),f('code','Mã gói thầu'),
  requiredText('client','Tên doanh nghiệp CĐT theo Giấy phép ĐKKD'),f('taxId','Mã số ĐKKD / MST'),
  f('investment','Tên dự án theo giấy phép đầu tư'),areaNote('mainWork','Nội dung công việc chính của gói thầu'),
  optionalChoice('leadUnit','Đơn vị chủ trì',actUnits),optionalChoice('province','Tỉnh / Thành phố',provinces),f('site','Địa điểm công trường'),
  f('contractRef','Số hợp đồng'),day('signedDate','Ngày ký hợp đồng'),person('Chỉ huy trưởng / QLDA'),
  ...priceFields('estimate','Giá dự toán gói thầu'),...priceFields('bid','Giá dự thầu'),...priceFields('contract','Giá hợp đồng'),
  f('contractVat','Tiền VAT của giá hợp đồng (đồng)','moneyOptional'),amount('contract','Giá hợp đồng trước VAT dùng cho P&L (đồng)'),
  optionalChoice('startStatus','Ngày bắt đầu · trạng thái',[noInfo,'Kế hoạch']),day('start','Ngày bắt đầu'),
  optionalChoice('dueStatus','Ngày hoàn thành · trạng thái',[noInfo,'Kế hoạch','Yêu cầu của CĐT']),due('Ngày hoàn thành'),
  amount('budget','Ngân sách chi phí trước VAT (đồng)'),f('remaining','Chi phí ước tính còn lại trước VAT (đồng)','moneyOptional'),
  f('unit','Đơn vị thực hiện (dữ liệu cũ)'),desc('Phạm vi / Ghi chú'));

const bidMethods=['Chỉ định','Chào hàng cạnh tranh','Đấu thầu hạn chế','Đấu thầu rộng rãi'];
const bidSteps=bidTimeline.map(step=>String(step.n));
const bidExtras=[
  optionalChoice('bidMethod','Hình thức lựa chọn nhà thầu',bidMethods),
  optionalChoice('bidChannel','Hình thức đấu thầu',['Qua mạng','Trực tiếp']),
  optionalChoice('directMode','Quy trình chỉ định',['Thông thường','Rút gọn']),
  optionalChoice('bidScenario','Kịch bản số ngày',['Thông thường','Nhanh']),
  optionalChoice('bidStep','Tiến độ pháp lý đấu thầu hiện tại',bidSteps),
  day('bidDate','Ngày trên hồ sơ / ngày ghi nhận bước'),
  optionalChoice('bidDateBasis','Mốc ngày ghi nhận',['Đã hoàn thành bước','Bắt đầu bước']),
  day('approvalDate','Ngày phê duyệt kết quả thực tế'),
  areaNote('bidOverrides','Điều chỉnh số ngày lịch theo bước (mỗi dòng: số bước=số ngày)')
];
const docConfig=registers.docs;
docConfig.fields.find(x=>x.key==='kind').options.push('Hồ sơ thầu');
docConfig.fields.find(x=>x.key==='status').options.push('Chưa ký - dự kiến','Đã ký');
docConfig.fields.push(refField('ownerId','Người phụ trách','people'),f('partner','Đối tác'),f('unit','Đơn vị'),f('duty','Nhiệm vụ'),
  day('submitted','Ngày nộp'),day('effective','Ngày có hiệu lực'),day('expiry','Ngày hết hiệu lực'),...issueFields,...bidExtras);
docConfig.columns=['title','kind','owner','submitted','effective','expiry','due','status','link'];

const resourceStates=['Chưa đảm bảo','Đã đảm bảo một phần','Đã đảm bảo toàn bộ'];
const resourceConfig=registers.resources;
resourceConfig.fields.find(x=>x.key==='kind').options=resourceConfig.fields.find(x=>x.key==='kind').options
  .map(v=>v==='Vật tư'?'Vật tư ACT cấp':v).concat('Vật tư chính CĐT cấp','Bảo hộ lao động');
resourceConfig.fields.find(x=>x.key==='source').label='Nhà cung cấp';
resourceConfig.fields.find(x=>x.key==='needed').label='Số lượng cần dự kiến';
resourceConfig.fields.find(x=>x.key==='ready').label='Số lượng đã đảm bảo (dữ liệu cũ)';
resourceConfig.fields.push(refField('workId','Hạng mục công việc','workitems'),qty('design','Số lượng theo thiết kế'),refField('ownerId','Người phụ trách','people'),
  f('unitOrg','Đơn vị phụ trách'),...issueFields);
resourceConfig.columns=['title','work','kind','design','needed','ready','gap','status','owner','due'];

const taskConfig=registers.tasks;
taskConfig.label='Kế hoạch và tiến độ thi công';
taskConfig.help='Theo dõi kế hoạch theo đợt, khối lượng giao và lũy kế báo cáo ngày.';
taskConfig.fields.find(x=>x.key==='code').label='Mã công việc';
taskConfig.fields.find(x=>x.key==='title').label='Tên công việc';
taskConfig.fields.find(x=>x.key==='status').required=false;
taskConfig.fields.push(refField('workId','Mã và tên hạng mục','workitems'),f('unit','Đơn vị tính'),refField('teamId','Đội trưởng thi công','team'),
  refField('supervisorId','Giám sát thi công','supervisor'),qty('assigned','Tổng khối lượng giao'),...issueFields);
taskConfig.columns=['title','work','team','supervisor','assigned','weightShare','due','plan','actual','status'];

const coordConfig=registers.coord;
coordConfig.fields.find(x=>x.key==='kind').options.push('Pháp lý và Hồ sơ','Nguồn lực','Thi công');
coordConfig.fields.find(x=>x.key==='notes').label='Tiến độ giải quyết / Quyết định & Hành động tiếp theo';
coordConfig.fields.push(day('issueDate','Ngày phát sinh'));
coordConfig.columns.splice(2,0,'issueDate');
registers.close.fields.find(x=>x.key==='title').label='Tên hồ sơ';
registers.close.fields.find(x=>x.key==='ref').label='Số hồ sơ';
registers.close.fields.find(x=>x.key==='due').label='Hạn xác nhận / phê duyệt';

const partnerRoles=['Chủ đầu tư','Nhà thầu thi công hạ tầng viễn thông','Tư vấn thiết kế','Tư vấn giám sát','PMU / Nhà thầu chính','Cơ quan quản lý','Nhà cung cấp','Nhà thầu phụ','Khác'];
const departmentNames=['Ban Giám đốc','Ban Điều hành Dự án','Bộ phận Đảm bảo','Bộ phận Điều hành thi công','Bộ phận Giám sát thi công','Bộ phận ATLĐ–VSMT–PCCN','Bộ phận Hoàn công quyết toán'];
const personRoles=['Chỉ huy trưởng / QLDA','Phụ trách đảm bảo','Điều hành thi công','Đội trưởng thi công','Giám sát thi công','Phụ trách ATLĐ–VSMT–PCCN','Phụ trách hoàn công quyết toán','Vị trí khác'];
const phaseStates=['Chưa bắt đầu','Đang thi công','Tạm dừng','Hoàn thành'];
const countryNames=['Việt Nam','Trung Quốc','Nhật Bản','Hàn Quốc','Đài Loan','Hoa Kỳ','Đức','Pháp','Anh','Ý','Phần Lan','Thụy Điển','Singapore','Malaysia','Thái Lan','Indonesia','Ấn Độ','Mexico'];
const termMilestones=['Đảm bảo vật tư','Đảm bảo mặt bằng','Bắt đầu thi công','Hoàn thành','Nghiệm thu sơ bộ','Nghiệm thu chính thức','Bàn giao tài sản','Hoàn công quyết toán'];
const termKinds=['Tạm ứng và thanh quyết toán','Bảo lãnh và bảo hành','Thời gian thực hiện','Hiệu lực, chấm dứt và thanh lý trước hạn','KPI & SLA','Khác'];
const specification=[areaNote('criteria','Tiêu chuẩn kỹ thuật'),link('Liên kết tài liệu kỹ thuật'),f('brand','Hãng khuyến nghị hoặc tương đương'),{...f('origin','Xuất xứ','suggest'),options:countryNames}];
const define=(label,add,icon,columns,fields)=>({label,add,icon,columns,fields,help:''});
Object.assign(registers,{
  partners:define('Các bên tham gia','Thêm đơn vị tham gia','users',['title','kind','parentId','owner','duty'],fields('Tên pháp nhân',[choice('kind','Vai trò',partnerRoles),refField('parentId','Đơn vị phối hợp / cấp trên','partners'),person('Đầu mối'),f('taxId','Mã số ĐKKD / MST'),f('contact','Liên hệ'),areaNote('duty','Nhiệm vụ / Quan hệ phối hợp'),desc()])),
  departments:define('Bộ phận và tổ đội','Thêm bộ phận / tổ đội','users',['title','kind','parentId','duty'],[{...title('Tên bộ phận / tổ đội'),type:'suggest',options:departmentNames},choice('kind','Cấp tổ chức',['Ban Giám đốc','Ban Điều hành Dự án','Bộ phận','Tổ / Đội']),refField('parentId','Bộ phận cấp trên','departments'),areaNote('duty','Chức năng / Nhiệm vụ chính')]),
  people:define('Danh sách nhân sự dự án','Thêm vị trí / nhân sự','users',['title','kind','parentId','unit','status','contact','duty'],fields('Tên vị trí / Nhu cầu',[f('fullName','Họ tên nhân sự'),choice('kind','Vai trò',personRoles),refField('parentId','Bộ phận / Tổ đội','departments'),f('unit','Đơn vị'),f('contact','Thông tin liên hệ'),choice('status','Bố trí nhân sự',['Nhu cầu','Đã phân công']),areaNote('duty','Nhiệm vụ cụ thể')])),
  resourceLog:define('Lộ trình và lần đảm bảo','Thêm mốc đảm bảo','calendar',['parentId','kind','date','quantity','notes'],[refField('parentId','Nguồn lực','resources',true),choice('kind','Loại mốc',['Dự kiến','Đã đảm bảo']),day('date','Ngày đảm bảo',true),qty('quantity','Số lượng bổ sung',true),desc()]),
  norms:define('Định mức thi công bình quân ngày (08 tiếng)','Thêm định mức','calendar',['workId','kind','shift','unit','productivity'],[refField('workId','Mã và tên hạng mục','workitems',true),choice('kind','Điều kiện thi công',['Bình thường','Khó khăn','Đặc biệt']),choice('shift','Thời gian thi công',['Ban ngày','Ban đêm']),f('unit','Đơn vị tính'),qty('productivity','Năng suất bình quân / ngày / đội',true)]),
  conditions:define('Điều kiện thi công','Thêm điều kiện thi công','check',['title','workId','status','notes'],fields('Điều kiện cần đảm bảo',[refField('workId','Hạng mục áp dụng','workitems'),choice('status','Tình trạng',['Đảm bảo hoàn toàn','Đảm bảo một phần','Chưa đảm bảo']),desc('Mô tả')])),
  phases:define('Kế hoạch và tiến độ từng đợt','Thêm đợt thi công','calendar',['parentId','number','materialDate','start','due','quantity','status','latestReport','cumulative','actual','done'],[refField('parentId','Công việc','tasks',true),{...f('number','Đợt','suggest',null,true),options:Array.from({length:20},(_,i)=>String(i+1))},day('materialDate','Ngày đảm bảo vật tư',true),day('siteDate','Ngày đảm bảo mặt bằng'),qty('quantity','Khối lượng giao đợt',true),day('start','Ngày bắt đầu',true),day('due','Hạn hoàn thành',true),state(phaseStates),day('done','Ngày hoàn thành thực tế'),desc('Điều kiện đảm bảo / Ghi chú'),...issueFields]),
  reports:define('Báo cáo ngày','Thêm báo cáo ngày','file',['parentId','date','quantity','cumulative','actual','notes'],[refField('parentId','Đợt thi công','phases',true),day('date','Ngày báo cáo',true),qty('quantity','Kết quả ngày',true),desc()]),
  materials:define('Danh mục vật tư','Thêm vật tư','box',['code','title','unit','provider','kind','brand','origin','link'],[requiredText('code','Mã vật tư'),title('Tên vật tư'),requiredText('unit','Đơn vị tính'),choice('provider','Đơn vị đảm bảo',['CĐT','ACT']),choice('kind','Loại',['Vật tư chính','Vật tư phụ']),...specification,desc()]),
  equipment:define('Phương tiện và thiết bị thi công','Thêm phương tiện / thiết bị','box',['code','title','kind','unit','brand','origin','link'],[requiredText('code','Mã phương tiện / thiết bị'),title('Tên phương tiện / thiết bị'),choice('kind','Loại',['Phương tiện','Thiết bị thi công']),requiredText('unit','Đơn vị tính'),...specification,desc()]),
  protective:define('Danh mục bảo hộ lao động','Thêm bảo hộ','shield',['code','title','unit','brand','origin','link'],[requiredText('code','Mã bảo hộ'),title('Tên bảo hộ'),requiredText('unit','Đơn vị tính'),...specification,desc()]),
  vendors:define('Nhà thầu phụ và nhà cung cấp','Thêm nhà thầu / nhà cung cấp','users',['code','title','kind','taxId','contact','duty'],[requiredText('code','Mã đối tác'),title('Tên doanh nghiệp'),choice('kind','Nhóm',['Nhà thầu phụ','Nhà cung cấp','Cả hai']),f('taxId','Mã số ĐKKD / MST'),person('Đầu mối'),f('contact','Thông tin liên hệ'),areaNote('duty','Phạm vi cung cấp / Thi công'),desc()]),
  workitems:define('Hạng mục công việc','Thêm hạng mục','folder',['code','title','parentId','unit','quantity'],[requiredText('code','Mã hạng mục'),title('Tên hạng mục công việc'),refField('parentId','Hạng mục cha','workitems'),requiredText('unit','Đơn vị tính'),qty('quantity','Tổng khối lượng của hạng mục'),desc()]),
  terms:define('Điều khoản chính','Thêm điều khoản','file',['title','kind','milestone','ref','notes','link'],fields('Tên điều khoản',[choice('kind','Nhóm điều khoản',termKinds),optionalChoice('milestone','Mốc thời gian thực hiện',termMilestones),f('ref','Điều / Khoản'),desc('Tóm tắt điều khoản'),link('Liên kết hợp đồng / Phụ lục')]))
});
const catalogTypes=['materials','equipment','protective','vendors','workitems','terms'];
groups[1][1].splice(1,0,['organization','Sơ đồ tổ chức dự án','users']);
groups[1][1].splice(5,0,['catalogs','Danh mục & điều khoản','folder']);
groups[1][1].find(x=>x[0]==='tasks')[1]=taskConfig.label;
