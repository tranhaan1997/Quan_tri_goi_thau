/** Port `raciModule` (v8 raci.js): nguyên tắc, ma trận RACI, luồng hồ sơ, vai trò pháp lý, kiểm tra tỷ trọng, liên kết. */
import { raciAllocations, vnd, type Row } from '@goithau/shared';
import { Btn, Empty, PageHead, Panel, Pill, Table, TextBtn } from '../../ui';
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
        {view.scope ? loading ? <Empty message="Đang tải dữ liệu…" /> : <RaciBody p={ds.lookup(view.scope)!} /> : null}
      </>
    );
  }
  return loading ? <Empty message="Đang tải dữ liệu…" /> : <RaciBody p={p} />;
}

function RaciBody({ p }: { p: Row }) {
  const { ds } = usePageDataset(p.id, []);
  const rows = ds.projectRows(p.id, 'raci');
  const results = ds.projectRows(p.id, 'raciResult');
  const units = ds.projectRows(p.id, 'partners');
  const cell = (v: unknown) => (v ? String(v) : 'Chưa phân công');
  const allocations = raciAllocations(results);
  const canEdit = canNow(p.id, 'raci', 'edit');
  return (
    <div className="stack">
      <Panel
        title="Nguyên tắc phối hợp liên đơn vị"
        subtitle="R: thực hiện · A: chịu trách nhiệm cuối cùng · C: tham vấn · I: nhận thông tin"
        action={<ActionLink p={p} page="organization" label="Khai báo đơn vị & nhân sự" />}
      >
        <div className="panel-body">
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
            <div className="actions">
              <Btn icon="plus" onClick={() => run(() => post(`/projects/${p.id}/seed/raci`, {}))}>
                Bổ sung khung nghiệp vụ
              </Btn>
              <AddButton type="raci" p={p} kind="" />
            </div>
          ) : undefined
        }
      >
        <Table heads={['Nhóm nghiệp vụ / Nhiệm vụ', 'R · Thực hiện', 'A · Chịu trách nhiệm cuối cùng', 'C · Tham vấn', 'I · Nhận thông tin', 'Đầu ra / Phối hợp', 'Trạng thái']} count={rows.length}>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>
                <TextBtn onClick={() => openRecord(r)}>{r.title}</TextBtn>
                <small>{r.kind}</small>
              </td>
              <td>
                {cell(ds.lookup(r.rUnit)?.title)}
                {r.rOthers ? <small>{r.rOthers}</small> : null}
              </td>
              <td>{cell(ds.lookup(r.aUnit)?.title)}</td>
              <td>{cell(r.cUnits)}</td>
              <td>{cell(r.iUnits)}</td>
              <td>
                {cell(r.output)}
                <small>{r.handoff}</small>
              </td>
              <td>
                <Pill value={r.status} />
              </td>
            </tr>
          ))}
        </Table>
      </Panel>
      <SectionRegister type="raciFlow" p={p} ds={ds} />
      <SectionRegister type="raciResult" p={p} ds={ds} rows={results} />
      <Panel title="Kiểm tra phân bổ chỉ tiêu quản trị" subtitle="Tỷ trọng được kiểm tra theo cùng mã nhóm, kỳ và tên chỉ tiêu. Không tự cộng vào P&L hoặc doanh thu kế toán.">
        <Table heads={['Nhóm / Kỳ / Chỉ tiêu', 'Tổng tỷ trọng đã nhập', 'Kiểm tra']} count={allocations.length}>
          {allocations.map((a) => (
            <tr key={a.key}>
              <td>{a.key}</td>
              <td>{vnd(a.total)}%</td>
              <td>
                <Pill value={a.label} color={a.color} />
              </td>
            </tr>
          ))}
        </Table>
      </Panel>
      <Panel
        title="Liên kết hồ sơ và kết quả"
        action={
          <div className="actions">
            <ActionLink p={p} page="docs" label="Pháp lý & hồ sơ" />
            <ActionLink p={p} page="finance" label="P&L & công nợ" />
          </div>
        }
      >
        <div className="panel-body">
          <p>Đối chiếu hồ sơ thầu / hợp đồng → phân giao nội bộ → thực hiện và nghiệm thu → chứng từ doanh thu, chi phí → đối soát và đánh giá chỉ tiêu. Ghi rõ bên lập, kiểm tra, ký và nhận ở từng bước.</p>
          <p>Doanh thu kế toán, giao dịch nội bộ và doanh thu quy đổi để đánh giá đóng góp được theo dõi riêng. Tổng tỷ trọng 100% chỉ là kiểm tra số học, chưa xác nhận cơ sở pháp lý hoặc số liệu.</p>
        </div>
      </Panel>
    </div>
  );
}
