/**
 * Port `registerTable`, `valueCell`, `extendedCell`, `columnLabels`, `featureLabels`, nhãn ghi đè theo loại (v8 app.js,
 * workflow.js, raci.js, diagrams.js) + nút "Xuất Excel" (PLAN §7.10) + số tệp đính kèm. Hiển thị bằng Table của antd
 * (thẻ trên điện thoại); văn bản từng ô giữ nguyên như v8 (test so khớp `parity.test.tsx`).
 */
import { useMemo, type ReactNode } from 'react';
import {
  columnLabels,
  dateText,
  featureLabels,
  fieldsOf,
  gap,
  gross,
  balance,
  latestReports,
  num,
  overdue,
  phaseStats,
  registers,
  resourceData,
  resourceStates,
  shortRow,
  sum,
  taskLabel,
  taskStats,
  tone,
  validLink,
  virtualKeys,
  vnd,
  weightShare,
  type Dataset,
  type Row,
} from '@goithau/shared';
import { DataTable, IconBtn, Pill, TableTools, TextBtn, Track, type Column } from '../ui';
import { canNow, useStore } from '../store';
import { openRecord } from './RecordDialog';
import { ExportButton, exportScope } from './ExportButton';

/** Nhãn cột theo loại (v8 `registerTable`). */
export function columnLabelsFor(type: string): Record<string, string> {
  const labels: Record<string, string> = { ...columnLabels, ...featureLabels };
  if (type === 'tasks' || type === 'phases') labels.due = 'Hạn hoàn thành';
  if (type === 'resourceLog') labels.date = 'Ngày đảm bảo';
  if (type === 'reports') labels.date = 'Ngày báo cáo';
  if (type === 'close') labels.due = 'Hạn xác nhận / phê duyệt';
  if (type === 'resources') labels.due = 'Ngày cần';
  if (type === 'invoice') labels.due = 'Hạn thanh toán';
  if (type === 'revenue') labels.due = 'Ngày ghi nhận';
  if (type === 'cost') {
    labels.due = 'Ngày chứng từ';
    labels.amount = 'Đã phát sinh';
  }
  return labels;
}

/**
 * Một ô bảng: nội dung + lớp của ô (`ui-late` quá hạn, `ui-num`, …) + màu nhãn trạng thái (`tone`, dùng cho xuất Excel T22).
 * Văn bản trong ô giữ nguyên như v8.
 */
export interface Cell {
  node: ReactNode;
  cls?: string;
  tone?: string;
}
const cell = (node: ReactNode, cls?: string, toneKey?: string): Cell => ({ node, cls, tone: toneKey });
const LinkCell = ({ url }: { url: unknown }) =>
  validLink(url) ? (
    <a className="ui-link" href={String(url)} target="_blank" rel="noopener noreferrer">
      Mở hồ sơ
    </a>
  ) : (
    <>—</>
  );

/** v8 `extendedCell` — null nếu không áp dụng. */
function extendedCell(ds: Dataset, row: Row, key: string): Cell | null {
  const open = (r: Row) => openRecord(r);
  if (['raci', 'raciFlow', 'raciResult', 'diagramNode', 'diagramEdge'].includes(row.type) && registers[row.type]!.fields.some((f) => f.key === key && f.source)) {
    const target = ds.lookup(row[key]);
    return cell(target ? <TextBtn onClick={() => open(target)}>{shortRow(target)}</TextBtn> : 'Chưa xác minh');
  }
  if (virtualKeys.includes(key) && key !== 'date') {
    const value = key === 'latestReport' ? phaseStats(ds, row).latest : row[key];
    return cell(dateText(value), 'ui-nowrap');
  }
  if (['parentId', 'workId', 'team', 'supervisor', 'work'].includes(key)) {
    const target = ds.lookup(row[({ team: 'teamId', supervisor: 'supervisorId', work: 'workId' } as Record<string, string>)[key] || key]);
    return cell(target ? <TextBtn onClick={() => open(target)}>{shortRow(target)}</TextBtn> : key === 'work' ? row.work || '—' : key === 'team' ? row.owner || '—' : '—');
  }
  if (key === 'owner' && row.ownerId) return cell(shortRow(ds.lookup(row.ownerId)));
  if (row.type === 'resources' && ['ready', 'gap', 'status'].includes(key)) {
    const value = resourceData(ds, row)[key as 'ready' | 'gap' | 'status'];
    if (key !== 'status') return cell(vnd(value as number) + ' ' + (row.unit || ''));
    const color = value === resourceStates[2] ? 'green' : value === resourceStates[1] ? 'amber' : 'gray';
    return cell(<Pill value={value} color={color} />, undefined, color);
  }
  if (key === 'weightShare') {
    const value = weightShare(ds, row);
    return cell(value === null ? '—' : vnd(Math.round(value * 100) / 100) + '%', 'ui-num');
  }
  if (['design', 'assigned', 'quantity', 'productivity'].includes(key)) return cell(vnd(num(row[key])), 'ui-num');
  if (row.type === 'tasks' && ['plan', 'actual', 'status', 'due'].includes(key)) {
    const s = taskStats(ds, row);
    if (key === 'due') return cell(dateText(s.due));
    if (key === 'status') return cell(<Pill value={taskLabel(s)} />, undefined, tone(taskLabel(s)));
    const pct = Math.min(100, Math.round(s[key as 'plan' | 'actual']));
    return cell(
      <>
        {pct}%{key === 'actual' ? <Track percent={pct} label={'Tiến độ ' + row.title} /> : null}
      </>,
      'ui-progress',
    );
  }
  if (['phases', 'reports'].includes(row.type) && ['actual', 'cumulative'].includes(key)) {
    const phase = row.type === 'phases' ? row : ds.lookup(row.parentId);
    if (!phase) return cell('—');
    const total = row.type === 'phases' ? phaseStats(ds, row).cumulative : sum(latestReports(ds, phase).filter((r) => r.date <= row.date), 'quantity');
    return cell(key === 'actual' ? vnd(phase.quantity > 0 ? Math.round((10000 * total) / phase.quantity) / 100 : 0) + '%' : vnd(total), 'ui-num');
  }
  return null;
}

