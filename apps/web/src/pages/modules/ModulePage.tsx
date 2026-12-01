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
import { Btn, DataTable, Empty, FilterSelect, Loading, PageHead, Panel, Pill, Stack, TextBtn, type Column } from '../../ui';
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
  if (loading) return <Loading message="Đang tải dữ liệu…" />;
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
  const columns: Column<Row>[] = [
    { key: 'project', title: 'Gói thầu', primary: true, render: (project) => <ProjectLink p={project} /> },
    {
      key: 'legal',
      title: 'Tình trạng pháp lý',
      render: (project) => {
        const [label, color] = legalStatus(ds, project);
        return <Pill value={label} color={color} />;
      },
    },
    { key: 'method', title: 'Hình thức lựa chọn', render: (project) => bidRecord(ds, project)?.bidMethod || '—' },
    {
      key: 'step',
      title: 'Bước hiện tại',
      className: () => 'ui-name',
      render: (project) => {
        const doc = bidRecord(ds, project);
        const step = doc ? bidTimeline.find((s) => String(s.n) === doc.bidStep) : null;
        return (
          <>
            {doc && step ? <TextBtn onClick={() => openRecord(doc)}>{step.n + '. ' + step.label}</TextBtn> : '—'}
            {doc ? <small className="ui-sub">{dateText(doc.bidDate) + (doc.bidDateBasis ? ' · ' + doc.bidDateBasis : '')}</small> : null}
          </>
        );
      },
    },
    {
      key: 'approval',
      title: 'Phê duyệt kết quả lựa chọn nhà thầu',
      className: () => 'ui-nowrap',
      render: (project) => {
        const doc = bidRecord(ds, project);
        let outcome = null;
        try {
          outcome = doc ? approval(doc, ds.today) : null;
        } catch {
          outcome = null;
        }
        return outcome ? (
          <>
            {dateText(outcome.date)} <Pill value={outcome.actual ? 'Thực tế' : 'Dự báo'} color={outcome.actual ? 'green' : 'amber'} />
          </>
        ) : (
          '—'
        );
      },
    },
  ];
  return (
    <Stack>
      <Panel title="Thông tin tiến độ pháp lý gói thầu" subtitle="Dự báo theo ngày lịch trong Timeline đấu thầu. Các mốc điều chỉnh được lưu trên từng hồ sơ thầu.">
        <DataTable columns={columns} rows={packages} rowKey={(x) => x.id} cards />
      </Panel>
      <RegisterPage type="docs" p={p} ds={ds} view={view} setView={setView} />
    </Stack>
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
    <Stack>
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
    </Stack>
  );
}

/** v8 `tasksModule` — bảng tình trạng lấy từ digest (cùng hàm shared, đã lọc quyền). */
function TasksModule({ p, ds, view, setView }: ModProps) {
  const digests = useStore((s) => s.digests);
  const packages = scopedProjects(ds, view, p);
  const progressOf = (project: Row) => digests[project.id]?.progress ?? { plan: null, actual: null };
  const columns: Column<Row>[] = [
    { key: 'project', title: 'Gói thầu', primary: true, render: (project) => <ProjectLink p={project} /> },
    {
      key: 'execution',
      title: 'Tình trạng thực hiện hợp đồng',
      render: (project) => {
        const st = digests[project.id]?.execution ?? ['—', 'gray'];
        return <Pill value={st[0]} color={st[1]} />;
      },
    },
    { key: 'plan', title: 'Kế hoạch đến hôm nay', render: (project) => (progressOf(project).plan === null ? '—' : progressOf(project).plan + '%') },
    { key: 'actual', title: 'Thực tế', render: (project) => (progressOf(project).actual === null ? '—' : progressOf(project).actual + '%') },
  ];
  return (
    <Stack>
      <Panel title="Thông tin tiến độ triển khai" subtitle="Kế hoạch phân bổ đều theo ngày của từng đợt. Đối chiếu với sản lượng lũy kế và hạn hoàn thành.">
        <DataTable columns={columns} rows={packages} rowKey={(x) => x.id} cards />
      </Panel>
      <RegisterPage type="tasks" p={p} ds={ds} view={view} setView={setView} />
      {['phases', 'reports', 'norms', 'conditions'].map((t) => (
        <SectionRegister key={t} type={t} p={p} ds={ds} view={view} />
      ))}
    </Stack>
  );
}

/** v8 `issuesModule` — Phối hợp & vướng mắc + vướng mắc đồng bộ từ các phân hệ. */
function IssuesModule({ p, ds, view, setView }: ModProps) {
  const keys = new Set(scopedProjects(ds, view, p).map((x) => x.id));
  const issues = syncedIssues(ds, keys, view.query, view.group);
  void normalized;
  const columns: Column<Row>[] = [
    { key: 'type', title: 'Phân loại', render: (r) => <Pill value={issueTypes[r.type]} /> },
    {
      key: 'source',
      title: 'Nguồn / Gói thầu',
      primary: true,
      className: () => 'ui-name',
      render: (r) => (
        <>
          <TextBtn onClick={() => openRecord(r)}>{shortRow(r)}</TextBtn>
          <small className="ui-sub">{shortRow(ds.lookup(r.project))}</small>
        </>
      ),
    },
    { key: 'issueDate', title: 'Ngày phát sinh', className: () => 'ui-nowrap', render: (r) => dateText(r.issueDate) },
    { key: 'issue', title: 'Vướng mắc', className: () => 'ui-log', render: (r) => r.issue },
    { key: 'solution', title: 'Phương án xử lý', className: () => 'ui-log', render: (r) => r.solution || '—' },
    { key: 'resolution', title: 'Tiến độ giải quyết', className: () => 'ui-log', render: (r) => r.resolution || '—' },
  ];
  return (
    <Stack>
      <RegisterPage type="coord" p={p} ds={ds} view={view} setView={setView} />
      <Panel title="Vướng mắc đồng bộ từ các phân hệ" subtitle="Cập nhật tại bản ghi nguồn để đồng bộ nội dung tại đây.">
        <DataTable columns={columns} rows={issues} rowKey={(r) => r.id} cards />
      </Panel>
    </Stack>
  );
}

export { PageHead, FilterSelect };
