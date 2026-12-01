/** Port `projectPage()` + `projectFacts()` (v8): tiêu đề, 11 tab + Thành viên, tab Tổng quan gói. */
import { useRef, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  C,
  canAdvance,
  dateText,
  executionStatus,
  groups,
  legalStatus,
  passed,
  projectTabs,
  tvnd,
  vnd,
  type Dataset,
  type Row,
} from '@goithau/shared';
import { Btn, Empty, Icon, IconBtn, Kpi, PageHead, Panel, Pill, StagePill, confirmDialog } from '../ui';
import { canNow, run, useStore } from '../store';
import { getBlob, post, saveBlob } from '../lib/api';
import { exportElementPdf } from '../lib/pdf';
import { newRecord, openProjectEditor, openRecord } from '../components/RecordDialog';
import { usePageDataset } from '../components/RegisterPage';
import { ModulePage } from './modules/ModulePage';
import { Members } from './Members';

const NAV = new Map(groups.flatMap(([, entries]) => entries.map(([k, l]) => [k, l] as const)));
export const tabLabel = (tab: string) => (tab === 'summary' ? 'Tổng quan gói' : tab === 'members' ? 'Thành viên' : NAV.get(tab) ?? tab);

/** Nút "Xem nguồn" → tab nguồn của gói (v8 `actionLink`). */
export function ActionLink({ p, page, label }: { p: Row; page: string; label: string }) {
  const navigate = useNavigate();
  return <Btn onClick={() => navigate(`/projects/${p.id}/${page}`)}>{label}</Btn>;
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
    <div className="state-line">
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
    ['Nội dung công việc chính', <span key="m" className="log">{show(p.mainWork)}</span>],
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
    <div className="gate-list">
      {list.map((r) => (
        <div className="gate-row" key={r.id}>
          <Icon name="check" />
          <span>
            {r.title}
            <small className="muted">{(r.owner || 'Chưa phân công') + (r.due ? ' · ' + dateText(r.due) : '')}</small>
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
  return (
    <div ref={ref}>
      <div className="actions ui-report-actions">
        <Btn icon="download" onClick={() => ref.current && exportElementPdf(ref.current, `Bao-cao-goi-thau_${p.code || 'khong-ma'}`, 'Báo cáo tổng quan gói thầu · ' + p.title)}>
          Xuất PDF báo cáo gói
        </Btn>
        <Btn
          icon="download"
          onClick={() =>
            getBlob(`/projects/${p.id}/export.xlsx`)
              .then((b) => saveBlob(b, `Goi-thau_${(p.code || 'khong-ma').replace(/[^\w.-]+/g, '-')}.xlsx`))
              .catch((e) => useStore.getState().toast((e as Error).message))
          }
        >
          Xuất Excel toàn gói
        </Btn>
      </div>
      <div className="kpis three">
        <Kpi title="Tiến độ thực tế" value={progressData.actual === null ? '—' : progressData.actual + '%'} foot={progressData.plan === null ? 'Chưa có công việc' : 'Kế hoạch ' + progressData.plan + '%'} icon="calendar" />
        <Kpi title="Giá trị HĐ điều chỉnh" value={fin ? tvnd(fin.revised) : '—'} foot="Trước VAT" icon="wallet" color="purple" />
        <Kpi title="Công nợ phải thu" value={fin ? tvnd(fin.receivable) : '—'} foot="Gồm VAT, sau thu và bù trừ" icon="trend" color="green" />
      </div>
      <div className="stack">
        <Panel title="Thông tin gói thầu">
          <div className="project-facts">
            {facts.map(([label, value]) => (
              <div key={label}>
                <small>{label}</small>
                {value}
              </div>
            ))}
          </div>
          {p.notes ? <div className="panel-body log">{p.notes}</div> : null}
        </Panel>
        {canNow(p.id, 'gates', 'view') ? (
          <Panel
            title="Điều kiện chuyển giai đoạn"
            subtitle={p.stage === 6 ? 'Gói thầu đã đóng.' : C.stages[p.stage] + ' · ' + outstanding.length + ' điều kiện chưa đạt đến giai đoạn hiện tại.'}
            action={
              p.stage === 6 ? undefined : (
                <div className="actions">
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
                      <button className="btn" type="button" disabled>
                        Chuyển giai đoạn
                      </button>
                    )
                  ) : null}
                </div>
              )
            }
          >
            {current.length ? gateList(current) : <Empty message="Không có điều kiện ở giai đoạn hiện tại." />}
            {p.stage > 0 ? (
              <details className="panel-body">
                <summary>Điều kiện các giai đoạn trước</summary>
                {gateList(allGates.filter((r) => r.stage < p.stage))}
              </details>
            ) : null}
          </Panel>
        ) : null}
      </div>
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
      <div className="tabs" aria-label="Nghiệp vụ theo gói">
        {tabs.map((t) => (
          <Link key={t} to={`/projects/${id}/${t}`} className={'btn ' + (t === tab ? 'current' : '')} onClick={() => t === tab && navigate(`/projects/${id}/${t}`)}>
            {tabLabel(t)}
          </Link>
        ))}
      </div>
      {loading ? <Empty message="Đang tải dữ liệu gói thầu…" /> : tab === 'summary' ? <Summary p={project} ds={ds} /> : tab === 'members' ? <Members projectId={id} /> : <ModulePage module={tab} project={project} />}
    </>
  );
}
