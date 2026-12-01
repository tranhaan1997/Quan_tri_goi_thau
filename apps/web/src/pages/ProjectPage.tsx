/** Port `projectPage()` + `projectFacts()` (v8): tiêu đề, 11 tab + Thành viên, tab Tổng quan gói. */
import { useRef, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Collapse, Tabs } from 'antd';
import { CheckCircleOutlined } from '@ant-design/icons';
import {
  C,
  canAdvance,
  dateText,
  executionStatus,
  legalStatus,
  passed,
  projectTabs,
  tvnd,
  vnd,
  type Dataset,
  type Row,
} from '@goithau/shared';
import { Btn, Empty, Facts, IconBtn, Kpi, KpiRow, Loading, PageHead, Panel, Pill, Stack, StagePill, Toolbar, confirmDialog } from '../ui';
import { canNow, run, useStore } from '../store';
import { getBlob, post, saveBlob } from '../lib/api';
import { exportElementPdf } from '../lib/pdf';
import { newRecord, openProjectEditor, openRecord } from '../components/RecordDialog';
import { usePageDataset } from '../components/RegisterPage';
import { tabLabel } from '../lib/nav';
import { ModulePage } from './modules/ModulePage';
import { Members } from './Members';

export { tabLabel } from '../lib/nav';

/** Nút "Xem nguồn" → tab nguồn của gói (v8 `actionLink`). */
export function ActionLink({ p, page, label }: { p: Row; page: string; label: string }) {
  const navigate = useNavigate();
  return (
    <Btn size="small" onClick={() => navigate(`/projects/${p.id}/${page}`)}>
      {label}
    </Btn>
  );
}

function projectFacts(ds: Dataset, p: Row, financeView: boolean, link: (page: string) => ReactNode): [string, ReactNode][] {
  const show = (v: unknown) => (v ? String(v) : '—');
  const price = (key: string) =>
    financeView ? (
      <>
        <Pill value={p[key + 'Status'] || C.noInfo} color="gray" />
        {p[key + 'Gross'] != null ? ' ' + vnd(p[key + 'Gross']) + ' đ' : ''}
      </>
    ) : (
      '—'
    );
  const stateLine = (values: [string, string], page: string) => (
    <div className="ui-state-line">
      <Pill value={values[0]} color={values[1]} />
      {link(page)}
    </div>
  );
  const dateBlock = (status: string | undefined, date: string | undefined) => show(status || (date ? 'Kế hoạch' : C.noInfo)) + (date ? ' · ' + dateText(date) : '');
  return [
    ['Tên / Mã gói thầu', show(p.title) + (p.code ? ' · ' + p.code : '')],
    ['Chủ đầu tư / Mã số ĐKKD, MST', show(p.client) + (p.taxId ? ' · ' + p.taxId : '')],
    ['Tên dự án theo giấy phép đầu tư', show(p.investment)],
    ['Đơn vị chủ trì', show(p.leadUnit || p.unit)],
    ['Tỉnh / Thành phố', show(p.province)],
    ['Địa điểm công trường', show(p.site)],
    ['Số hợp đồng / Ngày ký', show(p.contractRef) + (p.signedDate ? ' · ' + dateText(p.signedDate) : '')],
    ['Chỉ huy trưởng / QLDA', show(p.owner)],
    ['Giai đoạn kiểm soát', <StagePill key="s" stage={p.stage} />],
    ['Tình trạng pháp lý', stateLine(legalStatus(ds, p), 'docs')],
    ['Tình trạng thực hiện hợp đồng', stateLine(executionStatus(ds, p), 'tasks')],
    ['Giá dự toán gồm VAT', price('estimate')],
    ['Giá dự thầu gồm VAT', price('bid')],
    ['Giá hợp đồng gồm VAT', price('contract')],
    ['Ngày bắt đầu', dateBlock(p.startStatus, p.start)],
    ['Ngày hoàn thành', dateBlock(p.dueStatus, p.due)],
    ['Nội dung công việc chính', <span key="m" className="ui-log">{show(p.mainWork)}</span>],
  ];
}

