/**
 * Port `registerTable`, `valueCell`, `extendedCell`, `columnLabels`, `featureLabels`, nhãn ghi đè theo loại (v8 app.js,
 * workflow.js, raci.js, diagrams.js) + nút "Xuất Excel" (PLAN §7.10) + số tệp đính kèm.
 */
import { cloneElement, isValidElement, type ReactNode } from 'react';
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
  validLink,
  virtualKeys,
  vnd,
  weightShare,
  type Dataset,
  type Row,
} from '@goithau/shared';
import { IconBtn, Pill, Table, TextBtn, Track } from '../ui';
import { canNow, useStore } from '../store';
import { openRecord } from './RecordDialog';
import { ExportButton } from './ExportButton';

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

const Td = (props: { children?: ReactNode; className?: string; 'data-label'?: string }) => <td {...props} />;
const LinkCell = ({ url }: { url: unknown }) =>
  validLink(url) ? (
    <a href={String(url)} target="_blank" rel="noopener noreferrer">
      Mở hồ sơ
    </a>
  ) : (
    <>—</>
  );

/** v8 `extendedCell` — null nếu không áp dụng. */
function extendedCell(ds: Dataset, row: Row, key: string): ReactNode | null {
  const open = (r: Row) => openRecord(r);
  if (['raci', 'raciFlow', 'raciResult', 'diagramNode', 'diagramEdge'].includes(row.type) && registers[row.type]!.fields.some((f) => f.key === key && f.source)) {
    const target = ds.lookup(row[key]);
    return <Td>{target ? <TextBtn onClick={() => open(target)}>{shortRow(target)}</TextBtn> : 'Chưa xác minh'}</Td>;
  }
  if (virtualKeys.includes(key) && key !== 'date') {
    const value = key === 'latestReport' ? phaseStats(ds, row).latest : row[key];
    return <Td className="nowrap">{dateText(value)}</Td>;
  }
  if (['parentId', 'workId', 'team', 'supervisor', 'work'].includes(key)) {
    const target = ds.lookup(row[({ team: 'teamId', supervisor: 'supervisorId', work: 'workId' } as Record<string, string>)[key] || key]);
    return <Td>{target ? <TextBtn onClick={() => open(target)}>{shortRow(target)}</TextBtn> : key === 'work' ? row.work || '—' : key === 'team' ? row.owner || '—' : '—'}</Td>;
  }
  if (key === 'owner' && row.ownerId) return <Td>{shortRow(ds.lookup(row.ownerId))}</Td>;
  if (row.type === 'resources' && ['ready', 'gap', 'status'].includes(key)) {
    const value = resourceData(ds, row)[key as 'ready' | 'gap' | 'status'];
    return (
      <Td>
        {key === 'status' ? (
          <Pill value={value} color={value === resourceStates[2] ? 'green' : value === resourceStates[1] ? 'amber' : 'gray'} />
        ) : (
          vnd(value as number) + ' ' + (row.unit || '')
        )}
      </Td>
    );
  }
  if (key === 'weightShare') {
    const value = weightShare(ds, row);
    return <Td className="num">{value === null ? '—' : vnd(Math.round(value * 100) / 100) + '%'}</Td>;
  }
  if (['design', 'assigned', 'quantity', 'productivity'].includes(key)) return <Td className="num">{vnd(num(row[key]))}</Td>;
  if (row.type === 'tasks' && ['plan', 'actual', 'status', 'due'].includes(key)) {
    const s = taskStats(ds, row);
    if (key === 'due') return <Td>{dateText(s.due)}</Td>;
    if (key === 'status')
      return (
        <Td>
          <Pill value={taskLabel(s)} />
        </Td>
      );
    const pct = Math.min(100, Math.round(s[key as 'plan' | 'actual']));
    return (
      <Td className="progress-cell">
        {pct}%{key === 'actual' ? <Track percent={pct} label={'Tiến độ ' + row.title} /> : null}
      </Td>
    );
  }
  if (['phases', 'reports'].includes(row.type) && ['actual', 'cumulative'].includes(key)) {
    const phase = row.type === 'phases' ? row : ds.lookup(row.parentId);
    if (!phase) return <Td>—</Td>;
    const total = row.type === 'phases' ? phaseStats(ds, row).cumulative : sum(latestReports(ds, phase).filter((r) => r.date <= row.date), 'quantity');
    return <Td className="num">{key === 'actual' ? vnd(phase.quantity > 0 ? Math.round((10000 * total) / phase.quantity) / 100 : 0) + '%' : vnd(total)}</Td>;
  }
  return null;
}

