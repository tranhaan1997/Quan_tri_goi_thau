/** Port nguyên văn công thức v8 (app.js): quá hạn, tiến độ chung, tài chính, màu trạng thái. PLAN §1.4.2–1.4.5. */
import type { Dataset } from './dataset';
import type { Row } from './registry';
import { num, sum } from './text';
import { resourceData, taskStats } from './progress';

export const tone = (status: unknown): string => {
  const s = status as string;
  if (['Hoàn tất', 'Đã đóng', 'Đạt', 'Đã xác nhận', 'Đã duyệt', 'Đã duyệt / Có hiệu lực', 'Đã ghi nhận', 'Đã xuất'].includes(s)) return 'green';
  if (['Khẩn', 'Cao', 'Không đạt', 'Cần bổ sung', 'Tạm dừng', 'Từ chối'].includes(s)) return 'red';
  if (['Chờ xác nhận', 'Cần kiểm tra lại', 'Đang xử lý', 'Đang lập', 'Chưa đạt', 'Đang thẩm định'].includes(s)) return 'amber';
  if (['Chưa bắt đầu', 'Chưa thực hiện', 'Không áp dụng', 'Đã hủy', 'Chưa nộp', 'Dự kiến'].includes(s)) return 'gray';
  return '';
};
/** Màu nhãn giai đoạn (`stagePill`). */
export const STAGE_TONES = ['gray', 'purple', '', 'green', 'amber', 'green', 'gray'];

export const gross = (r: Row) => num(r.amount) + num(r.vat);
export const balance = (r: Row) => (r.status === 'Đã xuất' ? gross(r) - num(r.paid) : 0);
export const passed = (r: Row) => r.status === 'Đạt' || r.status === 'Không áp dụng';
export const finished = (r: Row) =>
  ['Hoàn tất', 'Đã đóng', 'Đã xác nhận', 'Đã duyệt', 'Từ chối', 'Đã duyệt / Có hiệu lực', 'Đã ghi nhận', 'Đã hủy', 'Đã ký', 'Hoàn thành'].includes(
    r.status,
  );
export const gap = (ds: Dataset, r: Row) => resourceData(ds, r).gap;

export function overdue(ds: Dataset, r: Row): boolean {
  const today = ds.today;
  if (r.type === 'docs' && r.expiry && r.expiry < today && ds.lookup(r.project)?.stage !== 6) return true;
  if (!r.due || r.due >= today) return false;
  if (r.type === 'invoice') return r.status === 'Đã xuất' && balance(r) > num(r.retained);
  if (ds.lookup(r.project)?.stage === 6) return false;
  if (r.type === 'resources') return gap(ds, r) > 0;
  if (r.type === 'gates') return !passed(r);
  if (r.type === 'project') return r.stage < 5;
  return !finished(r);
}

export interface Progress {
  plan: number | null;
  actual: number | null;
}

/** Tiến độ chung: bình quân (gia quyền theo trường cũ `weight` nếu có) — PLAN §13 #7 giữ nguyên. */
export function progress(ds: Dataset, project: Row): Progress {
  const tasks = ds.projectRows(project.id, 'tasks');
  const rows = tasks.map((row) => ({ ...taskStats(ds, row), weight: num(row.weight) }));
  const weighted = rows.some((row) => row.weight > 0);
  const phase = (field: 'plan' | 'actual') => {
    if (!rows.length) return null;
    const weight = (row: { weight: number }) => (weighted ? row.weight || 1 : 1);
    const total = rows.reduce((acc, row) => acc + weight(row), 0);
    const value = rows.reduce((acc, row) => acc + Math.min(100, num(row[field])) * weight(row), 0);
    return Math.round(value / total);
  };
  return { plan: phase('plan'), actual: phase('actual') };
}

export interface Financial {
  signedChanges: number;
  revised: number;
  revenue: number;
  cost: number;
  profit: number;
  forecast: number | null;
  forecastProfit: number | null;
  committed: number;
  gross: number;
  paid: number;
  receivable: number;
  retained: number;
  late: number;
}

export function financial(ds: Dataset, project: Row): Financial {
  const list = (type: string) => ds.projectRows(project.id, type);
  const signedChanges = sum(list('changes').filter((r) => r.status === 'Đã duyệt'), 'amount');
  const revenue = sum(list('revenue').filter((r) => r.status === 'Đã ghi nhận'), 'amount');
  const cost = sum(list('cost'), 'amount');
  const revised = num(project.contract) + signedChanges;
  const invoices = list('invoice').filter((r) => r.status === 'Đã xuất');
  const forecast = Number.isFinite(project.remaining) ? cost + project.remaining : null;
  return {
    signedChanges,
    revised,
    revenue,
    cost,
    profit: revenue - cost,
    forecast,
    forecastProfit: forecast === null ? null : revised - forecast,
    committed: sum(list('cost'), 'committed'),
    gross: invoices.reduce((acc, r) => acc + gross(r), 0),
    paid: sum(invoices, 'paid'),
    receivable: invoices.reduce((acc, r) => acc + balance(r), 0),
    retained: sum(invoices, 'retained'),
    late: invoices.filter((r) => overdue(ds, r)).reduce((acc, r) => acc + balance(r) - num(r.retained), 0),
  };
}
