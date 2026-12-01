/**
 * Sinh mã từ registry (schema-v8.json + overrides.ts) — PLAN §4.3:
 *   • apps/api/prisma/schema.prisma        khối // <generated:domain> … // </generated:domain> (31 model) + quan hệ ngược của User
 *   • apps/api/prisma/sql/checks.sql       CHECK danh sách + miền số + liên trường + chỉ mục bổ sung
 *   • apps/api/prisma/sql/triggers.sql     trigger "tham chiếu cùng gói"
 *   • packages/shared/src/registry/generated/{types,zod,mappers,options}.ts
 * Chạy: pnpm codegen   (CI: pnpm codegen && git diff --exit-code)
 */
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALL_TYPES,
  CODE_UNIQUE_TYPES,
  CROSS_CHECKS,
  GENERATED_TITLE_TYPES,
  POSITIVE_FIELDS,
  RANGE_FIELDS,
  TABLES,
  UNIQUE_INDEXES,
  columnName,
  fieldsOf,
  isLegacy,
  type FieldDef,
} from '../../packages/shared/src/registry';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const out = (rel: string) => path.join(root, rel);
const write = (rel: string, text: string) => {
  fs.mkdirSync(path.dirname(out(rel)), { recursive: true });
  fs.writeFileSync(out(rel), text.replace(/\r\n/g, '\n'));
};
const HEADER = '// SINH TỰ ĐỘNG bởi tools/codegen từ registry (schema-v8.json + overrides.ts). KHÔNG sửa tay — chạy `pnpm codegen`.\n';
const SQL_HEADER = '-- SINH TỰ ĐỘNG bởi tools/codegen từ registry. KHÔNG sửa tay — chạy `pnpm codegen`.\n';

/** Trường được lưu thành cột (bỏ trường cũ §13 #6 và kiểu percent). */
const stored = (type: string): FieldDef[] => fieldsOf(type).filter((f) => !isLegacy(type, f.key) && f.type !== 'percent');
const target = (f: FieldDef) => (f.source === 'team' || f.source === 'supervisor' ? 'people' : f.source!);
const q = (s: string) => "'" + s.replaceAll("'", "''") + "'";
const isPhaseNumber = (type: string, f: FieldDef) => type === 'phases' && f.key === 'number';

type ColKind = 'text' | 'date' | 'money' | 'moneyOptional' | 'signed' | 'quantity' | 'ref';
const colKind = (f: FieldDef): ColKind =>
  f.type === 'date'
    ? 'date'
    : f.type === 'money'
      ? 'money'
      : f.type === 'moneyOptional'
        ? 'moneyOptional'
        : f.type === 'signed'
          ? 'signed'
          : f.type === 'quantity'
            ? 'quantity'
            : f.type === 'ref'
              ? 'ref'
              : 'text';

function prismaField(type: string, f: FieldDef): string {
  const col = columnName(f.key, f.type);
  const map = col !== f.key ? ` @map("${col}")` : '';
  const opt = f.required ? '' : '?';
  switch (f.type) {
    case 'text':
    case 'url':
      return `${f.key} String${opt} @db.VarChar(1000)${map}`;
    case 'suggest':
      return `${f.key} String${opt} @db.VarChar(${isPhaseNumber(type, f) ? 4 : 1000})${map}`;
    case 'textarea':
      return `${f.key} String${opt} @db.VarChar(8000)${map}`;
    case 'select':
      return `${f.key} String${opt} @db.VarChar(200)${map}`;
    case 'date':
      return `${f.key} DateTime${opt} @db.Date${map}`;
    case 'ref':
      return `${f.key} String${opt} @db.Uuid${map}`;
    case 'money':
    case 'signed':
      return `${f.key} Decimal @default(0) @db.Decimal(18, 0)${map}`;
    case 'moneyOptional':
      return `${f.key} Decimal? @db.Decimal(18, 0)${map}`;
    case 'quantity':
      // numeric không giới hạn + ghi bằng chuỗi số JS ngắn nhất → đọc lại đúng từng bit (Prisma làm tròn sai khi ghi Float)
      return `${f.key} Decimal @default(0) @db.Decimal${map}`;
    default:
      throw new Error('Kiểu chưa hỗ trợ: ' + f.type);
  }
}

