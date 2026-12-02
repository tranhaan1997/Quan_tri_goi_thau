/** Port `registerPage`, `sectionRegister`, `timeline`, `moduleScope` (v8) + hook dữ liệu theo phạm vi. */
import { useEffect, useMemo, useState } from 'react';
import {
  Dataset,
  REGISTER_MODULE,
  dateText,
  matches,
  num,
  registerFilterOptions,
  registers,
  sortRegister,
  taskTimelineRows,
  timelineData,
  type ModuleKey,
  type Row,
} from '@goithau/shared';
import { Btn, FilterSelect, Note, Panel, PageHead, ScopeSelect, SearchBox, Stack, TextBtn, Toolbar } from '../ui';
import { canNow, itemsOf, useStore } from '../store';
import { get } from '../lib/api';
import { RegisterTable } from './RegisterTable';
import { exportInfo, exportScope } from './ExportButton';
import { newRecord, openRecord } from './RecordDialog';

/** Bộ lọc trang (v8 `view`): reset khi chuyển trang (component dựng lại). */
export interface View {
  scope: string;
  query: string;
  status: string;
  type: string;
  group: string;
}
export function useView(scope = '') {
  const [view, setView] = useState<View>({ scope, query: '', status: '', type: '', group: '' });
  useEffect(() => setView((v) => ({ ...v, scope })), [scope]);
  return [view, (patch: Partial<View>) => setView((v) => ({ ...v, ...patch }))] as const;
}

/** Tải bundle của gói (trang gói). */
export function useBundle(projectId: string | undefined) {
  const loadBundle = useStore((s) => s.loadBundle);
  const loadFileCounts = useStore((s) => s.loadFileCounts);
  const bundle = useStore((s) => (projectId ? s.bundles[projectId] : undefined));
  const [error, setError] = useState('');
  useEffect(() => {
    if (!projectId) return;
    loadBundle(projectId)
      .then((b) => (b ? loadFileCounts(projectId) : setError('Không tìm thấy gói thầu.')))
      .catch((e) => setError((e as Error).message));
  }, [projectId, loadBundle, loadFileCounts]);
  return { bundle, error };
}

/** Dataset của trang: một gói (bundle) hoặc toàn danh mục (`/registers/:type?scope=all` cho các loại cần). */
export function usePageDataset(projectId: string | undefined, types: string[]): { ds: Dataset; loading: boolean } {
  const projects = useStore((s) => s.projects);
  const bundles = useStore((s) => s.bundles);
  const dataVersions = useStore((s) => s.dataVersions);
  const today = useStore((s) => s.boot?.serverToday ?? '');
  useBundle(projectId);
  const [extra, setExtra] = useState<Row[] | null>(null);
  const key = types.join(',');
  const versionKey = JSON.stringify(dataVersions);
  useEffect(() => {
    if (projectId) return;
    let alive = true;
    const allowed = types.filter((t) => projects.some((p) => canNow(p.id, REGISTER_MODULE[t] as ModuleKey, 'view')));
    Promise.all(allowed.map((t) => get<{ rows: Row[]; lookups: Row[] }>(`/registers/${t}?scope=all`)))
      .then((list) => {
        if (!alive) return;
        const seen = new Set<string>();
        const rows: Row[] = [];
        for (const r of list) for (const row of [...r.rows, ...r.lookups]) if (!seen.has(row.id)) (seen.add(row.id), rows.push(row));
        setExtra(rows);
      })
      .catch(() => alive && setExtra([]));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, key, versionKey]);
  const ds = useMemo(() => {
    if (projectId) return new Dataset(itemsOf({ projects, bundles }, [projectId]), today);
    return new Dataset([...projects, ...(extra ?? [])], today);
  }, [projectId, projects, bundles, extra, today]);
  return { ds, loading: projectId ? !bundles[projectId] : extra === null };
}

const canAdd = (type: string, p: Row | null) =>
  p ? canNow(p.id, REGISTER_MODULE[type] as ModuleKey, 'edit') : useStore.getState().projects.some((x) => canNow(x.id, REGISTER_MODULE[type] as ModuleKey, 'edit'));

export function AddButton({ type, p, kind = 'primary' }: { type: string; p: Row | null; kind?: string }) {
  if (!canAdd(type, p)) return null;
  return (
    <Btn icon="plus" kind={kind} onClick={() => newRecord(type, p?.id)}>
      {registers[type]!.add}
    </Btn>
  );
}

