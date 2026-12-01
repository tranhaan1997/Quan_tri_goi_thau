/** Port nguyên văn v8 workflow.js: nguồn lực, đợt, công việc, tình trạng thực hiện, tỷ trọng, lịch thi công. PLAN §1.4.3–1.4.4. */
import type { Dataset } from './dataset';
import { C, type Row } from './registry';
import { num, sum } from './text';
import { elapsed } from './datetime';
import { progress } from './calc';

export const resourceStates = C.resourceStates;

export function resourceData(ds: Dataset, row: Row) {
  const logs = ds.projectRows(row.project, 'resourceLog').filter((x) => x.parentId === row.id);
  const ready = num(row.ready) + sum(logs.filter((x) => x.kind === 'Đã đảm bảo'), 'quantity');
  const pending = sum(logs.filter((x) => x.kind === 'Dự kiến'), 'quantity');
  return {
    ready,
    pending,
    gap: Math.max(0, num(row.needed) - ready),
    status: resourceStates[ready >= num(row.needed) && row.needed > 0 ? 2 : ready > 0 ? 1 : 0],
  };
}

export function latestReports(ds: Dataset, phase: Row): Row[] {
  return ds
    .projectRows(phase.project, 'reports')
    .filter((r) => r.parentId === phase.id)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function phaseStats(ds: Dataset, row: Row) {
  const today = ds.today;
  const reports = latestReports(ds, row);
  const cumulative = sum(reports, 'quantity');
  const plan =
    row.start > today
      ? 0
      : row.due <= today
        ? row.quantity
        : (row.quantity * (elapsed(row.start, today) + 1)) / (elapsed(row.start, row.due) + 1);
  return {
    cumulative,
    actual: row.quantity > 0 ? (100 * cumulative) / row.quantity : 0,
    plan,
    latest: reports.at(-1)?.date as string | undefined,
  };
}

export interface TaskStats {
  quantity: number;
  plan: number;
  actual: number;
  started: boolean;
  complete: boolean;
  due: string | undefined;
  paused: boolean;
}

export function taskStats(ds: Dataset, row: Row): TaskStats {
  const phases = ds.projectRows(row.project, 'phases').filter((r) => r.parentId === row.id);
  if (!phases.length)
    return {
      plan: num(row.plan),
      actual: num(row.actual),
      quantity: num(row.assigned),
      started: row.status === 'Đang thực hiện' || row.status === 'Tạm dừng' || num(row.actual) > 0,
      complete: row.status === 'Hoàn tất',
      due: row.due,
      paused: row.status === 'Tạm dừng',
    };
  const values = phases.map((p) => phaseStats(ds, p));
  const quantity = num(row.assigned) || sum(phases, 'quantity');
  const real = sum(values, 'cumulative');
  return {
    quantity,
    plan: quantity ? (100 * sum(values, 'plan')) / quantity : 0,
    actual: quantity ? (100 * real) / quantity : 0,
    started: real > 0 || phases.some((r) => r.status !== 'Chưa bắt đầu'),
    complete: quantity > 0 && real >= quantity && phases.every((r) => r.status === 'Hoàn thành'),
    due: phases
      .map((r) => r.due)
      .sort()
      .at(-1),
    paused: phases.some((r) => r.status === 'Tạm dừng') && !phases.some((r) => r.status === 'Đang thi công'),
  };
}

export const taskLabel = (stats: Pick<TaskStats, 'complete' | 'paused' | 'started'>) =>
  stats.complete ? 'Hoàn tất' : stats.paused ? 'Tạm dừng' : stats.started ? 'Đang thực hiện' : 'Chưa bắt đầu';

/** Tình trạng thực hiện hợp đồng: [nhãn, màu]. */
export function executionStatus(ds: Dataset, p: Row): [string, string] {
  const today = ds.today;
  const taskRows = ds.projectRows(p.id, 'tasks');
  const stats = taskRows.map((t) => taskStats(ds, t));
  if (stats.length && stats.every((x) => x.complete)) return ['Đã hoàn thành', 'green'];
  if (!stats.some((x) => x.started || x.complete)) return ['Chưa thực hiện', 'gray'];
  if ((p.due && p.due < today) || stats.some((x) => !x.complete && x.due && x.due < today)) return ['Chậm tiến độ', 'red'];
  const done = progress(ds, p) as { plan: number; actual: number };
  if (done.actual + 0.01 < done.plan) return ['Chậm tiến độ', 'red'];
  if (done.actual - 0.01 > done.plan) return ['Vượt tiến độ', 'green'];
  return ['Đúng tiến độ', ''];
}

/** Tỷ trọng hạng mục (chỉ hiển thị). */
export function weightShare(ds: Dataset, task: Row): number | null {
  const work = ds.lookup(task.workId);
  if (!work) return null;
  const total =
    num(work.quantity) ||
    sum(
      ds.projectRows(task.project, 'tasks').filter((r) => r.workId === work.id),
      'assigned',
    );
  return total > 0 ? (100 * num(task.assigned)) / total : null;
}

/** Dòng lịch thi công: công việc có đợt → mỗi đợt một thanh "Đợt n · <công việc>". */
export function taskTimelineRows(ds: Dataset, rows: Row[]): Row[] {
  return rows.flatMap((task) => {
    const phases = ds.projectRows(task.project, 'phases').filter((r) => r.parentId === task.id);
    return phases.length
      ? phases.map((phase) => ({ ...phase, title: 'Đợt ' + phase.number + ' · ' + task.title, actual: Math.round(phaseStats(ds, phase).actual) }))
      : [task];
  });
}

/** Dữ liệu vẽ "Lịch thi công" (v8 `timeline`). */
export function timelineData(ds: Dataset, rows: Row[]) {
  const dated = rows.filter((r) => r.start && r.due).sort((a, b) => a.start.localeCompare(b.start));
  if (!dated.length) return null;
  const time = (date: string) => new Date(date + 'T00:00:00Z').getTime() / 86400000;
  const start: string = dated[0]!.start;
  const end: string = dated
    .map((r) => r.due)
    .sort()
    .at(-1);
  const days = Math.max(1, time(end) - time(start) + 1);
  const marker = ((time(ds.today) - time(start)) / days) * 100;
  return {
    start,
    end,
    marker: marker >= 0 && marker <= 100 ? marker : null,
    bars: dated.map((row) => ({
      row,
      left: ((time(row.start) - time(start)) / days) * 100,
      width: ((time(row.due) - time(row.start) + 1) / days) * 100,
      actual: num(row.actual),
    })),
  };
}