function genPrisma() {
  const back = new Map<string, string[]>(); // model → back relation lines
  const addBack = (model: string, line: string) => back.set(model, [...(back.get(model) ?? []), line]);
  const userBack: string[] = [];
  const models: string[] = [];
  // quan hệ ngược từ bảng hệ thống (viết tay) tới gói
  addBack('BidPackage', 'assignments UserProjectRole[] @relation("assignment_project")');
  addBack('BidPackage', 'files FileRecord[] @relation("file_project")');
  addBack('BidPackage', 'digest ProjectDigest? @relation("digest_project")');
  for (const type of ALL_TYPES) {
    const t = TABLES[type]!;
    const lines: string[] = [];
    lines.push(`id String @id @db.Uuid`);
    if (type !== 'project') lines.push(`projectId String @map("project_id") @db.Uuid`);
    for (const f of stored(type)) lines.push(prismaField(type, f));
    if (GENERATED_TITLE_TYPES.includes(type)) lines.push(`title String? @db.VarChar(1000)`);
    if (type === 'project') {
      lines.push(`stage Int @default(0) @db.SmallInt`);
      lines.push(`codeNorm String? @map("code_norm") @db.VarChar(1000)`);
      lines.push(`dataVersion BigInt @default(0) @map("data_version")`);
      lines.push(`deletedAt DateTime? @map("deleted_at") @db.Timestamptz(6)`);
      lines.push(`deletedBy String? @map("deleted_by") @db.Uuid`);
    }
    if (type === 'gates') lines.push(`stage Int @default(0) @db.SmallInt`);
    if (CODE_UNIQUE_TYPES.includes(type)) lines.push(`codeNorm String? @map("code_norm") @db.VarChar(1000)`);
    lines.push(`createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz(6)`);
    lines.push(`createdBy String? @map("created_by") @db.Uuid`);
    lines.push(`updatedAt DateTime @default(now()) @map("updated_at") @db.Timestamptz(6)`);
    lines.push(`updatedBy String? @map("updated_by") @db.Uuid`);
    lines.push(`version Int @default(1)`);
    // quan hệ
    if (type !== 'project') {
      lines.push(`bidPackage BidPackage @relation("${t.model}_project", fields: [projectId], references: [id], onDelete: Cascade)`);
      addBack('BidPackage', `${t.model[0]!.toLowerCase() + t.model.slice(1)}Rows ${t.model}[] @relation("${t.model}_project")`);
    }
    for (const who of ['createdBy', 'updatedBy']) {
      const rel = `${t.model}_${who}`;
      lines.push(`${who}User User? @relation("${rel}", fields: [${who}], references: [id], onDelete: NoAction, onUpdate: NoAction)`);
      userBack.push(`${rel} ${t.model}[] @relation("${rel}")`);
    }
    if (type === 'project') {
      lines.push(`deletedByUser User? @relation("BidPackage_deletedBy", fields: [deletedBy], references: [id], onDelete: NoAction, onUpdate: NoAction)`);
      userBack.push(`BidPackage_deletedBy BidPackage[] @relation("BidPackage_deletedBy")`);
    }
    for (const f of stored(type).filter((x) => x.type === 'ref')) {
      const tm = TABLES[target(f)]!.model;
      const rel = `${t.model}_${f.key}`;
      lines.push(`${f.key}Rel ${tm}${f.required ? '' : '?'} @relation("${rel}", fields: [${f.key}], references: [id], onDelete: NoAction, onUpdate: NoAction)`);
      addBack(tm, `${rel} ${t.model}[] @relation("${rel}")`);
    }
    const idx: string[] = [];
    if (type !== 'project') idx.push(`@@index([projectId])`);
    for (const f of stored(type).filter((x) => x.type === 'ref')) idx.push(`@@index([${f.key}])`);
    if (CODE_UNIQUE_TYPES.includes(type)) idx.push(`@@unique([projectId, codeNorm])`);
    if (type === 'phases') idx.push(`@@unique([parentId, number])`);
    if (type === 'reports') idx.push(`@@unique([parentId, date])`);
    if (type === 'project') idx.push(`@@index([deletedAt])`);
    models.push({ type, model: t.model, table: t.table, lines, idx } as never);
  }
  const blocks = (models as unknown as { type: string; model: string; table: string; lines: string[]; idx: string[] }[]).map((m) => {
    const all = [...m.lines, ...(back.get(m.model) ?? []), '', ...m.idx, `@@map("${m.table}")`];
    return `/// ${m.type} — ${TABLES[m.type] ? fieldsOf(m.type).length : 0} trường v8\nmodel ${m.model} {\n${all.map((l) => (l ? '  ' + l : '')).join('\n')}\n}`;
  });
  const file = out('apps/api/prisma/schema.prisma');
  let schema = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const domain = `// <generated:domain>\n// SINH TỰ ĐỘNG bởi tools/codegen — KHÔNG sửa tay.\n\n${blocks.join('\n\n')}\n// </generated:domain>`;
  schema = schema.replace(/^\/\/ <generated:domain>$[\s\S]*?^\/\/ <\/generated:domain>$/m, domain);
  const users = `// <generated:user-relations>\n${userBack.map((l) => '  ' + l).join('\n')}\n  // </generated:user-relations>`;
  schema = schema.replace(/^  \/\/ <generated:user-relations>$[\s\S]*?^  \/\/ <\/generated:user-relations>$/m, '  ' + users);
  fs.writeFileSync(file, schema);
}