/** v8 `valueCell`. `crossProject` = trang không thuộc một gói (hiện mã gói dưới tên). */
export function valueCell(ds: Dataset, row: Row, key: string, crossProject: boolean): ReactNode {
  const extended = extendedCell(ds, row, key);
  if (extended !== null) return extended;
  const value = row[key];
  const signed = (n: number, unit = '') => <span className={'signed ' + (n < 0 ? 'down' : n > 0 ? 'up' : '')}>{(n > 0 ? '+' : '') + vnd(n) + unit}</span>;
  switch (key) {
    case 'title': {
      const p = ds.lookup(row.project);
      const detail = [crossProject && p ? p.code : '', row.code || row.ref].filter(Boolean).join(' · ');
      return (
        <td className="name-cell">
          <TextBtn onClick={() => openRecord(row)}>{row.title}</TextBtn>
          {detail ? <small>{detail}</small> : null}
        </td>
      );
    }
    case 'start':
    case 'due':
    case 'date':
      return <td className={'nowrap ' + (key === 'due' && overdue(ds, row) ? 'late' : '')}>{dateText(value)}</td>;
    case 'status':
    case 'priority':
    case 'result':
      return <td>{value ? <Pill value={value} /> : '—'}</td>;
    case 'link':
      return (
        <td className="nowrap">
          <LinkCell url={value} />
        </td>
      );
    case 'needed':
    case 'ready':
      return <td className="num">{vnd(num(value)) + ' ' + (row.unit ?? '')}</td>;
    case 'gap':
      return <td className="num">{gap(ds, row) > 0 ? <Pill value={vnd(gap(ds, row)) + ' ' + (row.unit || '')} color="amber" /> : '0'}</td>;
    case 'plan':
      return <td className="num">{num(value)}%</td>;
    case 'actual':
      return (
        <td className="progress-cell">
          {num(value)}%<Track percent={num(value)} label={'Tiến độ ' + row.title} />
        </td>
      );
    case 'variance':
      return <td className="num">{signed(num(row.actual) - num(row.plan), ' đpt')}</td>;
    case 'amount':
    case 'paid':
    case 'committed':
      return <td className="num">{vnd(num(value))}</td>;
    case 'gross':
      return <td className="num">{vnd(gross(row))}</td>;
    case 'balance':
      return <td className={'num ' + (overdue(ds, row) ? 'late' : '')}>{row.status === 'Đã xuất' ? vnd(balance(row)) : '—'}</td>;
    default:
      return <td>{value || '—'}</td>;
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

export function RegisterTable({ ds, type, rows, crossProject = false, exportName }: { ds: Dataset; type: string; rows: Row[]; crossProject?: boolean; exportName?: string }) {
  const config = registers[type]!;
  const labels = columnLabelsFor(type);
  const fileCounts = useStore((s) => s.fileCounts);
  return (
    <>
      {rows.length ? (
        <div className="ui-table-tools">
          <ExportButton
            name={exportName ?? config.label}
            columns={config.columns.map((k) => ({ header: labels[k] ?? k, key: k, type: fieldsOf(type).find((f) => f.key === k)?.type ?? (['plan', 'actual', 'weightShare', 'cumulative', 'gap', 'gross', 'balance', 'variance'].includes(k) ? 'quantity' : 'text') }))}
            rows={rows.map((r) => Object.fromEntries(config.columns.map((k) => [k, exportValue(ds, r, k)])))}
          />
        </div>
      ) : null}
      <Table heads={[...config.columns.map((k) => labels[k]), '']} count={rows.length} className="ui-cards">
        {rows.map((row) => (
          <tr key={row.id}>
            {config.columns.map((key) => (
              <FragmentCell key={key} label={labels[key]!}>
                {valueCell(ds, row, key, crossProject)}
              </FragmentCell>
            ))}
            <td className="ui-row-actions">
              {fileCounts[row.id] ? (
                <span className="ui-file-count" title={fileCounts[row.id] + ' tệp đính kèm'}>
                  📎{fileCounts[row.id]}
                </span>
              ) : null}
              <IconBtn icon={canNow(row.project, registerModuleOf(row.type), 'edit') ? 'edit' : 'info'} label={canNow(row.project, registerModuleOf(row.type), 'edit') ? 'Sửa bản ghi' : 'Chi tiết'} onClick={() => openRecord(row)} />
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}

/** Gắn nhãn cột cho ô (dùng khi bảng chuyển thành thẻ ở màn hình hẹp). */
function FragmentCell({ children, label }: { children: ReactNode; label: string }) {
  if (isValidElement(children)) return cloneElement(children as React.ReactElement<{ 'data-label'?: string }>, { 'data-label': label });
  return <>{children}</>;
}

import { REGISTER_MODULE, type ModuleKey } from '@goithau/shared';
export const registerModuleOf = (type: string) => (type === 'project' ? 'project' : REGISTER_MODULE[type]) as ModuleKey;
