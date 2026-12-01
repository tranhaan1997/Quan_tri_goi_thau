/**
 * Golden (PLAN §10.2–10.4): chuỗi thao tác ngẫu nhiên có seed áp lần lượt vào oracle v8 (node:vm) và vào hàm TS
 * của packages/shared → so từng bước (thành công/thất bại, nguyên văn thông báo lỗi) và toàn bộ tập dữ liệu;
 * cuối chuỗi so mọi công thức (overdue, progress, financial, tiến độ, pháp lý, nguồn lực, lọc/sắp xếp, cảnh báo…).
 */
import { describe, expect, it } from 'vitest';
import { createOracle, type Oracle } from './oracle';
import { createEngine } from './engine';
import { Rng, randomOp, uuidFor } from './generator';
import { canon, canonJson } from './canon';
import { Dataset } from '../dataset';
import { overdue, progress, financial } from '../calc';
import { executionStatus, phaseStats, resourceData, taskLabel, taskStats, taskTimelineRows, weightShare } from '../progress';
import { approval, bidRecord, legalStatus } from '../bid';
import { assertDeletable } from '../rules';
import { formNote } from '../forms';
import { matches, sortRegister, dashboardAlerts, topAlerts, syncedIssues, pnlRow } from '../dashboard';
import { raciAllocations } from '../raci';
import { registers, type Row } from '../registry';
import { shiftDay } from '../datetime';
import { vnd, tvnd } from '../format';

const SETS = Number(process.env.GOLDEN_SETS ?? 2000);
const OPS = Number(process.env.GOLDEN_OPS ?? 60);
const BASE_TODAY = '2026-12-01';

interface Mismatch {
  seed: number;
  step: number;
  what: string;
  oracle: unknown;
  ts: unknown;
}

function runSet(oracle: Oracle, seed: number, ops: number): { items: Row[]; mismatches: Mismatch[]; successes: number } {
  const rng = new Rng(seed);
  const today = shiftDay(BASE_TODAY, rng.int(7) - 3);
  oracle.setToday(today);
  oracle.setData([]);
  const engine = createEngine(today);
  const mismatches: Mismatch[] = [];
  let idBase = seed * 100000;
  let successes = 0;
  for (let step = 0; step < ops; step++) {
    const op = randomOp(rng, new Dataset(engine.items(), today));
    const ids = Array.from({ length: 120 }, (_, i) => uuidFor(idBase + i));
    idBase += 120;
    oracle.queueIds(ids);
    engine.queueIds(ids);
    const o = oracle.op(op.op, ...op.args);
    const t = (engine as any)[op.op](...op.args);
    if (o.ok !== t.ok || (!o.ok && !t.ok && o.error !== t.error)) {
      mismatches.push({ seed, step, what: op.op + ' ' + JSON.stringify(op.args).slice(0, 400), oracle: o, ts: t });
      break;
    }
    if (o.ok) successes++;
    const oi = canonJson(oracle.items());
    const ti = canonJson(engine.items());
    if (oi !== ti) {
      mismatches.push({ seed, step, what: 'items sau ' + op.op, oracle: 'xem ts', ts: diffItems(oracle.items(), engine.items()) });
      break;
    }
  }
  return { items: engine.items(), mismatches, successes };
}

function diffItems(a: Row[], b: Row[]) {
  const out: string[] = [];
  if (a.length !== b.length) out.push(`độ dài ${a.length} ≠ ${b.length}`);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = canonJson(a[i]),
      y = canonJson(b[i]);
    if (x !== y) {
      out.push(`#${i}\n oracle ${x}\n ts     ${y}`);
      if (out.length > 3) break;
    }
  }
  return out.join('\n');
}