/** v8 `valueCell`. `crossProject` = trang không thuộc một gói (hiện mã gói dưới tên). */
export function valueCell(ds: Dataset, row: Row, key: string, crossProject: boolean): Cell {
  const extended = extendedCell(ds, row, key);
  if (extended !== null) return extended;
  const value = row[key];
  const signed = (n: number, unit = '') => <span className={n < 0 ? 'ui-signed-down' : n > 0 ? 'ui-signed-up' : ''}>{(n > 0 ? '+' : '') + vnd(n) + unit}</span>;
  switch (key) {
    case 'title': {
      const p = ds.lookup(row.project);
      const detail = [crossProject && p ? p.code : '', row.code || row.ref].filter(Boolean).join(' · ');
      return cell(
        <>
          <TextBtn onClick={() => openRecord(row)}>{row.title}</TextBtn>
          {detail ? <small className="ui-sub">{detail}</small> : null}
        </>,
        'ui-name',
      );
    }
    case 'start':
    case 'due':
    case 'date':
      return cell(dateText(value), 'ui-nowrap' + (key === 'due' && overdue(ds, row) ? ' ui-late' : ''));
    case 'status':
    case 'priority':
    case 'result':
      return cell(value ? <Pill value={value} /> : '—', undefined, value ? tone(value) : undefined);
    case 'link':
      return cell(<LinkCell url={value} />, 'ui-nowrap');
    case 'needed':
    case 'ready':
      return cell(vnd(num(value)) + ' ' + (row.unit ?? ''), 'ui-num');
    case 'gap':
      return gap(ds, row) > 0 ? cell(<Pill value={vnd(gap(ds, row)) + ' ' + (row.unit || '')} color="amber" />, 'ui-num', 'amber') : cell('0', 'ui-num');
    case 'plan':
      return cell(num(value) + '%', 'ui-num');
    case 'actual':
      return cell(
        <>
          {num(value)}%<Track percent={num(value)} label={'Tiến độ ' + row.title} />
        </>,
        'ui-progress',
      );
    case 'variance':
      return cell(signed(num(row.actual) - num(row.plan), ' đpt'), 'ui-num');
    case 'amount':
    case 'paid':
    case 'committed':
      return cell(vnd(num(value)), 'ui-num');
    case 'gross':
      return cell(vnd(gross(row)), 'ui-num');
    case 'balance':
      return cell(row.status === 'Đã xuất' ? vnd(balance(row)) : '—', 'ui-num' + (overdue(ds, row) ? ' ui-late' : ''));
    default:
      return cell(value || '—');
  }
}

