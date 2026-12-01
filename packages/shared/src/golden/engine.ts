/**
 * "Hệ thống dưới kiểm thử" thuần TS cho golden: cùng API với oracle nhưng chỉ dùng hàm của packages/shared
 * (prepareRecord, prepareProject, advanceProject, assertDeletable, seed*, diagram*, stageCatalog, validateProjectItems).
 * Thứ tự bản ghi mô phỏng v8: bản ghi vừa sửa chuyển xuống cuối.
 */
import { Dataset } from '../dataset';
import type { Row } from '../registry';
import { prepareProject, prepareRecord, advanceProject, setGates } from '../prepareWrite';
import { assertDeletable, validateProjectItems } from '../rules';
import { seedDepartments, seedRaci } from '../raci';
import { diagramFromExisting, diagramTemplate, DIAGRAM_EXISTS } from '../diagram';
import { stageCatalog } from '../catalogImport';
import { BizError, fail, normalized } from '../text';
import type { OracleResult } from './oracle';

export function createEngine(today: string) {
  let items: Row[] = [];
  let ids: string[] = [];
  const makeId = () => {
    const next = ids.shift();
    if (!next) throw new Error('Hết ID dự kiến cho engine');
    return next;
  };
  const ds = () => new Dataset(items, state.today);
  /** Ghi phạm vi một gói: chuẩn hóa như parseBackup (bất biến) + mã gói duy nhất toàn hệ thống. */
  const commit = (next: Row[], projectId: string) => {
    const scope = next.filter((r) => r.id === projectId || r.project === projectId);
    const normalizedScope = validateProjectItems(scope);
    const map = new Map(normalizedScope.map((r) => [r.id, r]));
    const codes = new Set<string>();
    for (const r of next)
      if (r.type === 'project') {
        const code = (map.get(r.id) ?? r).code;
        if (code) {
          if (codes.has(normalized(code))) fail('Mã gói thầu bị trùng.');
          codes.add(normalized(code));
        }
      }
    items = next.map((r) => map.get(r.id) ?? r);
  };
  const wrap = <T>(fn: () => T): OracleResult<T> => {
    try {
      return { ok: true, value: JSON.parse(JSON.stringify(fn() ?? null)) };
    } catch (e) {
      if (!(e instanceof BizError)) throw e;
      return { ok: false, error: e.message };
    }
  };
  const state = {
    today,
    setData: (rows: Row[]) => {
      items = JSON.parse(JSON.stringify(rows));
    },
    items: () => JSON.parse(JSON.stringify(items)) as Row[],
    queueIds: (next: string[]) => {
      ids = [...next];
    },
    ds,
    record: (type: string, values: Record<string, any>, existingId: string | null, projectId: string) =>
      wrap(() => {
        const d = ds();
        const existing = existingId ? d.lookup(existingId) : undefined;
        const p = d.lookup(existing?.project || projectId)!;
        const row = prepareRecord(d, { type, values, existing, project: p, makeId });
        commit([...items.filter((i) => i.id !== row.id), row], p.id);
        return { row };
      }),
    project: (values: Record<string, any>, existingId: string | null) =>
      wrap(() => {
        const d = ds();
        const existing = existingId ? d.lookup(existingId) : undefined;
        const p = prepareProject({ values, existing, otherProjects: d.projects(), makeId });
        const next = items.filter((r) => r.id !== p.id);
        next.push(p);
        if (!existing) next.push(...setGates(p.id, p.stage, makeId));
        commit(next, p.id);
        return { row: p };
      }),
    advance: (projectId: string) =>
      wrap(() => {
        const d = ds();
        const p = d.lookup(projectId)!;
        const r = advanceProject(d, p, makeId);
        commit([...items.map((row) => (row.id === p.id ? r.project : row)), ...r.gates], p.id);
        return { detail: r.detail };
      }),
    remove: (recordId: string) =>
      wrap(() => {
        const d = ds();
        const row = d.lookup(recordId)!;
        if (row.type === 'gates') fail('Không xóa điều kiện giai đoạn.');
        if (row.type !== 'project') assertDeletable(d, row);
        const next = items.filter((r) => r.id !== row.id && r.project !== row.id);
        if (row.type === 'project') items = next;
        else commit(next, row.project!);
        return { ok: true };
      }),
    seedDepartments: (projectId: string) =>
      wrap(() => {
        const d = ds();
        const added = seedDepartments(d, d.lookup(projectId)!, makeId);
        if (added.length) commit([...items, ...added], projectId);
        return { added: added.length ? added : [] };
      }),
    seedRaci: (projectId: string) =>
      wrap(() => {
        const d = ds();
        const added = seedRaci(d, d.lookup(projectId)!, makeId);
        if (added.length) commit([...items, ...added], projectId);
        return { added };
      }),
    diagram: (projectId: string, kind: string, mode: string) =>
      wrap(() => {
        const d = ds();
        const p = d.lookup(projectId)!;
        if (d.projectRows(p.id, 'diagramNode').some((n) => n.diagram === kind)) fail(DIAGRAM_EXISTS);
        const rows = mode === 'template' ? diagramTemplate(p, kind, makeId) : diagramFromExisting(d, p, kind, makeId);
        commit([...items, ...rows], p.id);
        return { added: rows };
      }),
    moveNode: (nodeId: string, x: number, y: number) =>
      wrap(() => {
        const node = items.find((r) => r.id === nodeId)!;
        commit(
          items.map((r) => (r.id === nodeId ? { ...r, x, y } : r)),
          node.project!,
        );
        return { ok: true };
      }),
    importCatalog: (type: string, projectId: string, rows: string[][]) =>
      wrap(() => {
        const d = ds();
        const preview = stageCatalog(d, type, d.lookup(projectId)!, rows, makeId);
        if (preview.added.length) commit([...items, ...preview.added], projectId);
        return preview;
      }),
  };
  return state;
}
export type Engine = ReturnType<typeof createEngine>;
export { BizError };
