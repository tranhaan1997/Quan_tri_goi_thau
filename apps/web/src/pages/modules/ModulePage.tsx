/**
 * Trang phân hệ (v8 `workflowPages` + `registerPage`): dùng cho tab của Trang gói (có `project`) và trang toàn danh mục
 * `/m/:module` (không có gói — lọc "Tất cả gói thầu"). Port `docsModule`, `resourceModule`, `tasksModule`, `issuesModule`.
 */
import { useNavigate, useParams } from 'react-router-dom';
import {
  approval,
  bidRecord,
  bidTimeline,
  dateText,
  issueTypes,
  legalStatus,
  normalized,
  registers,
  shortRow,
  syncedIssues,
  type Dataset,
  type Row,
} from '@goithau/shared';
import { Btn, Empty, FilterSelect, PageHead, Panel, Pill, Table, TextBtn } from '../../ui';
import { canNow, useStore } from '../../store';
import { RegisterTable } from '../../components/RegisterTable';
import { RegisterPage, SectionRegister, usePageDataset, useView, type View } from '../../components/RegisterPage';
import { openRecord } from '../../components/RecordDialog';
import { RaciModule } from './Raci';
import { OrganizationModule } from './Organization';
import { CatalogModule } from './Catalogs';
import { FinancePage } from './Finance';

/** Loại cần nạp cho trang toàn danh mục của mỗi phân hệ. */
const MODULE_TYPES: Record<string, string[]> = {
  docs: ['docs'],
  resources: ['resources', 'resourceLog', 'people'],
  tasks: ['tasks', 'phases', 'reports', 'norms', 'conditions'],
  coord: ['coord', 'docs', 'resources', 'tasks', 'phases'],
  quality: ['quality'],
  close: ['close'],
};

export function ProjectLink({ p, label }: { p: Row; label?: string }) {
  const navigate = useNavigate();
  return <TextBtn onClick={() => navigate(`/projects/${p.id}`)}>{label ?? p.title}</TextBtn>;
}

/** /m/:module — trang phân hệ toàn danh mục. */
export function ModuleRoute() {
  const { module = '' } = useParams();
  return <ModulePage module={module} project={null} />;
}

export function ModulePage({ module, project }: { module: string; project: Row | null }) {
  if (module === 'finance') return <FinancePage p={project} />;
  if (module === 'raci') return <RaciModule p={project} />;
  if (module === 'organization') return <OrganizationModule p={project} />;
  if (module === 'catalogs') return <CatalogModule p={project} />;
  if (!registers[module] && !MODULE_TYPES[module]) return <Empty message="Không tìm thấy trang." />;
  return <StandardModule module={module} p={project} />;
}

function StandardModule({ module, p }: { module: string; p: Row | null }) {
  const { ds, loading } = usePageDataset(p?.id, MODULE_TYPES[module] ?? [module]);
  const [view, setView] = useView(p?.id ?? '');
  if (loading) return <Empty message="Đang tải dữ liệu…" />;
  if (module === 'docs') return <DocsModule p={p} ds={ds} view={view} setView={setView} />;
  if (module === 'resources') return <ResourceModule p={p} ds={ds} view={view} setView={setView} />;
  if (module === 'tasks') return <TasksModule p={p} ds={ds} view={view} setView={setView} />;
  if (module === 'coord') return <IssuesModule p={p} ds={ds} view={view} setView={setView} />;
  return <RegisterPage type={module} p={p} ds={ds} view={view} setView={setView} />;
}

interface ModProps {
  p: Row | null;
  ds: Dataset;
  view: View;
  setView: (v: Partial<View>) => void;
}

const scopedProjects = (ds: Dataset, view: View, p: Row | null) => (p ? [p] : ds.projects().filter((x) => !view.scope || x.id === view.scope));

