/**
 * Snapshot schema CSDL (PLAN §4.3, §10.1): information_schema của CSDL test == registry (tên cột, kiểu, độ dài, NULL,
 * CHECK danh sách). Bộ dữ liệu đào tạo (PLAN §9.2) nạp được qua tools/v8-fixtures/load.ts và digest của API khớp v8.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ALL_TYPES, CODE_UNIQUE_TYPES, GENERATED_TITLE_TYPES, TABLES, columnName, fieldsOf, isLegacy, type FieldDef } from '@goithau/shared';
import { closeApp, getApp, prisma, resetDb, userAgent } from './helpers';
import { loadV8Backup, formatReport } from '../../../tools/v8-fixtures/load';
import { createOracle } from '../../../packages/shared/src/golden/oracle';
import type { PrismaService } from '../src/common/prisma.service';

interface Col {
  table_name: string;
  column_name: string;
  data_type: string;
  character_maximum_length: number | null;
  numeric_precision: number | null;
  numeric_scale: number | null;
  is_nullable: 'YES' | 'NO';
}

const FIXTURE = path.resolve(__dirname, '../../../docs/fixtures/dao-tao-v8.json');

function expected(type: string, f: FieldDef) {
  const isPhaseNumber = type === 'phases' && f.key === 'number';
  switch (f.type) {
    case 'text':
    case 'url':
      return { data_type: 'character varying', len: 1000, nullable: !f.required };
    case 'suggest':
      return { data_type: 'character varying', len: isPhaseNumber ? 4 : 1000, nullable: !f.required };
    case 'textarea':
      return { data_type: 'character varying', len: 8000, nullable: !f.required };
    case 'select':
      return { data_type: 'character varying', len: 200, nullable: !f.required };
    case 'date':
      return { data_type: 'date', nullable: !f.required };
    case 'ref':
      return { data_type: 'uuid', nullable: !f.required };
    case 'money':
    case 'signed':
      return { data_type: 'numeric', precision: 18, scale: 0, nullable: false };
    case 'moneyOptional':
      return { data_type: 'numeric', precision: 18, scale: 0, nullable: true };
    case 'quantity':
      return { data_type: 'numeric', precision: null, scale: null, nullable: false };
    default:
      throw new Error('Kiểu chưa hỗ trợ ' + f.type);
  }
}

let app: Awaited<ReturnType<typeof getApp>>;
beforeAll(async () => {
  app = await getApp();
});
afterAll(async () => {
  await closeApp();
  await prisma.$disconnect();
});

describe('information_schema == registry', () => {
  it('mọi bảng/cột nghiệp vụ đúng kiểu, độ dài, NULL; không có cột cho trường cũ', async () => {
    const cols = await prisma.$queryRaw<Col[]>`
      SELECT table_name, column_name, data_type, character_maximum_length, numeric_precision, numeric_scale, is_nullable
      FROM information_schema.columns WHERE table_schema = 'public'`;
    const byTable = new Map<string, Map<string, Col>>();
    for (const c of cols) {
      if (!byTable.has(c.table_name)) byTable.set(c.table_name, new Map());
      byTable.get(c.table_name)!.set(c.column_name, c);
    }
    let checked = 0;
    for (const type of ALL_TYPES) {
      const table = TABLES[type]!.table;
      const t = byTable.get(table);
      expect(t, table).toBeDefined();
      for (const f of fieldsOf(type)) {
        const name = columnName(f.key, f.type);
        if (isLegacy(type, f.key) || f.type === 'percent') {
          expect(t!.has(name), `${table}.${name} là trường cũ — không được có cột`).toBe(false);
          continue;
        }
        const c = t!.get(name);
        expect(c, `${table}.${name}`).toBeDefined();
        const e = expected(type, f);
        expect(c!.data_type, `${table}.${name} kiểu`).toBe(e.data_type);
        if ('len' in e) expect(Number(c!.character_maximum_length), `${table}.${name} độ dài`).toBe(e.len);
        if ('precision' in e) {
          expect(c!.numeric_precision === null ? null : Number(c!.numeric_precision), `${table}.${name} precision`).toBe(e.precision);
          expect(c!.numeric_scale === null ? null : Number(c!.numeric_scale), `${table}.${name} scale`).toBe(e.scale);
        }
        expect(c!.is_nullable === 'YES', `${table}.${name} NULL`).toBe(e.nullable);
        checked++;
      }
      // cột chung
      expect(t!.get('id')?.data_type).toBe('uuid');
      expect(t!.get('version')?.is_nullable).toBe('NO');
      for (const k of ['created_at', 'created_by', 'updated_at', 'updated_by']) expect(t!.has(k), `${table}.${k}`).toBe(true);
      if (type !== 'project') expect(t!.get('project_id')?.is_nullable, `${table}.project_id`).toBe('NO');
      if (CODE_UNIQUE_TYPES.includes(type) || type === 'project') expect(t!.has('code_norm'), `${table}.code_norm`).toBe(true);
      if (GENERATED_TITLE_TYPES.includes(type)) expect(t!.get('title')?.data_type).toBe('character varying');
      if (type === 'project' || type === 'gates') expect(t!.get('stage')?.data_type).toBe('smallint');
    }
    expect(checked).toBeGreaterThan(300);
  });

  it('mỗi trường chọn có CHECK danh sách; mỗi tham chiếu có trigger cùng gói', async () => {
    const checks = new Set(
      (await prisma.$queryRaw<{ conname: string }[]>`SELECT conname FROM pg_constraint WHERE contype = 'c'`).map((r) => r.conname),
    );
    const triggers = new Set((await prisma.$queryRaw<{ tgname: string }[]>`SELECT tgname FROM pg_trigger WHERE NOT tgisinternal`).map((r) => r.tgname));
    let selects = 0;
    for (const type of ALL_TYPES) {
      const table = TABLES[type]!.table;
      for (const f of fieldsOf(type)) {
        if (isLegacy(type, f.key)) continue;
        if (f.type === 'select') {
          const name = `${table}_${columnName(f.key, f.type)}_list_chk`.slice(0, 63);
          expect(checks.has(name), name).toBe(true);
          selects++;
        }
      }
      if (fieldsOf(type).some((f) => f.type === 'ref' && !isLegacy(type, f.key))) expect(triggers.has(`trg_${table}_refs`), table).toBe(true);
    }
    // 62 trường chọn của v8 trừ `tasks.status` (trường cũ, không tạo cột — §13 #6)
    expect(selects).toBe(61);
  });
});

describe('bộ dữ liệu đào tạo docs/fixtures/dao-tao-v8.json', () => {
  it('qua parseBackup của v8, nạp đủ vào CSDL; digest của API == v8 (hôm nay 2026-12-01)', async () => {
    await resetDb();
    const data = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
    const report = await loadV8Backup(prisma as unknown as PrismaService, data, { today: '2026-12-01' });
    expect(report.skipped, formatReport(report)).toEqual([]);
    expect(report.projects).toBe(5);
    const total = Object.values(report.records).reduce((a, b) => a + b, 0);
    expect(total).toBe(data.items.length - 5);
    expect(report.history).toBe(data.history.length);
    // nạp lần 2: bỏ qua toàn bộ (không trùng)
    const again = await loadV8Backup(prisma as unknown as PrismaService, data);
    expect(again.projects).toBe(0);
    expect(again.skipped).toHaveLength(5);

    const { ag } = await userAgent(app, { email: 'fixture-admin@test.local', admin: true });
    const oracle = createOracle('2026-12-01');
    oracle.setData(data.items);
    const ev = (code: string, id: string) => (oracle.expr(code, id) as { ok: true; value: unknown }).value;
    for (const p of data.items.filter((r: { type: string }) => r.type === 'project')) {
      const b = (await ag.get(`/api/projects/${p.id}/bundle`)).body;
      expect(b.rows.length, p.code).toBe(data.items.filter((r: { id: string; project?: string }) => r.id === p.id || r.project === p.id).length);
      expect(b.dataVersion).toBe(1);
      expect(b.digest.progress, p.code).toEqual(ev('progress(lookup(__args[0]))', p.id));
      expect(b.digest.financial, p.code).toEqual(ev('financial(lookup(__args[0]))', p.id));
      expect(b.digest.legal, p.code).toEqual(ev('legalStatus(lookup(__args[0]))', p.id));
      expect(b.digest.execution, p.code).toEqual(ev('executionStatus(lookup(__args[0]))', p.id));
    }
    const audit = (await ag.get('/api/audit')).body;
    expect(audit.total).toBe(data.history.length);
  });
});