/** Giá trị xuất Excel của một ô (số là số, ngày là ngày) — theo cột đang hiển thị. */
export function exportValue(ds: Dataset, row: Row, key: string): unknown {
  const f = fieldsOf(row.type).find((x) => x.key === key);
  if (row.type === 'resources' && ['ready', 'gap', 'status'].includes(key)) return resourceData(ds, row)[key as 'ready'];
  if (row.type === 'tasks' && ['plan', 'actual'].includes(key)) return Math.min(100, Math.round(taskStats(ds, row)[key as 'plan']));
  if (row.type === 'tasks' && key === 'status') return taskLabel(taskStats(ds, row));
  if (row.type === 'tasks' && key === 'due') return taskStats(ds, row).due ?? '';
  if (key === 'weightShare') return weightShare(ds, row);
  if (key === 'latestReport') return phaseStats(ds, row).latest ?? '';
  if (['phases', 'reports'].includes(row.type) && ['actual', 'cumulative'].includes(key)) {
    const phase = row.type === 'phases' ? row : ds.lookup(row.parentId);
    if (!phase) return '';
    const total = row.type === 'phases' ? phaseStats(ds, row).cumulative : sum(latestReports(ds, phase).filter((r) => r.date <= row.date), 'quantity');
    return key === 'actual' ? (phase.quantity > 0 ? Math.round((10000 * total) / phase.quantity) / 100 : 0) : total;
  }
  if (key === 'gap') return gap(ds, row);
  if (key === 'gross') return gross(row);
  if (key === 'balance') return row.status === 'Đã xuất' ? balance(row) : '';
  if (key === 'variance') return num(row.actual) - num(row.plan);
  const refKey = ({ team: 'teamId', supervisor: 'supervisorId', work: 'workId' } as Record<string, string>)[key] ?? key;
  if (f?.type === 'ref' || ['team', 'supervisor', 'work'].includes(key)) return ds.lookup(row[refKey]) ? shortRow(ds.lookup(row[refKey])) : (row[key] ?? '');
  if (key === 'owner' && row.ownerId) return shortRow(ds.lookup(row.ownerId));
  return row[key] ?? '';
}

/** Màu xuất Excel của một ô: nhãn trạng thái như trên màn hình, ngày quá hạn chữ đỏ. */
const exportTone = (c: Cell | undefined) => c?.tone ?? (c?.cls?.split(' ').includes('ui-late') ? 'late' : undefined);

/** Phạm vi mặc định của tệp xuất: mọi dòng cùng một gói → gói đó, ngược lại "Tất cả gói thầu". */
function defaultExportInfo(ds: Dataset, rows: Row[]) {
  const ids = new Set(rows.map((r) => r.project));
  return exportScope(ids.size === 1 ? ds.lookup([...ids][0]) : null);
}

export function RegisterTable({
  ds,
  type,
  rows,
  crossProject = false,
  exportName,
  exportInfo,
  size,
}: {
  ds: Dataset;
  type: string;
  rows: Row[];
  crossProject?: boolean;
  exportName?: string;
  /** Dòng phạm vi · bộ lọc của tệp Excel (mặc định theo gói của các dòng). */
  exportInfo?: string;
  size?: 'small';
}) {
  const config = registers[type]!;
  const labels = columnLabelsFor(type);
  const fileCounts = useStore((s) => s.fileCounts);
  // tính ô một lần cho mỗi dòng (bảng và thẻ điện thoại dùng chung)
  const cells = useMemo(
    () => new Map(rows.map((row) => [row.id, Object.fromEntries(config.columns.map((k) => [k, valueCell(ds, row, k, crossProject)])) as Record<string, Cell>])),
    [ds, rows, config, crossProject],
  );
  const columns: Column<Row>[] = [
    ...config.columns.map((key) => ({
      key,
      title: labels[key],
      primary: key === 'title',
      render: (row: Row) => cells.get(row.id)?.[key]?.node,
      className: (row: Row) => cells.get(row.id)?.[key]?.cls,
    })),
    {
      key: '__actions',
      title: '',
      actions: true,
      className: () => 'ui-row-actions',
      render: (row: Row) => {
        const canEdit = canNow(row.project, registerModuleOf(row.type), 'edit');
        return (
          <>
            {fileCounts[row.id] ? (
              <span className="ui-file-count" title={fileCounts[row.id] + ' tệp đính kèm'}>
                📎{fileCounts[row.id]}
              </span>
            ) : null}
            <IconBtn icon={canEdit ? 'edit' : 'info'} label={canEdit ? 'Sửa bản ghi' : 'Chi tiết'} onClick={() => openRecord(row)} />
          </>
        );
      },
    },
  ];
  return (
    <>
      {rows.length ? (
        <TableTools>
          <ExportButton
            name={exportName ?? config.label}
            columns={config.columns.map((k) => ({ header: labels[k] ?? k, key: k, type: fieldsOf(type).find((f) => f.key === k)?.type ?? (['plan', 'actual', 'weightShare', 'cumulative', 'gap', 'gross', 'balance', 'variance'].includes(k) ? 'quantity' : 'text') }))}
            rows={rows.map((r) => Object.fromEntries(config.columns.map((k) => [k, exportValue(ds, r, k)])))}
            info={exportInfo ?? defaultExportInfo(ds, rows)}
            tones={rows.map((r) => Object.fromEntries(config.columns.map((k) => [k, exportTone(cells.get(r.id)?.[k])])))}
          />
        </TableTools>
      ) : null}
      <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} cards size={size} />
    </>
  );
}

import { REGISTER_MODULE, type ModuleKey } from '@goithau/shared';
export const registerModuleOf = (type: string) => (type === 'project' ? 'project' : REGISTER_MODULE[type]) as ModuleKey;
