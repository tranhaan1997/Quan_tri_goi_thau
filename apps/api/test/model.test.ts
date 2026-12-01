/**
 * Kiểm thử dựa trên mô hình (PLAN §10.4): chuỗi thao tác ngẫu nhiên (bộ sinh có seed của golden) áp lần lượt vào
 * oracle v8 (node:vm) và API thật (PostgreSQL) → sau mỗi bước so thành công/thất bại + nguyên văn thông báo lỗi;
 * định kỳ và cuối chuỗi so toàn bộ tập dữ liệu (bỏ qua version/updatedAt) và digest (tiến độ, P&L, pháp lý).
 * MODEL_SEEDS × MODEL_OPS điều chỉnh quy mô (CI rút gọn; hằng đêm đầy đủ).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Dataset, executionStatus, financial, legalStatus, progress, type Row } from '@goithau/shared';
import { createOracle } from '../../../packages/shared/src/golden/oracle';
import { Rng, randomOp } from '../../../packages/shared/src/golden/generator';
import { canonJson } from '../../../packages/shared/src/golden/canon';
import { closeApp, getApp, prisma, resetDb, userAgent, type TestAgent } from './helpers';

const SEEDS = Number(process.env.MODEL_SEEDS ?? 4);
const OPS = Number(process.env.MODEL_OPS ?? 70);
const TODAY = '2026-12-01';

let app: Awaited<ReturnType<typeof getApp>>;
beforeAll(async () => {
  app = await getApp();
});
afterAll(async () => {
  await closeApp();
  await prisma.$disconnect();
});

const strip = (r: Row) => {
  const { version: _v, updatedAt: _u, updatedBy: _b, ...rest } = r;
  return rest;
};
/** Thông điệp riêng của API cho thao tác mà v8 chỉ ẩn nút (không có thông điệp) — quy về cùng một khóa. */
const sameError = (a: string, b: string) => a === b || (/không xóa/i.test(a) && /không xóa/i.test(b));

async function apiItems(ag: TestAgent): Promise<Row[]> {
  const boot = (await ag.get('/api/bootstrap')).body;
  const out: Row[] = [];
  for (const p of boot.projects) {
    const b = (await ag.get(`/api/projects/${p.id}/bundle`)).body;
    out.push(...b.rows);
  }
  return out;
}

async function applyApi(ag: TestAgent, op: string, args: any[], items: Row[]): Promise<{ ok: boolean; error?: string; ids: string[] }> {
  const ver = (id: string) => items.find((r) => r.id === id)?.version;
  let res;
  switch (op) {
    case 'project':
      res = args[1] ? await ag.put(`/api/projects/${args[1]}`, { fields: args[0], version: ver(args[1]) }) : await ag.post('/api/projects', { fields: args[0] });
      break;
    case 'record': {
      const [type, values, existingId, projectId] = args;
      res = existingId
        ? await ag.put(`/api/projects/${projectId}/records/${type}/${existingId}`, { fields: values, version: ver(existingId) })
        : await ag.post(`/api/projects/${projectId}/records/${type}`, { fields: values });
      break;
    }
    case 'advance':
      res = await ag.post(`/api/projects/${args[0]}/advance`, {});
      break;
    case 'remove': {
      const row = items.find((r) => r.id === args[0])!;
      res = row.type === 'project' ? await ag.del(`/api/projects/${row.id}`, {}) : await ag.del(`/api/projects/${row.project}/records/${row.type}/${row.id}`, { version: row.version });
      break;
    }
    case 'seedDepartments':
      res = await ag.post(`/api/projects/${args[0]}/seed/departments`, {});
      break;
    case 'seedRaci':
      res = await ag.post(`/api/projects/${args[0]}/seed/raci`, {});
      break;
    case 'diagram':
      res = await ag.post(`/api/projects/${args[0]}/diagrams/${encodeURIComponent(args[1])}/${args[2] === 'template' ? 'template' : 'from-existing'}`, {});
      break;
    case 'moveNode': {
      const node = items.find((r) => r.id === args[0])!;
      res = await ag.patch(`/api/projects/${node.project}/diagram-nodes/${node.id}/position`, { x: args[1], y: args[2], version: node.version });
      break;
    }
    case 'importCatalog':
      res = await ag.post(`/api/projects/${args[1]}/import/${args[0]}`, { rows: args[2] });
      break;
    default:
      throw new Error(op);
  }
  if (res.status >= 300) return { ok: false, error: res.body.message, ids: [] };
  // ID theo thứ tự sinh: gói → bản ghi (theo thứ tự trong patch: nút sơ đồ trước đường nối như v8)
  const patch = res.body.recordPatch ?? {};
  const ids: string[] = [];
  if (op === 'project' && !args[1]) ids.push(res.body.id);
  const order = ['diagramNode', 'diagramEdge'];
  const types = Object.keys(patch.rows ?? {}).sort((a, b) => (order.indexOf(a) + 1 || 9) - (order.indexOf(b) + 1 || 9));
  for (const t of types) for (const r of patch.rows[t].upsert) if (!items.some((i) => i.id === r.id)) ids.push(r.id);
  return { ok: true, ids };
}