function Summary({ p, ds }: { p: Row; ds: Dataset }) {
  const digest = useStore((s) => s.digests[p.id]);
  const ref = useRef<HTMLDivElement>(null);
  const progressData = digest?.progress ?? { plan: null, actual: null };
  const fin = digest?.financial ?? null;
  const allGates = ds.projectRows(p.id, 'gates');
  const outstanding = allGates.filter((r) => r.stage <= p.stage && !passed(r));
  const current = allGates.filter((r) => r.stage === p.stage);
  const ready = canAdvance(ds, p);
  const canEditGates = canNow(p.id, 'gates', 'edit');
  const facts = projectFacts(ds, p, canNow(p.id, 'finance', 'view'), (page) => (canNow(p.id, page === 'docs' ? 'docs' : 'tasks', 'view') ? <ActionLink p={p} page={page} label="Xem nguồn" /> : null));
  const gateList = (list: Row[]) => (
    <div className="ui-gate-list">
      {list.map((r) => (
        <div className="ui-gate-row" key={r.id}>
          <CheckCircleOutlined className="ui-gate-check" />
          <span className="ui-gate-text">
            {r.title}
            <small className="ui-sub">{(r.owner || 'Chưa phân công') + (r.due ? ' · ' + dateText(r.due) : '')}</small>
          </span>
          <Pill value={r.status} />
          <IconBtn icon={canEditGates ? 'edit' : 'info'} label={canEditGates ? 'Cập nhật điều kiện' : 'Xem điều kiện'} onClick={() => openRecord(r)} />
        </div>
      ))}
    </div>
  );
  const advance = () =>
    confirmDialog({
      title: 'Xác nhận chuyển giai đoạn',
      body: (
        <>
          {p.code} sẽ chuyển sang <strong>{C.stages[p.stage + 1]}</strong>.
        </>
      ),
      submit: 'Xác nhận chuyển giai đoạn',
      onConfirm: async () => {
        await run(() => post(`/projects/${p.id}/advance`, { version: p.version }));
        useStore.getState().closeDialog();
      },
    });
  const previous = allGates.filter((r) => r.stage < p.stage);
  return (
    <div ref={ref}>
      <Toolbar className="ui-report-actions">
        <Btn icon="download" onClick={() => ref.current && exportElementPdf(ref.current, `Bao-cao-goi-thau_${p.code || 'khong-ma'}`, 'Báo cáo tổng quan gói thầu · ' + p.title)}>
          Xuất PDF báo cáo gói
        </Btn>
        <Btn
          icon="download"
          onClick={() =>
            getBlob(`/projects/${p.id}/export.xlsx`)
              .then((b) => saveBlob(b, `Goi-thau_${(p.code || 'khong-ma').replace(/[^\w.-]+/g, '-')}.xlsx`))
              .catch((e) => useStore.getState().toast((e as Error).message, 'error'))
          }
        >
          Xuất Excel toàn gói
        </Btn>
      </Toolbar>
      <KpiRow three>
        <Kpi title="Tiến độ thực tế" value={progressData.actual === null ? '—' : progressData.actual + '%'} foot={progressData.plan === null ? 'Chưa có công việc' : 'Kế hoạch ' + progressData.plan + '%'} icon="calendar" />
        <Kpi title="Giá trị HĐ điều chỉnh" value={fin ? tvnd(fin.revised) : '—'} foot="Trước VAT" icon="wallet" color="purple" />
        <Kpi title="Công nợ phải thu" value={fin ? tvnd(fin.receivable) : '—'} foot="Gồm VAT, sau thu và bù trừ" icon="trend" color="green" />
      </KpiRow>
      <Stack>
        <Panel title="Thông tin gói thầu">
          <Facts items={facts} className="ui-project-facts" />
          {p.notes ? <div className="ui-log ui-note" style={{ marginTop: 12 }}>{p.notes}</div> : null}
        </Panel>
        {canNow(p.id, 'gates', 'view') ? (
          <Panel
            title="Điều kiện chuyển giai đoạn"
            subtitle={p.stage === 6 ? 'Gói thầu đã đóng.' : C.stages[p.stage] + ' · ' + outstanding.length + ' điều kiện chưa đạt đến giai đoạn hiện tại.'}
            action={
              p.stage === 6 ? undefined : (
                <>
                  {canEditGates ? (
                    <Btn icon="plus" onClick={() => newRecord('gates', p.id)}>
                      Thêm điều kiện
                    </Btn>
                  ) : null}
                  {canNow(p.id, 'gates', 'advance') ? (
                    ready ? (
                      <Btn icon="check" kind="primary" onClick={advance}>
                        Chuyển giai đoạn
                      </Btn>
                    ) : (
                      <Button disabled>Chuyển giai đoạn</Button>
                    )
                  ) : null}
                </>
              )
            }
          >
            {current.length ? <div className="ui-gate-current">{gateList(current)}</div> : <Empty message="Không có điều kiện ở giai đoạn hiện tại." />}
            {p.stage > 0 ? (
              <Collapse
                className="ui-gate-history"
                size="small"
                items={[{ key: 'prev', label: 'Điều kiện các giai đoạn trước', forceRender: true, children: gateList(previous) }]}
              />
            ) : null}
          </Panel>
        ) : null}
      </Stack>
    </div>
  );
}

export function ProjectPage() {
  const { id = '', tab = 'summary' } = useParams();
  const p = useStore((s) => s.projects.find((x) => x.id === id));
  const { ds, loading } = usePageDataset(id, []);
  const navigate = useNavigate();
  if (!p) return <Empty message="Không tìm thấy gói thầu hoặc bạn không có quyền xem." />;
  const project = ds.lookup(id) ?? p;
  const tabs = [...projectTabs, 'members'].filter((t) => t === 'summary' || (t === 'members' ? canNow(id, 'members', 'view') : canNow(id, (t === 'finance' ? 'finance' : t) as never, 'view')));
  return (
    <>
      <PageHead
        title={project.title}
        subtitle={[project.code, project.client].filter(Boolean).join(' · ')}
        action={
          canNow(id, 'project', 'edit') ? (
            <Btn icon="edit" onClick={() => openProjectEditor(project)}>
              Sửa thông tin
            </Btn>
          ) : undefined
        }
      />
      <Tabs
        className="ui-project-tabs"
        aria-label="Nghiệp vụ theo gói"
        activeKey={tab}
        onChange={(t) => navigate(`/projects/${id}/${t}`)}
        items={tabs.map((t) => ({ key: t, label: tabLabel(t) }))}
      />
      {loading ? <Loading message="Đang tải dữ liệu gói thầu…" /> : tab === 'summary' ? <Summary p={project} ds={ds} /> : tab === 'members' ? <Members projectId={id} /> : <ModulePage module={tab} project={project} />}
    </>
  );
}
