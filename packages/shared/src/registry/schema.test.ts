/** Snapshot schema (PLAN §10.1): chạy lại tools/schema-extract trên v8 phải ra đúng schema-v8.json đã đóng băng. */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-ignore — module JS thuần
import { extractSchema, serialize, SCHEMA_PATH } from '../../../../tools/schema-extract/extract.mjs';
import { ALL_TYPES, fieldsOf, TABLES, LOOKUP_FIELDS, REGISTER_MODULE, MODULE_KEYS } from './index';

describe('registry', () => {
  it('schema-v8.json khớp kết quả trích từ v8', () => {
    expect(fs.readFileSync(SCHEMA_PATH, 'utf8')).toBe(serialize(extractSchema()));
  });
  it('31 loại bản ghi, 346 trường, 62 trường chọn, 37 tham chiếu (PLAN §1)', () => {
    const all = ALL_TYPES.flatMap(fieldsOf);
    expect(ALL_TYPES.length).toBe(31);
    expect(all.length).toBe(346);
    expect(all.filter((f) => f.type === 'select').length).toBe(62);
    expect(all.filter((f) => f.type === 'ref').length).toBe(37);
  });
  it('mọi loại có bảng + phân hệ hợp lệ; LOOKUP_FIELDS chỉ chứa khóa có thật', () => {
    for (const t of ALL_TYPES) {
      expect(TABLES[t], t).toBeTruthy();
      expect(MODULE_KEYS).toContain(REGISTER_MODULE[t]);
    }
    for (const [t, keys] of Object.entries(LOOKUP_FIELDS)) for (const k of keys) expect(fieldsOf(t).some((f) => f.key === k), `${t}.${k}`).toBe(true);
  });
});
