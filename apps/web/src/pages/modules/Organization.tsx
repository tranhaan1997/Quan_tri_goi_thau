/** Port `organizationModule` + `diagramOrganization` (v8): 2 sơ đồ, thiết kế tùy chỉnh, dữ liệu nguồn + khung bộ phận. */
import { diagramKinds, type Row } from '@goithau/shared';
import { Btn, Empty, PageHead, Panel } from '../../ui';
import { canNow, run } from '../../store';
import { post } from '../../lib/api';
import { ModuleScope, SectionRegister, usePageDataset, useView } from '../../components/RegisterPage';
import { DiagramPanel } from '../../components/Diagram';

export function OrganizationModule({ p }: { p: Row | null }) {
  const [view, setView] = useView(p?.id ?? '');
  const projectId = p?.id ?? (view.scope || undefined);
  const { ds, loading } = usePageDataset(projectId, []);
  const body = (project: Row) => (
    <div className="stack">
      {diagramKinds.map((k) => (
        <DiagramPanel key={k} p={project} kind={k} ds={ds} />
      ))}
      <details className="panel diagram-details">
        <summary>Thiết kế tùy chỉnh · Khối và đường nối</summary>
        <SectionRegister type="diagramNode" p={project} ds={ds} />
        <SectionRegister type="diagramEdge" p={project} ds={ds} />
      </details>
      <details className="panel diagram-details">
        <summary>Dữ liệu nguồn · Đơn vị, bộ phận và nhân sự</summary>
        <SectionRegister type="partners" p={project} ds={ds} />
        <Panel
          title="Khung bộ phận"
          subtitle="Ban Giám đốc → Ban Điều hành Dự án → Bộ phận → Tổ / Đội"
          action={
            canNow(project.id, 'organization', 'edit') ? (
              <Btn icon="plus" onClick={() => run(() => post(`/projects/${project.id}/seed/departments`, {}))}>
                Bổ sung bộ phận mẫu
              </Btn>
            ) : undefined
          }
        />
        <SectionRegister type="departments" p={project} ds={ds} />
        <SectionRegister type="people" p={project} ds={ds} />
      </details>
    </div>
  );
  if (!p)
    return (
      <>
        <PageHead title="Sơ đồ tổ chức dự án" subtitle="Chọn gói thầu để xem sơ đồ và vị trí nhân sự." />
        <ModuleScope view={view} setView={setView} />
        {view.scope ? loading ? <Empty message="Đang tải dữ liệu…" /> : body(ds.lookup(view.scope)!) : null}
      </>
    );
  return loading ? <Empty message="Đang tải dữ liệu…" /> : body(p);
}
