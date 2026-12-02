/** Port `dashboard()` và `catalog()` + `projectTable()` của v8 — số liệu tổng hợp lấy từ digest đã lọc quyền (PLAN §6.5). */
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from 'antd';
import { C, Dataset, STAGE_TONES, catalogFilter, dateText, overdue, registers, tvnd, type DigestAlert, type Row } from '@goithau/shared';
import { Btn, DataTable, Empty, FilterSelect, Icon, IconBtn, Kpi, KpiRow, PageHead, Panel, Pill, ScopeSelect, SearchBox, StagePill, TableTools, Toolbar, Track, type Column } from '../ui';
import { canNow, useStore } from '../store';
import { openProjectEditor, openRecord } from '../components/RecordDialog';
import { useView } from '../components/RegisterPage';
import { ExportButton, exportInfo, exportScope } from '../components/ExportButton';

const money = (v: number | null | undefined) => (v === null || v === undefined ? '—' : tvnd(v));

export function ProjectTable({ ps, info }: { ps: Row[]; info?: string }) {
  const digests = useStore((s) => s.digests);
  const today = useStore((s) => s.boot?.serverToday ?? '');
  const ds = useMemo(() => new Dataset(ps, today), [ps, today]);
  const columns: Column<Row>[] = [
    {
      key: 'title',
      title: 'Gói thầu / Chủ đầu tư',
      primary: true,
      className: () => 'ui-name',
      render: (p) => (
        <>
          <Link className="ui-link" to={`/projects/${p.id}`}>
            {p.title}
          </Link>
          <small className="ui-sub">{[p.code, p.client].filter(Boolean).join(' · ')}</small>
        </>
      ),
    },
    { key: 'stage', title: 'Giai đoạn', render: (p) => <StagePill stage={p.stage} /> },
    { key: 'owner', title: 'Phụ trách', render: (p) => p.owner || '—' },
    {
      key: 'progress',
      title: 'Tiến độ',
      className: () => 'ui-progress',
      render: (p) => {
        const pct = digests[p.id]?.progress?.actual ?? null;
        return pct === null ? (
          '—'
        ) : (
          <>
            {pct}%<Track percent={pct} label={'Tiến độ ' + (p.code ?? '')} />
          </>
        );
      },
    },
    { key: 'due', title: 'Hạn bàn giao', className: (p) => 'ui-nowrap' + (overdue(ds, p) ? ' ui-late' : ''), render: (p) => dateText(p.due) },
    { key: 'revised', title: 'HĐ điều chỉnh', className: () => 'ui-num', render: (p) => money(digests[p.id]?.financial?.revised) },
    { key: 'actions', title: '', actions: true, className: () => 'ui-row-actions', render: (p) => (canNow(p.id, 'project', 'edit') ? <IconBtn icon="edit" label="Sửa gói thầu" onClick={() => openProjectEditor(p)} /> : null) },
  ];
  return (
    <>
      {ps.length ? (
        <TableTools>
          <ExportButton
            name="Danh mục gói thầu"
            columns={[
              { header: 'Mã gói thầu', key: 'code' },
              { header: 'Gói thầu', key: 'title' },
              { header: 'Chủ đầu tư', key: 'client' },
              { header: 'Giai đoạn', key: 'stage' },
              { header: 'Phụ trách', key: 'owner' },
              { header: 'Tiến độ (%)', key: 'progress', type: 'quantity' },
              { header: 'Hạn bàn giao', key: 'due', type: 'date' },
              { header: 'HĐ điều chỉnh (đồng)', key: 'revised', type: 'money' },
            ]}
            rows={ps.map((p) => ({ ...p, stage: C.stages[p.stage], progress: digests[p.id]?.progress?.actual ?? '', revised: digests[p.id]?.financial?.revised ?? '' }))}
            info={info}
            tones={ps.map((p) => ({ stage: STAGE_TONES[p.stage], due: overdue(ds, p) ? 'late' : undefined }))}
          />
        </TableTools>
      ) : null}
      <DataTable columns={columns} rows={ps} rowKey={(p) => p.id} cards />
    </>
  );
}

/** Cảnh báo điều hành: quá hạn trước, rồi theo hạn; lấy 5 (v8 `dashboard`). */
export function topDigestAlerts<T extends DigestAlert>(alerts: T[], n = 5): T[] {
  return [...alerts].sort((a, b) => Number(b.overdue) - Number(a.overdue) || String(a.due || '9999').localeCompare(b.due || '9999')).slice(0, n);
}

