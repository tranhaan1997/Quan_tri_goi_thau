/** Port lọc/tìm/sắp xếp và tổng hợp v8 (app.js `matches`, `registerPage`, `dashboard`, `catalog`; workflow.js `issuesModule`). */
import type { Dataset } from './dataset';
import { C, issueTypes, registers, type Row } from './registry';
import { normalized, sum, viCompare } from './text';
import { financial, finished, gap, overdue, progress } from './calc';
import { resourceData, taskLabel, taskStats } from './progress';

export interface RegisterFilter {
  query?: string;
  status?: string;
  group?: string;
}

/** v8 `matches(r)` với bộ lọc truyền vào thay cho `view`. */
export function matches(ds: Dataset, r: Row, f: RegisterFilter): boolean {
  const query = f.query ?? '';
  const status = f.status ?? '';
  const group = f.group ?? '';
  return (
    normalized(
      [r.title, r.kind, r.owner, r.partner, r.code, r.ref, r.notes, r.work, r.issue, r.solution, ds.lookup(r.project)?.code, ds.lookup(r.ownerId)?.fullName].join(
        ' ',
      ),
    ).includes(normalized(query)) &&
    (!status ||
      (status === 'overdue'
        ? overdue(ds, r)
        : status === 'short'
          ? gap(ds, r) > 0
          : (r.type === 'resources' ? resourceData(ds, r).status : r.type === 'tasks' ? taskLabel(taskStats(ds, r)) : r.status) === status)) &&
    (!group || r.kind === group)
  );
}

/** Sắp xếp sổ: quá hạn trước, rồi hạn tăng dần (trống xếp cuối). Ổn định theo thứ tự gốc. */
export function sortRegister(ds: Dataset, rows: Row[]): Row[] {
  return [...rows].sort(
    (a, b) => Number(overdue(ds, b)) - Number(overdue(ds, a)) || String(a.due || '9999').localeCompare(b.due || '9999'),
  );
}

/** Danh sách lọc trạng thái/nhóm của trang sổ (v8 `registerPage`). */
export function registerFilterOptions(type: string) {
  const config = registers[type]!;
  const status = type === 'resources' ? C.resourceStates : config.fields.find((f) => f.key === 'status')?.options || [];
  const kinds = config.fields.find((f) => f.key === 'kind')?.options || [];
  return {
    status: [['', 'Tất cả trạng thái'], ['overdue', 'Quá hạn'], ...(type === 'resources' ? [['short', 'Thiếu nguồn lực']] : []), ...status.map((s) => [s, s])],
    kinds: kinds.length ? [['', 'Tất cả nhóm'], ...kinds.map((s) => [s, s])] : [],
  };
}

/** Bản ghi cảnh báo điều hành của các gói (trừ điều kiện); chỉ gói chưa đóng (hóa đơn thì mọi gói). */
export function dashboardAlerts(ds: Dataset, projectIds: Set<string>): Row[] {
  const rows = ds.items.filter((r) => projectIds.has(r.project!) && (r.type === 'invoice' || ds.lookup(r.project)!.stage < 6));
  return rows.filter(
    (r) =>
      r.type !== 'gates' &&
      (overdue(ds, r) ||
        (r.type === 'resources' && gap(ds, r) > 0) ||
        (r.type === 'coord' && !finished(r) && r.priority === 'Khẩn') ||
        (r.type === 'quality' && !finished(r) && r.result === 'Không đạt')),
  );
}

export function topAlerts(ds: Dataset, alerts: Row[], n = 5): Row[] {
  return [...alerts]
    .sort((a, b) => Number(overdue(ds, b)) - Number(overdue(ds, a)) || String(a.due || '9999').localeCompare(b.due || '9999'))
    .slice(0, n);
}

/** Dòng phụ của cảnh báo: "<mã gói> · Quá hạn dd/mm/yyyy" hoặc "<mã gói> · <nhãn sổ>[ · dd/mm/yyyy]". */
export function alertCaption(ds: Dataset, r: Row, dateText: (d: unknown) => string): string {
  const code = ds.lookup(r.project)?.code ?? '';
  if (overdue(ds, r)) return code + ' · Quá hạn ' + dateText(r.type === 'docs' && r.expiry && r.expiry < ds.today ? r.expiry : r.due);
  return code + ' · ' + registers[r.type]!.label + (r.due ? ' · ' + dateText(r.due) : '');
}

/** KPI Tổng quan (4 thẻ) cho tập gói `ps`. */
export function dashboardKpis(ds: Dataset, ps: Row[]) {
  const keys = new Set(ps.map((p) => p.id));
  const alerts = dashboardAlerts(ds, keys);
  const totals = ps.map((p) => financial(ds, p));
  const counts = C.stages.map((_, i) => ps.filter((p) => p.stage === i).length);
  return {
    open: ps.filter((p) => p.stage < 6).length,
    total: ps.length,
    revised: sum(totals, 'revised'),
    alerts: alerts.length,
    overdueAlerts: alerts.filter((r) => overdue(ds, r)).length,
    receivable: sum(totals, 'receivable'),
    late: sum(totals, 'late'),
    counts,
    max: Math.max(...counts, 1),
    alertRows: alerts,
  };
}

/** Lọc danh mục gói (tìm trên 9 trường + giai đoạn). */
export function catalogFilter(ps: Row[], query: string, status: string): Row[] {
  const q = normalized(query);
  return ps.filter(
    (p) =>
      (!status || String(p.stage) === status) &&
      normalized([p.code, p.title, p.client, p.owner, p.unit, p.leadUnit, p.province, p.investment, p.taxId].join(' ')).includes(q),
  );
}

/** Vướng mắc đồng bộ từ docs/resources/tasks/phases (v8 `issuesModule`). */
export function syncedIssues(ds: Dataset, projectIds: Set<string>, query = '', group = ''): Row[] {
  const q = normalized(query);
  const issues = ds.items.filter(
    (row) =>
      issueTypes[row.type] &&
      row.issue &&
      projectIds.has(row.project!) &&
      normalized([row.title, row.issue, row.solution, row.resolution, row.owner].join(' ')).includes(q) &&
      (!group || issueTypes[row.type] === group),
  );
  return issues.sort((a, b) => viCompare(issueTypes[a.type], issueTypes[b.type]) || String(b.issueDate || '').localeCompare(a.issueDate || ''));
}

/** Một dòng bảng P&L 12 cột (v8 `financePage`). */
export function pnlRow(ds: Dataset, project: Row) {
  const r = financial(ds, project);
  const budget = Number.isFinite(project.budget) ? project.budget : 0;
  return {
    project,
    ...r,
    budget,
    budgetGap: r.forecast === null ? null : r.forecast - budget,
    margin: r.profit === null || r.revenue <= 0 ? null : Math.round((1000 * r.profit) / r.revenue) / 10,
    forecastMargin: r.forecastProfit === null || r.revised <= 0 ? null : Math.round((1000 * r.forecastProfit) / r.revised) / 10,
  };
}

export { progress };