/** v8 `docsModule`. */
function DocsModule({ p, ds, view, setView }: ModProps) {
  const packages = scopedProjects(ds, view, p);
  return (
    <div className="stack">
      <Panel title="Thông tin tiến độ pháp lý gói thầu" subtitle="Dự báo theo ngày lịch trong Timeline đấu thầu. Các mốc điều chỉnh được lưu trên từng hồ sơ thầu.">
        <Table heads={['Gói thầu', 'Tình trạng pháp lý', 'Hình thức lựa chọn', 'Bước hiện tại', 'Phê duyệt kết quả lựa chọn nhà thầu']} count={packages.length}>
          {packages.map((project) => {
            const doc = bidRecord(ds, project);
            let outcome = null;
            try {
              outcome = doc ? approval(doc, ds.today) : null;
            } catch {
              outcome = null;
            }
            const step = doc ? bidTimeline.find((s) => String(s.n) === doc.bidStep) : null;
            const [label, color] = legalStatus(ds, project);
            return (
              <tr key={project.id}>
                <td>
                  <ProjectLink p={project} />
                </td>
                <td>
                  <Pill value={label} color={color} />
                </td>
                <td>{doc?.bidMethod || '—'}</td>
                <td className="name-cell">
                  {doc && step ? <TextBtn onClick={() => openRecord(doc)}>{step.n + '. ' + step.label}</TextBtn> : '—'}
                  {doc ? <small>{dateText(doc.bidDate) + (doc.bidDateBasis ? ' · ' + doc.bidDateBasis : '')}</small> : null}
                </td>
                <td className="nowrap">
                  {outcome ? (
                    <>
                      {dateText(outcome.date)} <Pill value={outcome.actual ? 'Thực tế' : 'Dự báo'} color={outcome.actual ? 'green' : 'amber'} />
                    </>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            );
          })}
        </Table>
      </Panel>
      <RegisterPage type="docs" p={p} ds={ds} view={view} setView={setView} />
    </div>
  );
}

/** v8 `resourceModule`. */
function ResourceModule({ p, ds, view, setView }: ModProps) {
  const navigate = useNavigate();
  const assigned = (p ? ds.projectRows(p.id, 'people') : ds.items.filter((r) => r.type === 'people' && (!view.scope || r.project === view.scope))).filter((r) =>
    ['Đội trưởng thi công', 'Giám sát thi công'].includes(r.kind),
  );
  const canSeeOrg = p ? canNow(p.id, 'organization', 'view') : true;
  return (
    <div className="stack">
      <RegisterPage type="resources" p={p} ds={ds} view={view} setView={setView} />
      <SectionRegister type="resourceLog" p={p} ds={ds} view={view} />
      {canSeeOrg ? (
        <Panel
          title="Nhân lực thi công"
          subtitle="Chọn Đội trưởng và Giám sát đã được phân công từ danh sách nhân sự của gói thầu."
          action={<Btn onClick={() => navigate(p ? `/projects/${p.id}/organization` : '/m/organization')}>Quản lý nhân sự</Btn>}
        >
          <RegisterTable ds={ds} type="people" rows={assigned} crossProject={!p} />
        </Panel>
      ) : null}
    </div>
  );
}

/** v8 `tasksModule` — bảng tình trạng lấy từ digest (cùng hàm shared, đã lọc quyền). */
function TasksModule({ p, ds, view, setView }: ModProps) {
  const digests = useStore((s) => s.digests);
  const packages = scopedProjects(ds, view, p);
  return (
    <div className="stack">
      <Panel title="Thông tin tiến độ triển khai" subtitle="Kế hoạch phân bổ đều theo ngày của từng đợt. Đối chiếu với sản lượng lũy kế và hạn hoàn thành.">
        <Table heads={['Gói thầu', 'Tình trạng thực hiện hợp đồng', 'Kế hoạch đến hôm nay', 'Thực tế']} count={packages.length}>
          {packages.map((project) => {
            const d = digests[project.id];
            const x = d?.progress ?? { plan: null, actual: null };
            const st = d?.execution ?? ['—', 'gray'];
            return (
              <tr key={project.id}>
                <td>
                  <ProjectLink p={project} />
                </td>
                <td>
                  <Pill value={st[0]} color={st[1]} />
                </td>
                <td>{x.plan === null ? '—' : x.plan + '%'}</td>
                <td>{x.actual === null ? '—' : x.actual + '%'}</td>
              </tr>
            );
          })}
        </Table>
      </Panel>
      <RegisterPage type="tasks" p={p} ds={ds} view={view} setView={setView} />
      {['phases', 'reports', 'norms', 'conditions'].map((t) => (
        <SectionRegister key={t} type={t} p={p} ds={ds} view={view} />
      ))}
    </div>
  );
}

/** v8 `issuesModule` — Phối hợp & vướng mắc + vướng mắc đồng bộ từ các phân hệ. */
function IssuesModule({ p, ds, view, setView }: ModProps) {
  const keys = new Set(scopedProjects(ds, view, p).map((x) => x.id));
  const issues = syncedIssues(ds, keys, view.query, view.group);
  void normalized;
  return (
    <div className="stack">
      <RegisterPage type="coord" p={p} ds={ds} view={view} setView={setView} />
      <Panel title="Vướng mắc đồng bộ từ các phân hệ" subtitle="Cập nhật tại bản ghi nguồn để đồng bộ nội dung tại đây.">
        <Table heads={['Phân loại', 'Nguồn / Gói thầu', 'Ngày phát sinh', 'Vướng mắc', 'Phương án xử lý', 'Tiến độ giải quyết']} count={issues.length}>
          {issues.map((r) => (
            <tr key={r.id}>
              <td>
                <Pill value={issueTypes[r.type]} />
              </td>
              <td className="name-cell">
                <TextBtn onClick={() => openRecord(r)}>{shortRow(r)}</TextBtn>
                <small>{shortRow(ds.lookup(r.project))}</small>
              </td>
              <td>{dateText(r.issueDate)}</td>
              <td className="log">{r.issue}</td>
              <td className="log">{r.solution || '—'}</td>
              <td className="log">{r.resolution || '—'}</td>
            </tr>
          ))}
        </Table>
      </Panel>
    </div>
  );
}

export { PageHead, FilterSelect };
