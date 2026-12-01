/**
 * Oracle v8 cho golden test (PLAN §10.2): chạy mã v8 thật trong node:vm và dựng lại đúng trình tự submit của
 * `recordEditor` / `projectEditor` / `advance` / `removeEntry` / khung mẫu / nhập danh mục (các hàm này là closure UI
 * nên không gọi trực tiếp được) — rồi `parseBackup` toàn tập như `save()`.
 */
// @ts-ignore — module JS thuần
import { loadV8 } from './v8-loader.mjs';

const ORACLE_JS = String.raw`
var __commit = function(items){ db = parseBackup({version:1, items, history:[], showDemo:false}); return db; };
var __o = {
  record(type, values, existingId, projectId) {
    const existing = existingId ? lookup(existingId) : undefined;
    const p = lookup(existing?.project || projectId);
    const config = registers[type];
    const edit = wfFields(type, existing);
    const fields = validatedFields(values, edit);
    if (type==='docs' && fields.kind!=='Hồ sơ thầu') for (const key of bidKeys) delete fields[key];
    for (const key of ['owner','work','ready','weight','plan','actual','status','start','due','done']) {
      if (existing?.[key]!==undefined && !edit.some(f=>f.key===key)) fields[key]=existing[key];
    }
    const row = {...fields, id: existing?.id || id(), project: p.id, type};
    checks(type, row, p, existing);
    recordRules(type, row);
    if (type==='tasks' && row.predecessor && normalized(row.code)===normalized(row.predecessor)) throw Error('Mã công việc trước phải khác mã công việc hiện tại.');
    row.title = linkedTitle(type, row);
    if (type==='gates') row.stage = existing?.stage ?? p.stage;
    __commit([...db.items.filter(item=>item.id!==row.id), row]);
    return {row, action: existing ? 'Cập nhật '+config.label : 'Thêm '+config.label, detail: row.title+(row.status?' · '+row.status:'')};
  },
  project(values, existingId) {
    const existing = existingId ? lookup(existingId) : undefined;
    const edit = wfFields('project', existing);
    const fields = validatedFields(values, edit);
    if (fields.code && projects().some(p=>p.id!==existing?.id && normalized(p.code)===normalized(fields.code))) throw Error('Mã gói thầu đã tồn tại.');
    for (const k of ['estimate','bid','contract']) {
      if (fields[k+'Status']!==noInfo && fields[k+'Gross']===null) throw Error('Nhập số tiền cho giá đã chọn trạng thái dự kiến hoặc chính thức.');
      if (fields[k+'Status']===noInfo && fields[k+'Gross']!==null) throw Error('Chọn trạng thái dự kiến hoặc chính thức cho giá đã nhập.');
    }
    if (fields.contractVat!==null) {
      if (fields.contractGross===null || fields.contractVat>fields.contractGross) throw Error('VAT cần có giá hợp đồng gồm VAT và không vượt giá đó.');
      fields.contract = fields.contractGross-fields.contractVat;
    }
    const p = {...fields, ...(existing?.unit?{unit:existing.unit}:{}), id: existing?.id||id(), type:'project', stage: existing?.stage||0};
    const items = db.items.filter(r=>r.id!==p.id);
    items.push(p);
    if (!existing) items.push(...setGates(p.id, p.stage, id));
    __commit(items);
    return {row: p};
  },
  advance(projectId) {
    const p = lookup(projectId);
    const gates = projectRows(p.id,'gates');
    if (p.stage>=6 || !gates.some(r=>r.stage===p.stage) || gates.some(r=>r.stage<=p.stage && !passed(r))) throw Error('Chưa đủ điều kiện chuyển giai đoạn.');
    const next = p.stage+1;
    const items = db.items.map(row=>row.id===p.id?{...p,stage:next}:row);
    items.push(...setGates(p.id,next,id));
    __commit(items);
    return {detail: stages[p.stage]+' → '+stages[next]};
  },
  remove(recordId) {
    const row = lookup(recordId);
    if (row.type==='gates') throw Error('Không xóa điều kiện giai đoạn.');
    if (row.type!=='project') assertDeletable(row);
    __commit(db.items.filter(r=>r.id!==row.id && r.project!==row.id));
    return {ok:true};
  },
  seedDepartments(projectId) {
    const p = lookup(projectId);
    let added = [];
    const realChange = change;
    change = (items, project, action, detail) => { added = items.slice(db.items.length); __commit(items); };
    try { seedDepartments(p); } finally { change = realChange; }
    return {added};
  },
  seedRaci(projectId) {
    const p = lookup(projectId);
    const existing = projectRows(p.id,'raci');
    const missing = raciGroups.filter(kind=>!existing.some(r=>r.kind===kind));
    const rows = missing.map(kind=>({id:id(),project:p.id,type:'raci',title:kind,kind,status:'Dự thảo'}));
    if (rows.length) __commit([...db.items, ...rows]);
    return {added: rows};
  },
  diagram(projectId, kind, mode) {
    const p = lookup(projectId);
    if (projectRows(p.id,'diagramNode').some(n=>n.diagram===kind)) throw Error('Sơ đồ đã có thiết kế. Hãy chỉnh các khối / đường nối hiện có; không ghi đè để tránh mất tùy chỉnh.');
    const rows = mode==='template' ? diagramTemplate(p, kind) : diagramFromExisting(p, kind);
    __commit([...db.items, ...rows]);
    return {added: rows};
  },
  moveNode(nodeId, x, y) {
    __commit(db.items.map(r=>r.id===nodeId?{...r,x,y}:r));
    return {ok:true};
  },
  importCatalog(type, projectId, rows) {
    const p = lookup(projectId);
    const preview = stageCatalog(type, p, rows);
    if (preview.added.length) __commit([...db.items, ...preview.added]);
    return preview;
  }
};
`;

export type OracleResult<T = any> = { ok: true; value: T } | { ok: false; error: string };

export function createOracle(today = '2026-12-01') {
  const v8 = loadV8({ today });
  v8.run(ORACLE_JS);
  const call = <T = any>(expr: string, args: unknown[] = []): OracleResult<T> => {
    v8.ctx.__args = JSON.parse(JSON.stringify(args));
    try {
      const raw = v8.run(`JSON.stringify(${expr})`) as string;
      return { ok: true, value: raw === undefined ? undefined : JSON.parse(raw) };
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  };
  return {
    v8,
    setToday: (d: string) => v8.setToday(d),
    queueIds: (ids: string[]) => v8.queueIds(ids),
    setData: (items: unknown[]) => v8.setData(JSON.parse(JSON.stringify(items))),
    items: (): any[] => JSON.parse(v8.run('JSON.stringify(db.items)')),
    op: <T = any>(name: string, ...args: unknown[]) => call<T>(`__o.${name}(...__args)`, args),
    /** Gọi một hàm toàn cục của v8 với đối số JSON; trả kết quả JSON (hoặc lỗi). */
    fn: <T = any>(name: string, ...args: unknown[]) => call<T>(`${name}(...__args)`, args),
    /** Chạy biểu thức tuỳ ý (có `__args`). */
    expr: <T = any>(code: string, ...args: unknown[]) => call<T>(code, args),
  };
}
export type Oracle = ReturnType<typeof createOracle>;
