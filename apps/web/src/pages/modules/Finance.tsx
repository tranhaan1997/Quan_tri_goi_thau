/** Port `financePage` (v8): 4 KPI, bảng P&L 12 cột, 4 sổ tài chính có lọc — chỉ các gói được Xem `finance`. */
import { useEffect, useMemo, useState } from 'react';
import { Dataset, financeTypes, matches, pnlRow, registers, sum, tvnd, vnd, type Row } from '@goithau/shared';
import { DataTable, Empty, FilterSelect, Kpi, KpiRow, Loading, Note, PageHead, Panel, ScopeSelect, SearchBox, Stack, TableTools, Toolbar, type Column } from '../../ui';
import { canNow, itemsOf, useStore } from '../../store';
import { get } from '../../lib/api';
import { AddButton, useBundle, useView } from '../../components/RegisterPage';
import { RegisterTable } from '../../components/RegisterTable';
import { ExportButton, exportInfo, exportScope } from '../../components/ExportButton';
import { ProjectLink } from './ModulePage';

export function FinancePage({ p }: { p: Row | null }) {
  const [view, setView] = useView(p?.id ?? '');
  const projects = useStore((s) => s.projects);
  const bundles = useStore((s) => s.bundles);
  const dataVersions = useStore((s) => s.dataVersions);
  const today = useStore((s) => s.boot?.serverToday ?? '');
  useBundle(p?.id);
  const [all, setAll] = useState<{ projects: Row[]; rows: Row[] } | null>(null);
  const vkey = JSON.stringify(dataVersions);
  useEffect(() => {
    if (p) return;
    get<{ projects: Row[]; rows: Row[] }>('/finance').then(setAll).catch(() => setAll({ projects: [], rows: [] }));
  }, [p, vkey]);
  const ds = useMemo(
    () => (p ? new Dataset(itemsOf({ projects, bundles }, [p.id]), today) : new Dataset([...(all?.projects ?? []), ...(all?.rows ?? [])], today)),
    [p, projects, bundles, all, today],
  );
  if (p && !canNow(p.id, 'finance', 'view')) return <Empty message="Bạn không có quyền xem P&L & công nợ của gói này." />;
  if (!p && !all) return <Loading message="Đang tải dữ liệu…" />;
  const ps = (p ? [ds.lookup(p.id) ?? p] : ds.projects()).filter((x) => !view.scope || x.id === view.scope);
  const results = ps.map((project) => pnlRow(ds, project));
  const totals = (key: keyof (typeof results)[number]) => sum(results as unknown as Record<string, unknown>[], key as string);
  const showMoney = (x: number | null) => (x === null ? '—' : vnd(x));
  const margin = (v: number | null) => (v === null ? '—' : vnd(v) + '%');
  const ledgerTypes = view.type ? [view.type] : financeTypes;
  const scope = exportScope(p ?? (view.scope ? ds.lookup(view.scope) : null));
  type Pnl = (typeof results)[number];
  const cellsOf = (r: Pnl) => [r.revised, r.revenue, r.budget, r.cost, r.budgetGap, r.committed, r.profit, margin(r.margin), r.forecast, r.forecastProfit, margin(r.forecastMargin)];
  const heads = ['Gói thầu', 'HĐ điều chỉnh', 'Doanh thu', 'Ngân sách chi phí', 'Chi phí thực tế', 'Lệch ngân sách dự báo', 'Cam kết chi', 'P&L đã ghi nhận', 'Biên thực tế', 'Ước chi cuối kỳ', 'P&L dự báo', 'Biên dự báo'];
  const pnlColumns: Column<Pnl>[] = [
    {
      key: 'project',
      title: heads[0],
      primary: true,
      className: () => 'ui-name',
      render: (r) => (
        <>
          <ProjectLink p={r.project} label={r.project.code} />
          <small className="ui-sub">{r.project.title}</small>
        </>
      ),
    },
    ...heads.slice(1).map((h, i) => ({
      key: 'c' + i,
      title: h,
      className: (r: Pnl) => {
        const v = cellsOf(r)[i];
        return 'ui-num' + ((i === 4 && typeof v === 'number' && v > 0) || ([6, 9].includes(i) && typeof v === 'number' && v < 0) ? ' ui-late' : '');
      },
      render: (r: Pnl) => {
        const v = cellsOf(r)[i];
        return typeof v === 'string' ? v : showMoney(v ?? null);
      },
    })),
  ];
  return (
    <>
      {p ? null : <PageHead title="P&L & công nợ" subtitle="Theo dõi lợi nhuận gói thầu, hóa đơn và dòng thu theo chứng từ." />}
      <Toolbar>
        {!p ? <ScopeSelect value={view.scope} onChange={(scope) => setView({ scope })} /> : null}
        <FilterSelect label="Lọc sổ tài chính" entries={[['', 'Tất cả sổ tài chính'], ...financeTypes.map((t) => [t, registers[t]!.label] as const)]} value={view.type} onChange={(type) => setView({ type })} />
        <SearchBox placeholder="Tìm trong các sổ tài chính" value={view.query} onChange={(query) => setView({ query })} />
      </Toolbar>
      <KpiRow>
        <Kpi title="Doanh thu ghi nhận" value={tvnd(totals('revenue'))} foot="Trước VAT" icon="wallet" />
        <Kpi title="P&L đã ghi nhận" value={tvnd(totals('profit'))} foot="Doanh thu trừ chi phí thực tế" icon="trend" color={totals('profit') < 0 ? 'red' : 'green'} />
        <Kpi title="Đã xuất hóa đơn" value={tvnd(totals('gross'))} foot={tvnd(totals('paid')) + ' đã thu / bù trừ'} icon="file" color="purple" />
        <Kpi title="Còn phải thu" value={tvnd(totals('receivable'))} foot={tvnd(totals('retained')) + ' giữ lại · ' + tvnd(totals('late')) + ' quá hạn'} icon="calendar" color="amber" />
      </KpiRow>
      <Stack>
        <Panel title="P&L theo gói thầu" subtitle="Đơn vị đồng, trước VAT.">
          {results.length ? (
            <TableTools>
              <ExportButton
                name="P&L theo gói thầu"
                columns={heads.map((h, i) => ({ header: h, key: 'c' + i, type: i === 0 ? 'text' : [8, 11].includes(i) ? 'quantity' : 'money' }))}
                rows={results.map((r) =>
                  Object.fromEntries(
                    [r.project.code + ' · ' + r.project.title, r.revised, r.revenue, r.budget, r.cost, r.budgetGap, r.committed, r.profit, r.margin, r.forecast, r.forecastProfit, r.forecastMargin].map((v, i) => ['c' + i, v ?? '']),
                  ),
                )}
                info={scope + ' · Đơn vị đồng, trước VAT.'}
              />
            </TableTools>
          ) : null}
          <DataTable columns={pnlColumns} rows={results} rowKey={(r) => r.project.id} cards />
          <Note className="ui-note-after">
            Dự báo chi phí cuối kỳ bằng chi phí thực tế cộng chi phí ước tính còn lại. Dự báo P&L dùng giá trị hợp đồng đã điều chỉnh làm doanh thu dự kiến. Cập nhật ước tính chi phí còn lại trong thông tin gói thầu.
          </Note>
        </Panel>
        {ledgerTypes.map((type) => {
          const rows = ds.items.filter((r) => r.type === type && (!view.scope || r.project === view.scope) && matches(ds, r, view));
          return (
            <Panel
              key={type}
              title={registers[type]!.label}
              subtitle={type === 'invoice' ? 'Đơn vị đồng. Chỉ hóa đơn đã xuất được cộng vào công nợ.' : 'Đơn vị đồng, trước VAT.'}
              action={<AddButton type={type} p={p} />}
            >
              <RegisterTable ds={ds} type={type} rows={rows} crossProject={!p} exportInfo={exportInfo(scope, view.query)} />
            </Panel>
          );
        })}
      </Stack>
    </>
  );
}