function genSql() {
  const checks: string[] = [SQL_HEADER, '-- Áp dụng trong migration (PLAN §5.4a–d). Mọi câu lệnh idempotent (DROP … IF EXISTS trước khi tạo).\n'];
  const add = (table: string, name: string, sql: string) => {
    const cname = `${table}_${name}_chk`.slice(0, 63);
    checks.push(`ALTER TABLE "${table}" DROP CONSTRAINT IF EXISTS "${cname}";\nALTER TABLE "${table}" ADD CONSTRAINT "${cname}" CHECK (${sql});`);
  };
  for (const type of ALL_TYPES) {
    const table = TABLES[type]!.table;
    checks.push(`\n-- ${type} → ${table}`);
    for (const f of stored(type)) {
      const col = `"${columnName(f.key, f.type)}"`;
      if (f.type === 'select') add(table, `${columnName(f.key, f.type)}_list`, `${col} IN (${f.options!.map(q).join(', ')})`);
      if (f.type === 'url') add(table, `${columnName(f.key)}_url`, `${col} ~* '^https?://'`);
      if (f.type === 'money' || f.type === 'moneyOptional') add(table, `${columnName(f.key)}_range`, `${col} >= 0 AND ${col} <= 1000000000000000`);
      if (f.type === 'signed') add(table, `${columnName(f.key)}_range`, `${col} >= -1000000000000000 AND ${col} <= 1000000000000000`);
      if (f.type === 'quantity') {
        const positive = (POSITIVE_FIELDS[type] ?? []).includes(f.key);
        const range = RANGE_FIELDS[type]?.[f.key];
        add(
          table,
          `${columnName(f.key)}_range`,
          range ? `${col} >= ${range[0]} AND ${col} <= ${range[1]}` : `${col} ${positive ? '>' : '>='} 0 AND ${col} <= 1000000000000000`,
        );
      }
      if (f.type === 'moneyOptional' && RANGE_FIELDS[type]?.[f.key]) {
        const r = RANGE_FIELDS[type]![f.key]!;
        add(table, `${columnName(f.key)}_domain`, `${col} >= ${r[0]} AND ${col} <= ${r[1]}`);
      }
      if (f.type === 'date' && f.key === 'due' && stored(type).some((x) => x.key === 'start' && x.type === 'date') && type !== 'project' && type !== 'phases')
        add(table, 'start_due', `"start" IS NULL OR "due" IS NULL OR "start" <= "due"`);
    }
    for (const c of CROSS_CHECKS[type] ?? []) add(table, c.name, c.sql);
  }
  checks.push('\n-- Chỉ mục duy nhất: mã gói (bỏ dấu, bỏ qua gói đã xóa mềm) — PLAN §5.4d');
  checks.push(`DROP INDEX IF EXISTS "bid_packages_code_norm_active_key";\nCREATE UNIQUE INDEX "bid_packages_code_norm_active_key" ON "bid_packages" ("code_norm") WHERE "code_norm" IS NOT NULL AND "deleted_at" IS NULL;`);
  for (const [type, list] of Object.entries(UNIQUE_INDEXES))
    for (const u of list) checks.push(`-- ${type}.${u.name}: khai báo bằng @@unique trong schema.prisma`);
  write('apps/api/prisma/sql/checks.sql', checks.join('\n') + '\n');

  const trig: string[] = [
    SQL_HEADER,
    '-- Trigger "tham chiếu cùng gói" (PLAN §5.4f). Prisma không quản lý trigger nên không bị đề xuất xóa ở migration sau.',
    `CREATE OR REPLACE FUNCTION goithau_assert_same_project(target_table text, target_id uuid, owner_project uuid) RETURNS void AS $$
DECLARE pid uuid;
BEGIN
  IF target_id IS NULL THEN RETURN; END IF;
  EXECUTE format('SELECT project_id FROM %I WHERE id = $1', target_table) INTO pid USING target_id;
  IF pid IS DISTINCT FROM owner_project THEN
    RAISE EXCEPTION 'Tham chiếu % không thuộc cùng gói thầu', target_table USING ERRCODE = '23514';
  END IF;
END $$ LANGUAGE plpgsql;`,
  ];
  for (const type of ALL_TYPES) {
    const refs = stored(type).filter((f) => f.type === 'ref');
    if (!refs.length) continue;
    const table = TABLES[type]!.table;
    const fn = `goithau_refs_${table}`;
    const body = refs
      .map((f) => `  PERFORM goithau_assert_same_project('${TABLES[target(f)]!.table}', NEW."${columnName(f.key, f.type)}", NEW."project_id");`)
      .join('\n');
    trig.push(`\n-- ${type}\nCREATE OR REPLACE FUNCTION ${fn}() RETURNS trigger AS $$\nBEGIN\n${body}\n  RETURN NEW;\nEND $$ LANGUAGE plpgsql;`);
    trig.push(`DROP TRIGGER IF EXISTS trg_${table}_refs ON "${table}";\nCREATE TRIGGER trg_${table}_refs BEFORE INSERT OR UPDATE ON "${table}" FOR EACH ROW EXECUTE FUNCTION ${fn}();`);
  }
  write('apps/api/prisma/sql/triggers.sql', trig.join('\n') + '\n');
}