/** So mọi công thức trên tập dữ liệu cuối (với vài "hôm nay" khác nhau). */
function compareCalcs(oracle: Oracle, items: Row[], seed: number): Mismatch[] {
  const out: Mismatch[] = [];
  const check = (what: string, o: unknown, t: unknown) => {
    if (canonJson(o) !== canonJson(t)) out.push({ seed, step: -1, what, oracle: o, ts: t });
  };
  oracle.setData(items);
  for (const offset of [0, -1, 1, 15]) {
    const today = shiftDay(BASE_TODAY, offset);
    oracle.setToday(today);
    const ds = new Dataset(items, today);
    const ev = (code: string, ...args: unknown[]) => {
      const r = oracle.expr(code, ...args);
      return r.ok ? r.value : { error: r.error };
    };
    for (const p of ds.projects()) {
      check(`progress ${p.id}`, ev('progress(lookup(__args[0]))', p.id), progress(ds, p));
      check(`financial ${p.id}`, ev('financial(lookup(__args[0]))', p.id), financial(ds, p));
      check(`executionStatus ${p.id}`, ev('executionStatus(lookup(__args[0]))', p.id), executionStatus(ds, p));
      check(`legalStatus ${p.id}`, ev('legalStatus(lookup(__args[0]))', p.id), legalStatus(ds, p));
      check(`bidRecord ${p.id}`, ev('bidRecord(lookup(__args[0]))?.id ?? null', p.id), bidRecord(ds, p)?.id ?? null);
      check(`overdue project ${p.id}`, ev('overdue(lookup(__args[0]))', p.id), overdue(ds, p));
      check(`pnl ${p.id}`, ev('(()=>{const f=financial(lookup(__args[0]));return [f.revised,f.revenue,f.cost,f.forecast,f.committed,f.profit,f.forecastProfit]})()', p.id), (() => {
        const r = pnlRow(ds, p);
        return [r.revised, r.revenue, r.cost, r.forecast, r.committed, r.profit, r.forecastProfit];
      })());
      const results = ds.projectRows(p.id, 'raciResult');
      check(
        `raciAllocations ${p.id}`,
        ev(`(()=>{const html=raciModule(lookup(__args[0]));const i=html.indexOf('Kiểm tra phân bổ chỉ tiêu quản trị');const part=html.slice(i);return [...part.matchAll(/<tr><td>([^<]*)<\\/td><td>([^<]*)%<\\/td><td><span class="pill ([a-z]*)">([^<]*)<\\/span>/g)].map(m=>[m[1],m[2],m[3],m[4]])})()`, p.id),
        raciAllocations(results).map((a) => [esc(a.key), vnd(a.total), a.color, esc(a.label)]),
      );
      check(
        `timeline ${p.id}`,
        ev(`taskTimelineRows(projectRows(__args[0],'tasks')).map(r=>[r.id,r.title,r.actual??null])`, p.id),
        taskTimelineRows(ds, ds.projectRows(p.id, 'tasks')).map((r) => [r.id, r.title, r.actual ?? null]),
      );
    }
    for (const r of items) {
      if (r.type === 'project') continue;
      check(`overdue ${r.type} ${r.id}`, ev('overdue(lookup(__args[0]))', r.id), overdue(ds, r));
      if (r.type === 'resources') check(`resourceData ${r.id}`, ev('resourceData(lookup(__args[0]))', r.id), resourceData(ds, r));
      if (r.type === 'phases') check(`phaseStats ${r.id}`, ev('phaseStats(lookup(__args[0]))', r.id), phaseStats(ds, r));
      if (r.type === 'tasks') {
        check(`taskStats ${r.id}`, ev('taskStats(lookup(__args[0]))', r.id), taskStats(ds, r));
        check(`taskLabel ${r.id}`, ev('taskLabel(taskStats(lookup(__args[0])))', r.id), taskLabel(taskStats(ds, r)));
        check(`weightShare ${r.id}`, ev('weightShare(lookup(__args[0]))', r.id), weightShare(ds, r));
      }
      if (r.type === 'docs' && r.kind === 'Hồ sơ thầu')
        check(`approval ${r.id}`, ev('approval(lookup(__args[0]))', r.id), (() => {
          try {
            return approval(r, today);
          } catch (e) {
            return { error: (e as Error).message };
          }
        })());
      if (['resources', 'phases', 'tasks', 'docs', 'reports'].includes(r.type)) {
        check(
          `formNote ${r.id}`,
          ev(`[...formNote(__args[1], lookup(lookup(__args[0]).project), lookup(__args[0])).matchAll(/<p class="notes">([^<]*)<\\/p>/g)].map(m=>m[1])`, r.id, r.type),
          formNote(ds, r.type, r).map(esc),
        );
      }
      check(`assertDeletable ${r.id}`, ev('(()=>{try{assertDeletable(lookup(__args[0]));return "ok"}catch(e){return e.message}})()', r.id), (() => {
        try {
          assertDeletable(ds, r);
          return 'ok';
        } catch (e) {
          return (e as Error).message;
        }
      })());
    }
    // Lọc + sắp xếp sổ (registerPage) với vài bộ lọc
    for (const type of ['docs', 'resources', 'tasks', 'coord', 'invoice', 'phases']) {
      const kinds = registers[type]!.fields.find((f) => f.key === 'kind')?.options ?? [];
      for (const filter of [{}, { status: 'overdue' }, { status: 'short' }, { query: 'cap' }, { status: 'Đang thực hiện' }, { group: kinds[0] ?? '' }, { status: 'Đã đảm bảo một phần' }]) {
        const v = { query: '', status: '', group: '', ...filter };
        check(
          `registerPage ${type} ${JSON.stringify(filter)}`,
          ev(
            `(()=>{view={...view,...__args[1]};return activeItems().filter(row=>row.type===__args[0] && (!view.scope||row.project===view.scope) && matches(row)).sort((a,b)=>Number(overdue(b))-Number(overdue(a))||String(a.due||'9999').localeCompare(b.due||'9999')).map(r=>r.id)})()`,
            type,
            v,
          ),
          sortRegister(ds, items.filter((r) => r.type === type && matches(ds, r, v))).map((r) => r.id),
        );
      }
    }
    // Tổng quan: thứ tự 5 cảnh báo + KPI (trích từ HTML của dashboard())
    const keys = new Set(ds.projects().map((p) => p.id));
    const alerts = dashboardAlerts(ds, keys);
    check(
      'dashboard alerts',
      ev(`(()=>{view={...view,scope:''};return [...dashboard().matchAll(/class="alert" data-act="inspect" data-id="([^"]*)"/g)].map(m=>m[1])})()`),
      topAlerts(ds, alerts).map((r) => r.id),
    );
    check(
      'dashboard kpis',
      ev(`[...dashboard().matchAll(/<article class="kpi">.*?<strong>([^<]*)<\\/strong><small>([^<]*)<\\/small>/g)].map(m=>[m[1],m[2]])`),
      (() => {
        const ps = ds.projects();
        const totals = ps.map((p) => financial(ds, p));
        const s = (k: keyof ReturnType<typeof financial>) => totals.reduce((a, t) => a + (t[k] as number), 0);
        return [
          [String(ps.filter((p) => p.stage < 6).length), ps.length + ' gói trong danh mục'],
          [tvnd(s('revised')), 'Trước VAT, gồm phát sinh đã duyệt'],
          [String(alerts.length), alerts.filter((r) => overdue(ds, r)).length + ' mục quá hạn'],
          [tvnd(s('receivable')), tvnd(s('late')) + ' quá hạn ngoài giữ lại'],
        ].map(([a, b]) => [esc(a), esc(b)]);
      })(),
    );
    check(
      'synced issues',
      ev(`(()=>{view={...view,scope:'',query:'',group:''};const h=issuesModule();const i=h.indexOf('Vướng mắc đồng bộ từ các phân hệ');return [...h.slice(i).matchAll(/data-act="inspect" data-id="([^"]*)"/g)].map(m=>m[1])})()`),
      syncedIssues(ds, keys).map((r) => r.id),
    );
  }
  return out;
}

const esc = (value: unknown) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

describe('golden: thao tác ghi + công thức so với v8', () => {
  it(`${SETS} tập ngẫu nhiên × ${OPS} thao tác: 0 sai khác`, () => {
    const oracle = createOracle(BASE_TODAY);
    const all: Mismatch[] = [];
    let successes = 0;
    let rows = 0;
    for (let seed = 1; seed <= SETS && all.length < 5; seed++) {
      const set = runSet(oracle, seed, OPS);
      all.push(...set.mismatches);
      successes += set.successes;
      rows += set.items.length;
      if (!set.mismatches.length && (seed <= 50 || seed % 10 === 0)) all.push(...compareCalcs(oracle, set.items, seed).slice(0, 3));
    }
    if (all.length) console.error(JSON.stringify(all.slice(0, 5), null, 2));
    expect(all).toEqual([]);
    // tập dữ liệu phải đủ phong phú (không phải toàn thao tác thất bại)
    expect(successes).toBeGreaterThan(SETS * OPS * 0.25);
    expect(rows).toBeGreaterThan(SETS * 10);
  });
});
