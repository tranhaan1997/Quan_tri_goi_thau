/** Port `shortRow`, `refsFor`, `linkedTitle` (v8 workflow.js). */
import type { Dataset } from './dataset';
import type { Row } from './registry';
import { dateText } from './datetime';

export function shortRow(row: Row | undefined | null): string {
  if (!row) return '—';
  if (row.type === 'people') return row.fullName || row.title;
  return [row.code, row.title].filter(Boolean).join(' · ');
}

/** Danh sách lựa chọn cho trường tham chiếu (Đội trưởng/Giám sát: nhân sự đã phân công đúng vai trò, có họ tên). */
export function refsFor(ds: Dataset, parent: Row | undefined | null, source: string): Row[] {
  if (!parent) return [];
  if (source === 'team' || source === 'supervisor') {
    const role = source === 'team' ? 'Đội trưởng thi công' : 'Giám sát thi công';
    return ds.projectRows(parent.id, 'people').filter((r) => r.kind === role && r.status === 'Đã phân công' && r.fullName);
  }
  return ds.projectRows(parent.id, source);
}

/** Tiêu đề sinh, lưu cố định lúc ghi (PLAN §1.4.8, §13 #19). */
export function linkedTitle(ds: Dataset, type: string, row: Row): string {
  const linked = ds.lookup(row.parentId || row.workId);
  if (type === 'phases') return 'Đợt ' + row.number + ' · ' + shortRow(linked);
  if (type === 'reports') return dateText(row.date) + ' · ' + shortRow(linked);
  if (type === 'resourceLog') return row.kind + ' · ' + dateText(row.date) + ' · ' + shortRow(linked);
  if (type === 'norms') return shortRow(linked) + ' · ' + row.kind;
  return row.title;
}

/** Nhãn bước pháp lý "n. <tên bước>". */
export { stepLabel } from './bid';