function genTs() {
  // mappers: metadata cột cho bộ ánh xạ CSDL ↔ dạng v8 (apps/api/src/common/row-mapper.ts)
  const meta: Record<string, { model: string; delegate: string; table: string; module: string; columns: { key: string; kind: ColKind }[]; legacyNumeric: string[]; extra: string[] }> = {};
  for (const type of ALL_TYPES) {
    const t = TABLES[type]!;
    const legacyNumeric = fieldsOf(type)
      .filter((f) => isLegacy(type, f.key) && ['money', 'signed', 'quantity', 'percent'].includes(f.type))
      .map((f) => f.key);
    const extra = [...(GENERATED_TITLE_TYPES.includes(type) ? ['title'] : []), ...(type === 'project' || type === 'gates' ? ['stage'] : [])];
    meta[type] = {
      model: t.model,
      delegate: t.model[0]!.toLowerCase() + t.model.slice(1),
      table: t.table,
      module: t.module,
      columns: stored(type).map((f) => ({ key: f.key, kind: colKind(f) })),
      legacyNumeric,
      extra,
    };
  }
  write(
    'packages/shared/src/registry/generated/mappers.ts',
    HEADER +
      `export type ColKind = 'text' | 'date' | 'money' | 'moneyOptional' | 'signed' | 'quantity' | 'ref';\n` +
      `export interface TableMeta { model: string; delegate: string; table: string; module: string; columns: { key: string; kind: ColKind }[]; legacyNumeric: string[]; extra: string[] }\n` +
      `/** Metadata cột theo loại v8 (chỉ trường được lưu; trường cũ số → 0 khi đọc như parseBackup của v8). */\n` +
      `export const TABLE_META: Record<string, TableMeta> = ${JSON.stringify(meta, null, 2)};\n`,
  );

  // options: FIXED_OPTIONS
  const options: Record<string, string[]> = {};
  for (const type of ALL_TYPES) for (const f of fieldsOf(type)) if (f.type === 'select') options[`${type}.${f.key}`] = f.options!;
  write(
    'packages/shared/src/registry/generated/options.ts',
    HEADER + `/** Danh sách tuỳ chọn cố định của mọi trường chọn (Phụ lục F) — khóa "<loại>.<trường>". */\nexport const FIXED_OPTIONS: Record<string, string[]> = ${JSON.stringify(options, null, 2)};\n`,
  );

  // types
  const tsType = (f: FieldDef) =>
    ['money', 'moneyOptional', 'signed', 'quantity', 'percent'].includes(f.type)
      ? f.type === 'moneyOptional'
        ? 'number | null'
        : 'number'
      : f.type === 'select'
        ? f.options!.map((o) => JSON.stringify(o)).join(' | ')
        : 'string';
  const pascal = (s: string) => s[0]!.toUpperCase() + s.slice(1);
  const typeLines = ALL_TYPES.map((type) => {
    const fields = fieldsOf(type)
      .map((f) => `  /** ${f.label}${isLegacy(type, f.key) ? ' (dữ liệu cũ, không lưu cột)' : ''} */\n  ${f.key}${f.required ? '' : '?'}: ${tsType(f)};`)
      .join('\n');
    const extra =
      (type === 'project' || type === 'gates' ? '  stage: number;\n' : '') + (GENERATED_TITLE_TYPES.includes(type) ? '  title?: string;\n' : '');
    return `export interface ${pascal(type)}Row {\n  id: string;\n  type: '${type}';\n${type === 'project' ? '' : '  project: string;\n'}${extra}${fields}\n  version?: number;\n  updatedAt?: string;\n  updatedBy?: string;\n}`;
  });
  write(
    'packages/shared/src/registry/generated/types.ts',
    HEADER + typeLines.join('\n\n') + `\n\nexport type RecordType = ${ALL_TYPES.map((t) => `'${t}'`).join(' | ')};\n`,
  );

  // zod: kiểm tra HÌNH DẠNG của `fields` gửi lên (PLAN §7.4 bước 2) — thông điệp nghiệp vụ do validatedFields sinh
  const zodLines = ALL_TYPES.map((type) => {
    const keys = fieldsOf(type).map((f) => `    ${JSON.stringify(f.key)}: v.optional(),`);
    return `  ${type}: z.object({\n${keys.join('\n')}\n  }).strict(),`;
  });
  write(
    'packages/shared/src/registry/generated/zod.ts',
    HEADER +
      `import { z } from 'zod';\n\nconst v = z.union([z.string().max(8000), z.number(), z.null()]);\n` +
      `/** Hình dạng \`fields\` hợp lệ theo loại: chỉ khóa có trong registry, giá trị chuỗi ≤ 8.000 ký tự / số / null. */\n` +
      `export const FIELD_SHAPES = {\n${zodLines.join('\n')}\n} as const;\n`,
  );
}

genPrisma();
// Định dạng bằng prisma format để kết quả sinh lại ổn định (CI: codegen && git diff --exit-code)
execFileSync(process.execPath, [path.join(root, 'apps/api/node_modules/prisma/build/index.js'), 'format', '--schema', out('apps/api/prisma/schema.prisma')], {
  env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL || 'postgresql://codegen:codegen@localhost:5432/codegen' },
  stdio: 'ignore',
});
genSql();
genTs();
console.log('codegen: đã sinh schema.prisma (khối domain), sql/checks.sql, sql/triggers.sql, registry/generated/*.ts');