describe('kiểm thử dựa trên mô hình: oracle v8 ↔ API thật', () => {
  for (let seed = 1; seed <= SEEDS; seed++) {
    it(`seed ${seed}: ${OPS} thao tác, 0 sai khác`, async () => {
      await resetDb();
      const { ag } = await userAgent(app, { email: `model${seed}@test.local`, admin: true, canCreate: true });
      const oracle = createOracle(TODAY);
      oracle.setData([]);
      const rng = new Rng(seed * 7919);
      let items: Row[] = [];
      let successes = 0;
      for (let step = 0; step < OPS; step++) {
        const ds = new Dataset(oracle.items(), TODAY);
        const op = randomOp(rng, ds);
        const api = await applyApi(ag, op.op, op.args as any[], items);
        oracle.queueIds(api.ids);
        const o = oracle.op(op.op, ...op.args);
        const ctx = `seed ${seed} bước ${step} ${op.op} ${JSON.stringify(op.args).slice(0, 300)}`;
        expect(api.ok, `${ctx}\n api: ${api.error}\n oracle: ${o.ok ? 'ok' : o.error}`).toBe(o.ok);
        if (!o.ok && !api.ok) expect(sameError(api.error!, o.error), ctx).toBe(true);
        if (api.ok) successes++;
        items = await apiItems(ag);
        if (step % 10 === 9 || step === OPS - 1) {
          const sort = (list: Row[]) => [...list].sort((a, b) => (a.id < b.id ? -1 : 1)).map((r) => canonJson(strip(r)));
          const a = sort(items), b = sort(oracle.items());
          const diff = a
            .map((x, i) => (x === b[i] ? '' : `\n api    ${x}\n oracle ${b[i]}`))
            .filter(Boolean)
            .slice(0, 2)
            .join('\n');
          expect(diff, ctx + ' — tập dữ liệu').toBe('');
        }
      }
      // digest của API == hàm v8 trên cùng dữ liệu
      const oitems = oracle.items();
      const ods = new Dataset(oitems, TODAY);
      for (const p of ods.projects()) {
        const d = (await ag.get(`/api/projects/${p.id}/digest`)).body.digest;
        expect(canonJson(d.progress)).toBe(canonJson(oracle.fn('progress', p).ok ? (oracle.expr('progress(lookup(__args[0]))', p.id) as any).value : null));
        expect(canonJson(d.financial)).toBe(canonJson((oracle.expr('financial(lookup(__args[0]))', p.id) as any).value));
        expect(d.legal).toEqual((oracle.expr('legalStatus(lookup(__args[0]))', p.id) as any).value);
        expect(d.execution).toEqual((oracle.expr('executionStatus(lookup(__args[0]))', p.id) as any).value);
        // và hàm shared cho cùng kết quả
        expect(d.progress).toEqual(progress(ods, p));
        expect(d.financial).toEqual(financial(ods, p));
        expect(d.legal).toEqual(legalStatus(ods, p));
        expect(d.execution).toEqual(executionStatus(ods, p));
      }
      expect(successes).toBeGreaterThan(OPS * 0.3);
    });
  }
});
