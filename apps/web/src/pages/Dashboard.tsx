/** Port `dashboard()` và `catalog()` + `projectTable()` của v8 — số liệu tổng hợp lấy từ digest đã lọc quyền (PLAN §6.5). */
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { C, Dataset, catalogFilter, dateText, overdue, registers, tvnd, type DigestAlert, type Row } from '@goithau/shared';
import { Btn, FilterSelect, IconBtn, Icon, Kpi, PageHead, Panel, Pill, ScopeSelect, SearchBox, StagePill, Table, Track, Empty } from '../ui';
import { canNow, useStore } from '../store';
import { openProjectEditor, openRecord } from '../components/RecordDialog';
import { useView } from '../components/RegisterPage';
import { ExportButton } from '../components/ExportButton';

const money = (v: number | null | undefined) => (v === null || v === undefined ? '—' : tvnd(v));

export function ProjectTable({ ps }: { ps: Row[] }) {
  const digests = useStore((s) => s.digests);
  const today = useStore((s) => s.boot?.serverToday ?? '');
  const ds = useMemo(() => new Dataset(ps, today), [ps, today]);
  return (
    <>
      {ps.length ? (
        <div className="ui-table-tools">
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
          />
        </div>
      ) : null}
      <Table heads={['Gói thầu / Chủ đầu tư', 'Giai đoạn', 'Phụ trách', 'Tiến độ', 'Hạn bàn giao', 'HĐ điều chỉnh', '']} count={ps.length} className="ui-cards">
        {ps.map((p) => {
          const pct = digests[p.id]?.progress?.actual ?? null;
          return (
            <tr key={p.id}>
              <td className="name-cell" data-label="Gói thầu">
                <Link className="text-btn" to={`/projects/${p.id}`}>
                  {p.title}
                </Link>
                <small>{[p.code, p.client].filter(Boolean).join(' · ')}</small>
              </td>
              <td data-label="Giai đoạn">
                <StagePill stage={p.stage} />
              </td>
              <td data-label="Phụ trách">{p.owner || '—'}</td>
              <td className="progress-cell" data-label="Tiến độ">
                {pct === null ? (
                  '—'
                ) : (
                  <>
                    {pct}%<Track percent={pct} label={'Tiến độ ' + (p.code ?? '')} />
                  </>
                )}
              </td>
              <td className={'nowrap ' + (overdue(ds, p) ? 'late' : '')} data-label="Hạn bàn giao">
                {dateText(p.due)}
              </td>
              <td className="num" data-label="HĐ điều chỉnh">
                {money(digests[p.id]?.financial?.revised)}
              </td>
              <td>{canNow(p.id, 'project', 'edit') ? <IconBtn icon="edit" label="Sửa gói thầu" onClick={() => openProjectEditor(p)} /> : null}</td>
            </tr>
          );
        })}
      </Table>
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
      <section className="hero">
        <div>
          <small>ĐIỀU HÀNH DỰ ÁN XÂY LẮP</small>
          <h1>Tổng quan gói thầu</h1>
          <p>Theo dõi từ pháp lý, nguồn lực và thi công đến hoàn công, quyết toán và thu tiền.</p>
        </div>
        {boot?.user.canCreateProject ? (
          <Btn icon="plus" onClick={() => openProjectEditor()}>
            Thêm gói thầu
          </Btn>
        ) : null}
      </section>
      {!projects.length ? (
        <div className="storage-banner storage-empty">
          <Icon name="info" />
          <p>
            <strong>Chưa có gói thầu nào bạn được phân quyền xem.</strong>
            <br />
            Liên hệ quản trị hoặc người quản lý gói để được gán vai trò{boot?.user.canCreateProject ? ', hoặc thêm gói thầu mới' : ''}.
          </p>
        </div>
      ) : null}
      <div className="kpis">
        <Kpi title="Gói thầu đang mở" value={ps.filter((p) => p.stage < 6).length} foot={ps.length + ' gói trong danh mục'} icon="folder" />
        <Kpi title="Giá trị hợp đồng" value={money(sumOf('revised'))} foot="Trước VAT, gồm phát sinh đã duyệt" icon="wallet" color="purple" />
        <Kpi title="Vấn đề cần xử lý" value={alerts.length} foot={alerts.filter((a) => a.overdue).length + ' mục quá hạn'} icon="alert" color="amber" />
        <Kpi title="Công nợ phải thu" value={money(sumOf('receivable'))} foot={money(sumOf('late')) + ' quá hạn ngoài giữ lại'} icon="trend" color="green" />
      </div>
      <div className="grid2">
        <Panel title="Phân bổ theo giai đoạn" subtitle="Số gói thầu tại từng giai đoạn">
          <div className="panel-body">
            {counts.map((n, i) => (
              <div className="chart-row" key={i}>
                <span>{C.stages[i]}</span>
                <Track percent={Math.round((n / max) * 100)} label={C.stages[i]!} />
                <strong>{n}</strong>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="Cảnh báo điều hành" subtitle="Hồ sơ, tiến độ, nguồn lực, chất lượng và công nợ">
          <div className="panel-body alerts">
            {top.length ? (
              top.map((a) => (
                <button type="button" className="alert" key={a.id} onClick={() => open(a)}>
                  <span className={'tile ' + (a.overdue ? 'red' : 'amber')}>
                    <Icon name={registers[a.type]?.icon ?? 'file'} />
                  </span>
                  <span>
                    <b>{a.title}</b>
                    <small>{a.caption}</small>
                  </span>
                </button>
              ))
            ) : (
              <Empty message="Chưa có cảnh báo đang mở." />
            )}
          </div>
        </Panel>
      </div>
      <Panel title="Danh mục gói thầu" subtitle="Mở từng gói để xem checklist và các mảng nghiệp vụ." action={<ScopeSelect value={view.scope} onChange={(scope) => setView({ scope })} />}>
        <ProjectTable ps={ps} />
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
      <div className="filters filterbar">
        <SearchBox placeholder="Tìm gói thầu, CĐT, người phụ trách" value={view.query} onChange={(query) => setView({ query })} />
        <FilterSelect label="Giai đoạn" entries={[['', 'Tất cả giai đoạn'], ...C.stages.map((l, i) => [String(i), l] as const)]} value={view.status} onChange={(status) => setView({ status })} />
      </div>
      <Panel title="Gói thầu">
        <ProjectTable ps={ps} />
      </Panel>
    </>
  );
}

export { Pill };
