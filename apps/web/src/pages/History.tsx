/** Port `historyPage` (v8) + cột Người thực hiện, phân trang, mở dòng xem trước/sau (PLAN §7.12). */
import { useEffect, useState } from 'react';
import { vnDateTime, type AuditRow } from '@goithau/shared';
import { Btn, Empty, Modal, PageHead, Panel, ScopeSelect, SearchBox, Table, TextBtn } from '../ui';
import { useStore } from '../store';
import { get } from '../lib/api';
import { useView } from '../components/RegisterPage';
import { ExportButton } from '../components/ExportButton';

export function History() {
  const [view, setView] = useView();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ total: number; pageSize: number; rows: AuditRow[] } | null>(null);
  const [error, setError] = useState('');
  useEffect(() => setPage(1), [view.scope, view.query]);
  useEffect(() => {
    const t = setTimeout(() => {
      const q = new URLSearchParams({ page: String(page), pageSize: '200', ...(view.scope ? { projectId: view.scope } : {}), ...(view.query ? { q: view.query } : {}) });
      get<{ total: number; pageSize: number; rows: AuditRow[] }>('/audit?' + q)
        .then(setData)
        .catch((e) => setError((e as Error).message));
    }, 250);
    return () => clearTimeout(t);
  }, [view.scope, view.query, page]);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const show = (r: AuditRow) =>
    useStore.getState().openDialog(
      <Modal title={r.action}>
        <p className="notes">
          {vnDateTime(r.at)} · {r.userName ?? '—'} · {r.projectCode || '—'}
        </p>
        <p className="dialog-text log">{r.detail}</p>
        {r.before ? (
          <details>
            <summary>Trước</summary>
            <pre className="ui-json">{JSON.stringify(r.before, null, 2)}</pre>
          </details>
        ) : null}
        {r.after ? (
          <details open>
            <summary>Sau</summary>
            <pre className="ui-json">{JSON.stringify(r.after, null, 2)}</pre>
          </details>
        ) : null}
      </Modal>,
    );
  return (
    <>
      <PageHead title="Nhật ký thay đổi" subtitle="Lịch sử thao tác trên dữ liệu gói thầu." />
      <div className="filters filterbar">
        <ScopeSelect value={view.scope} onChange={(scope) => setView({ scope })} />
        <SearchBox placeholder="Tìm mã gói hoặc thao tác" value={view.query} onChange={(query) => setView({ query })} />
      </div>
      <Panel
        title="Thao tác đã ghi nhận"
        subtitle={'Giờ Việt Nam.' + (data ? ' ' + data.total.toLocaleString('vi-VN') + ' dòng.' : '')}
        action={
          data?.rows.length ? (
            <ExportButton
              name="Nhật ký thay đổi"
              columns={[
                { header: 'Thời điểm', key: 'at' },
                { header: 'Gói thầu', key: 'projectCode' },
                { header: 'Thao tác', key: 'action' },
                { header: 'Chi tiết', key: 'detail' },
                { header: 'Người thực hiện', key: 'userName' },
              ]}
              rows={data.rows.map((r) => ({ ...r, at: vnDateTime(r.at) }))}
            />
          ) : undefined
        }
      >
        {error ? (
          <Empty message={error} />
        ) : !data ? (
          <Empty message="Đang tải…" />
        ) : (
          <Table heads={['Thời điểm', 'Gói thầu', 'Thao tác', 'Chi tiết', 'Người thực hiện']} count={data.rows.length}>
            {data.rows.map((r) => (
              <tr key={r.id}>
                <td className="nowrap">{vnDateTime(r.at)}</td>
                <td>{r.projectCode}</td>
                <td>
                  <TextBtn onClick={() => show(r)}>{r.action}</TextBtn>
                </td>
                <td className="log">{r.detail}</td>
                <td>{r.userName ?? '—'}</td>
              </tr>
            ))}
          </Table>
        )}
        {pages > 1 ? (
          <div className="panel-body actions">
            <Btn disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Trang trước
            </Btn>
            <span className="muted">
              Trang {page} / {pages}
            </span>
            <Btn disabled={page >= pages} onClick={() => setPage(page + 1)}>
              Trang sau
            </Btn>
          </div>
        ) : null}
      </Panel>
    </>
  );
}