/** v8 `registerPage(type, p)`. */
export function RegisterPage({ type, p, ds, view, setView }: { type: string; p: Row | null; ds: Dataset; view: View; setView: (v: Partial<View>) => void }) {
  const config = registers[type]!;
  const rows = sortRegister(
    ds,
    ds.items.filter((row) => row.type === type && (!view.scope || row.project === view.scope) && matches(ds, row, view)),
  );
  const opts = registerFilterOptions(type);
  const label = (entries: string[][], value: string) => (value ? entries.find(([v]) => v === value)?.[1] ?? value : undefined);
  const info = exportInfo(exportScope(p ?? (view.scope ? ds.lookup(view.scope) : null)), view.query, [
    ['Lọc trạng thái', label(opts.status, view.status)],
    ['Lọc nhóm', label(opts.kinds, view.group)],
  ]);
  return (
    <>
      {p ? <Note>{config.help}</Note> : <PageHead title={config.label} subtitle={config.help} action={<AddButton type={type} p={null} />} />}
      <Toolbar>
        {!p ? <ScopeSelect value={view.scope} onChange={(scope) => setView({ scope })} /> : null}
        <SearchBox placeholder="Tìm tên, đầu mối hoặc mã gói" value={view.query} onChange={(query) => setView({ query })} />
        <FilterSelect label="Lọc trạng thái" entries={opts.status as [string, string][]} value={view.status} onChange={(status) => setView({ status })} />
        {opts.kinds.length ? <FilterSelect label="Lọc nhóm" entries={opts.kinds as [string, string][]} value={view.group} onChange={(group) => setView({ group })} /> : null}
      </Toolbar>
      <Stack>
        <Panel title={config.label} action={p ? <AddButton type={type} p={p} /> : undefined}>
          <RegisterTable ds={ds} type={type} rows={rows} crossProject={!p} exportInfo={info} />
        </Panel>
        {type === 'tasks' ? <Timeline ds={ds} rows={taskTimelineRows(ds, rows)} /> : null}
      </Stack>
    </>
  );
}

/** v8 `sectionRegister(type, p, rows)`. */
export function SectionRegister({ type, p, ds, view, rows }: { type: string; p: Row | null; ds: Dataset; view?: View; rows?: Row[] }) {
  const r = registers[type]!;
  const list = rows ?? (p ? ds.projectRows(p.id, type) : ds.items.filter((x) => x.type === type && (!view?.scope || x.project === view.scope)));
  return (
    <Panel title={r.label} subtitle={r.help} action={<AddButton type={type} p={p} />}>
      <RegisterTable ds={ds} type={type} rows={list} crossProject={!p} />
    </Panel>
  );
}

/** v8 `timeline(rows)` — Lịch thi công. */
export function Timeline({ ds, rows }: { ds: Dataset; rows: Row[] }) {
  const t = timelineData(ds, rows);
  if (!t) return null;
  return (
    <Panel title="Lịch thi công" subtitle="Thanh xanh nhạt biểu thị thời lượng kế hoạch, phần đậm biểu thị tỷ lệ hoàn thành.">
      <div className="ui-timeline-head">
        <span>{dateText(t.start)}</span>
        <span>{dateText(t.end)}</span>
      </div>
      {t.bars.map((b) => (
        <div className="ui-timeline-row" key={b.row.id + b.row.title}>
          <span>
            <TextBtn onClick={() => openRecord(ds.lookup(b.row.id) ?? b.row)}>{b.row.title}</TextBtn>
          </span>
          <div className="ui-timeline-track" title={dateText(b.row.start) + ' – ' + dateText(b.row.due) + ' · ' + num(b.row.actual) + '%'}>
            {t.marker !== null ? <span className="ui-timeline-marker" title="Hôm nay" style={{ left: t.marker + '%' }} /> : null}
            <div className="ui-timeline-bar" style={{ left: b.left + '%', width: b.width + '%' }}>
              <span style={{ width: b.actual + '%' }} />
            </div>
          </div>
          <small>{num(b.row.actual)}%</small>
        </div>
      ))}
    </Panel>
  );
}

/** v8 `moduleScope()` — chọn gói cho trang yêu cầu gói (RACI, Sơ đồ, Danh mục). */
export function ModuleScope({ view, setView }: { view: View; setView: (v: Partial<View>) => void }) {
  return (
    <Toolbar>
      <ScopeSelect value={view.scope} onChange={(scope) => setView({ scope })} />
    </Toolbar>
  );
}