export function Dashboard() {
  const projects = useStore((s) => s.projects);
  const digests = useStore((s) => s.digests);
  const boot = useStore((s) => s.boot);
  const [view, setView] = useView();
  const ps = projects.filter((p) => !view.scope || p.id === view.scope);
  const alerts = ps.flatMap((p) => (digests[p.id]?.alerts ?? []).map((a) => ({ ...a, projectId: p.id })));
  const fin = ps.map((p) => digests[p.id]?.financial).filter(Boolean) as NonNullable<(typeof digests)[string]['financial']>[];
  const sumOf = (k: 'revised' | 'receivable' | 'late') => (fin.length ? fin.reduce((a, f) => a + f[k], 0) : null);
  const counts = C.stages.map((_, i) => ps.filter((p) => p.stage === i).length);
  const max = Math.max(...counts, 1);
  const top = topDigestAlerts(alerts);
  const open = (a: DigestAlert & { projectId: string }) => void openRecord({ id: a.id, type: a.type, project: a.projectId } as Row);
  return (
    <>
      <PageHead
        eyebrow="ĐIỀU HÀNH DỰ ÁN XÂY LẮP"
        title="Tổng quan gói thầu"
        subtitle="Theo dõi từ pháp lý, nguồn lực và thi công đến hoàn công, quyết toán và thu tiền."
        action={
          boot?.user.canCreateProject ? (
            <Btn icon="plus" kind="primary" onClick={() => openProjectEditor()}>
              Thêm gói thầu
            </Btn>
          ) : undefined
        }
      />
      {!projects.length ? (
        <Alert
          className="ui-banner"
          type="info"
          showIcon
          title={<strong>Chưa có gói thầu nào bạn được phân quyền xem.</strong>}
          description={'Liên hệ quản trị hoặc người quản lý gói để được gán vai trò' + (boot?.user.canCreateProject ? ', hoặc thêm gói thầu mới' : '') + '.'}
        />
      ) : null}
      <KpiRow>
        <Kpi title="Gói thầu đang mở" value={ps.filter((p) => p.stage < 6).length} foot={ps.length + ' gói trong danh mục'} icon="folder" />
        <Kpi title="Giá trị hợp đồng" value={money(sumOf('revised'))} foot="Trước VAT, gồm phát sinh đã duyệt" icon="wallet" color="purple" />
        <Kpi title="Vấn đề cần xử lý" value={alerts.length} foot={alerts.filter((a) => a.overdue).length + ' mục quá hạn'} icon="alert" color="amber" />
        <Kpi title="Công nợ phải thu" value={money(sumOf('receivable'))} foot={money(sumOf('late')) + ' quá hạn ngoài giữ lại'} icon="trend" color="green" />
      </KpiRow>
      <div className="ui-grid2">
        <Panel title="Phân bổ theo giai đoạn" subtitle="Số gói thầu tại từng giai đoạn">
          {counts.map((n, i) => (
            <div className="ui-chart-row" key={i}>
              <span>{C.stages[i]}</span>
              <Track percent={Math.round((n / max) * 100)} label={C.stages[i]!} />
              <strong>{n}</strong>
            </div>
          ))}
        </Panel>
        <Panel title="Cảnh báo điều hành" subtitle="Hồ sơ, tiến độ, nguồn lực, chất lượng và công nợ">
          {top.length ? (
            <div className="ui-alerts">
              {top.map((a) => (
                <button type="button" className="ui-alert-item" key={a.id} onClick={() => open(a)}>
                  <span className={'ui-kpi-icon ui-tone-' + (a.overdue ? 'red' : 'amber')}>
                    <Icon name={registers[a.type]?.icon ?? 'file'} />
                  </span>
                  <span>
                    <b>{a.title}</b>
                    <small>{a.caption}</small>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <Empty message="Chưa có cảnh báo đang mở." />
          )}
        </Panel>
      </div>
      <Panel title="Danh mục gói thầu" subtitle="Mở từng gói để xem checklist và các mảng nghiệp vụ." action={<ScopeSelect value={view.scope} onChange={(scope) => setView({ scope })} />}>
        <ProjectTable ps={ps} info={exportScope(view.scope ? projects.find((p) => p.id === view.scope) : null)} />
      </Panel>
    </>
  );
}

export function Catalog() {
  const projects = useStore((s) => s.projects);
  const boot = useStore((s) => s.boot);
  const [view, setView] = useView();
  const ps = catalogFilter(projects, view.query, view.status);
  return (
    <>
      <PageHead
        title="Danh mục gói thầu"
        subtitle="Quản lý hợp đồng, giai đoạn và người chịu trách nhiệm."
        action={
          boot?.user.canCreateProject ? (
            <Btn icon="plus" kind="primary" onClick={() => openProjectEditor()}>
              Thêm gói thầu
            </Btn>
          ) : undefined
        }
      />
      <Toolbar>
        <SearchBox placeholder="Tìm gói thầu, CĐT, người phụ trách" value={view.query} onChange={(query) => setView({ query })} />
        <FilterSelect label="Giai đoạn" entries={[['', 'Tất cả giai đoạn'], ...C.stages.map((l, i) => [String(i), l] as const)]} value={view.status} onChange={(status) => setView({ status })} />
      </Toolbar>
      <Panel title="Gói thầu">
        <ProjectTable ps={ps} info={exportInfo(exportScope(null), view.query, [['Giai đoạn', view.status ? C.stages[Number(view.status)] : undefined]])} />
      </Panel>
    </>
  );
}

export { Pill };
