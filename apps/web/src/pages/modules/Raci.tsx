/** Port `raciModule` (v8 raci.js): nguyên tắc, ma trận RACI, luồng hồ sơ, vai trò pháp lý, kiểm tra tỷ trọng, liên kết. */
import { raciAllocations, vnd, type Row } from '@goithau/shared';
import { Btn, DataTable, Loading, PageHead, Panel, Pill, Stack, TextBtn, type Column } from '../../ui';
import { canNow, run } from '../../store';
import { post } from '../../lib/api';
import { AddButton, ModuleScope, SectionRegister, usePageDataset, useView } from '../../components/RegisterPage';
import { openRecord } from '../../components/RecordDialog';
import { ActionLink } from '../ProjectPage';

export function RaciModule({ p }: { p: Row | null }) {
  const [view, setView] = useView(p?.id ?? '');
  const projectId = p?.id ?? (view.scope || undefined);
  const { ds, loading } = usePageDataset(projectId, []);
  if (!p) {
    return (
      <>
        <PageHead title="Phân công nhiệm vụ RACI" subtitle="Vai trò liên đơn vị, luồng chứng từ và kết quả theo từng gói thầu." />
        <ModuleScope view={view} setView={setView} />
        {view.scope ? loading ? <Loading message="Đang tải dữ liệu…" /> : <RaciBody p={ds.lookup(view.scope)!} /> : null}
      </>
    );
  }
  return loading ? <Loading message="Đang tải dữ liệu…" /> : <RaciBody p={p} />;
}

function RaciBody({ p }: { p: Row }) {
  const { ds } = usePageDataset(p.id, []);
  const rows = ds.projectRows(p.id, 'raci');
  const results = ds.projectRows(p.id, 'raciResult');
  const units = ds.projectRows(p.id, 'partners');
  const cell = (v: unknown) => (v ? String(v) : 'Chưa phân công');
  const allocations = raciAllocations(results);
  const canEdit = canNow(p.id, 'raci', 'edit');
  const raciColumns: Column<Row>[] = [
    {
      key: 'title',
      title: 'Nhóm nghiệp vụ / Nhiệm vụ',
      primary: true,
      render: (r) => (
        <>
          <TextBtn onClick={() => openRecord(r)}>{r.title}</TextBtn>
          <small className="ui-sub">{r.kind}</small>
        </>
      ),
    },
    {
      key: 'r',
      title: 'R · Thực hiện',
      render: (r) => (
        <>
          {cell(ds.lookup(r.rUnit)?.title)}
          {r.rOthers ? <small className="ui-sub">{r.rOthers}</small> : null}
        </>
      ),
    },
    { key: 'a', title: 'A · Chịu trách nhiệm cuối cùng', render: (r) => cell(ds.lookup(r.aUnit)?.title) },
    { key: 'c', title: 'C · Tham vấn', render: (r) => cell(r.cUnits) },
    { key: 'i', title: 'I · Nhận thông tin', render: (r) => cell(r.iUnits) },
    {
      key: 'output',
      title: 'Đầu ra / Phối hợp',
      render: (r) => (
        <>
          {cell(r.output)}
          <small className="ui-sub">{r.handoff}</small>
        </>
      ),
    },
    { key: 'status', title: 'Trạng thái', render: (r) => <Pill value={r.status} /> },
  ];
  type Allocation = (typeof allocations)[number];
  const allocationColumns: Column<Allocation>[] = [
    { key: 'key', title: 'Nhóm / Kỳ / Chỉ tiêu', primary: true, render: (a) => a.key },
    { key: 'total', title: 'Tổng tỷ trọng đã nhập', render: (a) => vnd(a.total) + '%' },
    { key: 'check', title: 'Kiểm tra', render: (a) => <Pill value={a.label} color={a.color} /> },
  ];
  return (
    <Stack>
      <Panel
        title="Nguyên tắc phối hợp liên đơn vị"
        subtitle="R: thực hiện · A: chịu trách nhiệm cuối cùng · C: tham vấn · I: nhận thông tin"
        action={<ActionLink p={p} page="organization" label="Khai báo đơn vị & nhân sự" />}
      >
        <div className="ui-prose">
          <p>Mỗi nhiệm vụ đã xác nhận có một A và ít nhất một R; A có thể đồng thời là R. Vai trò được xác định theo từng gói thầu, không mặc định cho Holding, Telecom hay IDS.</p>
          <p>Đơn vị và đầu mối dùng chung với Sơ đồ tổ chức dự án. {units.length ? 'Đã khai báo ' + units.length + ' bên tham gia.' : 'Hãy khai báo các pháp nhân tham gia trước khi phân công.'}</p>
          <p>
            RACI là phân công nghiệp vụ, không phải quyền truy cập phần mềm. Phân công không tự xác lập tư cách nhà thầu, quyền xuất hóa đơn hoặc doanh thu kế toán. Nội dung chưa có căn cứ giữ ở trạng thái Dự thảo.
          </p>
        </div>
      </Panel>
      <Panel
        title="Ma trận RACI theo nhóm nghiệp vụ"
        subtitle="Nhấn nhiệm vụ để cập nhật. Khung mẫu chỉ bổ sung tên nhóm; chưa gán trách nhiệm."
        action={
          canEdit ? (
            <>
              <Btn icon="plus" onClick={() => run(() => post(`/projects/${p.id}/seed/raci`, {}))}>
                Bổ sung khung nghiệp vụ
              </Btn>
              <AddButton type="raci" p={p} kind="" />
            </>
          ) : undefined
        }
      >
        <DataTable columns={raciColumns} rows={rows} rowKey={(r) => r.id} cards />
      </Panel>
      <SectionRegister type="raciFlow" p={p} ds={ds} />
      <SectionRegister type="raciResult" p={p} ds={ds} rows={results} />
      <Panel title="Kiểm tra phân bổ chỉ tiêu quản trị" subtitle="Tỷ trọng được kiểm tra theo cùng mã nhóm, kỳ và tên chỉ tiêu. Không tự cộng vào P&L hoặc doanh thu kế toán.">
        <DataTable columns={allocationColumns} rows={allocations} rowKey={(a) => a.key} cards />
      </Panel>
      <Panel
        title="Liên kết hồ sơ và kết quả"
        action={
          <>
            <ActionLink p={p} page="docs" label="Pháp lý & hồ sơ" />
            <ActionLink p={p} page="finance" label="P&L & công nợ" />
          </>
        }
      >
        <div className="ui-prose">
          <p>Đối chiếu hồ sơ thầu / hợp đồng → phân giao nội bộ → thực hiện và nghiệm thu → chứng từ doanh thu, chi phí → đối soát và đánh giá chỉ tiêu. Ghi rõ bên lập, kiểm tra, ký và nhận ở từng bước.</p>
          <p>Doanh thu kế toán, giao dịch nội bộ và doanh thu quy đổi để đánh giá đóng góp được theo dõi riêng. Tổng tỷ trọng 100% chỉ là kiểm tra số học, chưa xác nhận cơ sở pháp lý hoặc số liệu.</p>
        </div>
      </Panel>
    </Stack>
  );
}
