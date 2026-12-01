/**
 * Nạp tệp JSON định dạng v8 ({version:1, items, history, showDemo}) vào PostgreSQL (PLAN §9.2, §9.4):
 *  1. kiểm tra bằng `parseBackup` THẬT của v8 (chạy trong node:vm) — không hợp lệ → dừng với thông điệp v8;
 *  2. ánh xạ ID v8 → UUID (giữ nguyên nếu đã là UUID; ngược lại UUID tất định từ sha1 của ID);
 *  3. theo từng gói: bất biến toàn gói (`validateProjectItems` của shared) → ghi bằng chính mã của API
 *     (DomainService.insertRows + row-mapper), data_version = 1; gói có mã đã tồn tại → bỏ qua (báo cáo);
 *  4. nhật ký v8 (history) → audit_logs (không có người thực hiện);
 *  5. in báo cáo đối soát (số gói / số bản ghi theo loại).
 * Chạy: pnpm fixtures:load docs/fixtures/dao-tao-v8.json   (DATABASE_URL trỏ CSDL đích)
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../apps/api/src/common/prisma.service';
import { DomainService } from '../../apps/api/src/common/domain';
import { createOracle } from '../../packages/shared/src/golden/oracle';
import { fieldsOf, normalized, registers, validateProjectItems, type Row } from '../../packages/shared/src/index';

export interface V8Backup {
  version: number;
  items: Row[];
  history: { at: string; project: string; code: string; action: string; detail: string }[];
  showDemo?: boolean;
}

export interface LoadReport {
  projects: number;
  skipped: { id: string; code: string; title: string; reason: string }[];
  records: Record<string, number>;
  history: number;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** UUID tất định (dạng v5) từ chuỗi ID v8. */
export function uuidFromId(id: string): string {
  if (UUID_RE.test(id)) return id.toLowerCase();
  const h = createHash('sha1').update('goithau-v8:' + id).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${((parseInt(h[16]!, 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** Kiểm tra bằng parseBackup thật của v8; trả về tập đã chuẩn hóa theo v8. */
export function validateWithV8(data: unknown, today = '2026-12-01'): V8Backup {
  const oracle = createOracle(today);
  const r = oracle.expr<V8Backup>('parseBackup(__args[0])', data);
  if (!r.ok) throw new Error('Tệp không hợp lệ theo v8 (parseBackup): ' + r.error);
  return r.value;
}

/** Đổi mọi ID và tham chiếu sang UUID. */
export function remapIds(items: Row[]): Row[] {
  return items.map((row) => {
    const out: Row = { ...row, id: uuidFromId(row.id) };
    if (row.project) out.project = uuidFromId(row.project);
    for (const f of fieldsOf(row.type)) if (f.type === 'ref' && row[f.key]) out[f.key] = uuidFromId(row[f.key]);
    return out;
  });
}

export async function loadV8Backup(prisma: PrismaService, data: unknown, opts: { today?: string; log?: (s: string) => void } = {}): Promise<LoadReport> {
  const log = opts.log ?? (() => undefined);
  const parsed = validateWithV8(data, opts.today);
  const items = remapIds(parsed.items);
  const domain = new DomainService(prisma);
  const report: LoadReport = { projects: 0, skipped: [], records: {}, history: 0 };
  const projects = items.filter((r) => r.type === 'project');
  const loaded = new Map<string, string>(); // id v8 (uuid) → code
  for (const p of projects) {
    const scope = [p, ...items.filter((r) => r.project === p.id)];
    if (await prisma.bidPackage.findUnique({ where: { id: p.id } })) {
      report.skipped.push({ id: p.id, code: p.code ?? '', title: p.title, reason: 'ID gói đã có trong CSDL' });
      continue;
    }
    if (p.code && (await prisma.bidPackage.findFirst({ where: { codeNorm: normalized(p.code), deletedAt: null } }))) {
      report.skipped.push({ id: p.id, code: p.code, title: p.title, reason: 'Mã gói thầu đã tồn tại' });
      continue;
    }
    const normalizedScope = validateProjectItems(scope);
    await prisma.$transaction(
      async (tx) => {
        await domain.insertRows(tx, normalizedScope, null);
        await tx.bidPackage.update({ where: { id: p.id }, data: { dataVersion: 1 } });
      },
      { timeout: 120_000 },
    );
    loaded.set(p.id, p.code ?? '');
    report.projects++;
    for (const r of normalizedScope) if (r.type !== 'project') report.records[r.type] = (report.records[r.type] ?? 0) + 1;
    log(`  ✓ ${p.code ?? '(không mã)'} · ${p.title} — ${normalizedScope.length - 1} bản ghi`);
  }
  // Nhật ký v8 của các gói đã nạp
  const history = parsed.history.filter((h) => loaded.has(uuidFromId(h.project)));
  for (const h of history) {
    const projectId = uuidFromId(h.project);
    await prisma.auditLog.create({
      data: {
        at: new Date(h.at),
        projectId,
        projectCode: h.code,
        action: h.action.slice(0, 300),
        detail: h.detail.slice(0, 10000),
        searchNorm: normalized([h.code, h.action, h.detail].join(' ')),
      },
    });
  }
  report.history = history.length;
  return report;
}

export function formatReport(r: LoadReport): string {
  const lines = [`Đã nạp ${r.projects} gói thầu, ${Object.values(r.records).reduce((a, b) => a + b, 0)} bản ghi nghiệp vụ, ${r.history} dòng nhật ký.`];
  for (const [type, n] of Object.entries(r.records).sort()) lines.push(`  ${registers[type]?.label ?? type}: ${n}`);
  if (r.skipped.length) {
    lines.push(`Bỏ qua ${r.skipped.length} gói:`);
    for (const s of r.skipped) lines.push(`  - ${s.code || '(không mã)'} · ${s.title}: ${s.reason}`);
  }
  return lines.join('\n');
}

async function main() {
  const arg = process.argv[2];
  if (!arg) {
    console.error('Cách dùng: pnpm fixtures:load <tệp JSON định dạng v8>');
    process.exit(2);
  }
  if (!process.env.DATABASE_URL) {
    console.error('Thiếu DATABASE_URL.');
    process.exit(2);
  }
  const file = path.resolve(process.env.INIT_CWD ?? process.cwd(), arg);
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const prisma = new PrismaService();
  try {
    console.log(`Nạp ${file}`);
    const report = await loadV8Backup(prisma, data, { today: process.env.APP_TODAY || undefined, log: (s) => console.log(s) });
    console.log(formatReport(report));
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module)
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
