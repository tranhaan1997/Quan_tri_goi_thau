/** Port `historyPage` (v8) + cột Người thực hiện, phân trang, mở dòng xem trước/sau (PLAN §7.12). */
import { useEffect, useState } from 'react';
import { Collapse, Flex, Pagination } from 'antd';
import { vnDateTime, type AuditRow } from '@goithau/shared';
import { DataTable, Empty, Loading, Modal, Note, PageHead, Panel, ScopeSelect, SearchBox, TextBtn, Toolbar, type Column } from '../ui';
import { useStore } from '../store';
import { get } from '../lib/api';
import { useView } from '../components/RegisterPage';
import { ExportButton, exportInfo, exportScope } from '../components/ExportButton';

export function History() {
  const [view, setView] = useView();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ total: number; pageSize: number; rows: AuditRow[] } | null>(null);
  const [error, setError] = useState('');
  const projects = useStore((s) => s.projects);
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
  const show = (r: AuditRow) =>
    useStore.getState().openDialog(
      <Modal title={r.action} wide>
        <Note>
          {vnDateTime(r.at)} · {r.userName ?? '—'} · {r.projectCode || '—'}
        </Note>
        <p className="ui-dialog-text ui-log">{r.detail}</p>
        {r.before || r.after ? (
          <Collapse
            style={{ marginTop: 12 }}
            defaultActiveKey={r.after ? ['after'] : []}
            items={[
              ...(r.before ? [{ key: 'before', label: 'Trước', children: <pre className="ui-json">{JSON.stringify(r.before, null, 2)}</pre> }] : []),
              ...(r.after ? [{ key: 'after', label: 'Sau', children: <pre className="ui-json">{JSON.stringify(r.after, null, 2)}</pre> }] : []),
            ]}
          />
        ) : null}
      </Modal>,
    );
  const columns: Column<AuditRow>[] = [
    { key: 'at', title: 'Thời điểm', className: () => 'ui-nowrap', render: (r) => vnDateTime(r.at) },
    { key: 'projectCode', title: 'Gói thầu', render: (r) => r.projectCode },
    { key: 'action', title: 'Thao tác', primary: true, render: (r) => <TextBtn onClick={() => show(r)}>{r.action}</TextBtn> },
    { key: 'detail', title: 'Chi tiết', className: () => 'ui-log', render: (r) => r.detail },
    { key: 'userName', title: 'Người thực hiện', render: (r) => r.userName ?? '—' },
  ];
  return (
    <>
      <PageHead title="Nhật ký thay đổi" subtitle="Lịch sử thao tác trên dữ liệu gói thầu." />
      <Toolbar>
        <ScopeSelect value={view.scope} onChange={(scope) => setView({ scope })} />
        <SearchBox placeholder="Tìm mã gói hoặc thao tác" value={view.query} onChange={(query) => setView({ query })} />
      </Toolbar>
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
              info={
                exportInfo(exportScope(view.scope ? projects.find((x) => x.id === view.scope) : null), view.query) +
                (data.total > data.pageSize ? ' · Trang ' + page + '/' + Math.ceil(data.total / data.pageSize) : '') +
                ' · Giờ Việt Nam.'
              }
            />
          ) : undefined
        }
      >
        {error ? <Empty message={error} /> : !data ? <Loading /> : <DataTable columns={columns} rows={data.rows} rowKey={(r) => String(r.id)} cards paginate={false} />}
        {data && data.total > data.pageSize ? (
          <Flex justify="center" style={{ marginTop: 16 }}>
            <Pagination current={page} pageSize={data.pageSize} total={data.total} showSizeChanger={false} onChange={setPage} />
          </Flex>
        ) : null}
      </Panel>
    </>
  );
}
