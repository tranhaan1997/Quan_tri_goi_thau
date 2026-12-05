/**
 * So khớp giao diện với v8 (PLAN §10.5): với cùng tập dữ liệu (docs/fixtures/dao-tao-v8.json) và cùng ngày, gọi hàm render
 * của v8 (`registerTable`, `projectFacts`, `docsModule`, `tasksModule`, `financePage`) lấy chuỗi HTML → trích văn bản theo ô;
 * render component React tương ứng (jsdom) → so văn bản (chuẩn hóa khoảng trắng). Khác biệt đã duyệt: cột thao tác cuối
 * (v8 chỉ có biểu tượng; bản mới thêm số tệp), nút "Xuất Excel" (nâng cấp đợt 1). Bảng là Table của antd (quyết định T14):
 * chỉ lấy dòng dữ liệu `tr.ant-table-row` (bỏ dòng đo kích thước ẩn của antd).
 */
// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Dataset, registers, registerTypes, type Row } from '@goithau/shared';
import { createOracle, type Oracle } from '../../../packages/shared/src/golden/oracle';
import { RegisterTable } from './components/RegisterTable';
import { useStore } from './store';

const TODAY = '2026-12-01';
const fixture = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../docs/fixtures/dao-tao-v8.json'), 'utf8')) as { items: Row[] };
let o: Oracle;
let ds: Dataset;

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
function cellsOf(html: string): string[][] {
  const doc = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html');
  return [...doc.querySelectorAll('tbody tr')].map((tr) => [...tr.querySelectorAll(':scope > td')].map((td) => norm(td.textContent ?? '')));
}
function headsOf(root: ParentNode): string[] {
  return [...root.querySelectorAll('thead th')].map((th) => norm(th.textContent ?? ''));
}

beforeAll(() => {
  o = createOracle(TODAY);
  o.setData(fixture.items);
  o.v8.run("view = {...view, page: 'project'}");
  ds = new Dataset(o.items(), TODAY);
  useStore.setState({
    status: 'ready',
    boot: { success: true, user: { id: 'u', email: 'a@b', fullName: 'A', authSource: 'password', employeeCode: null, isSystemAdmin: true, canCreateProject: true, mustChangePassword: false }, serverToday: TODAY, permVersion: 1, permissions: {}, users: [], appVersion: 'test' },
    projects: ds.projects(),
  });
});
afterEach(() => cleanup());

describe('RegisterTable ↔ v8 registerTable (mọi sổ × mọi gói của bộ dữ liệu đào tạo)', () => {
  it('văn bản tiêu đề cột và từng ô trùng khớp', () => {
    let compared = 0;
    for (const p of ds.projects())
      for (const type of registerTypes) {
        const rows = ds.projectRows(p.id, type);
        if (!rows.length) continue;
        const v8 = o.expr<string>('registerTable(__args[0], projectRows(__args[1], __args[0]))', type, p.id);
        expect(v8.ok, JSON.stringify(v8)).toBe(true);
        const expected = cellsOf((v8 as { value: string }).value).map((r) => r.slice(0, -1));
        const { container } = render(
          <MemoryRouter>
            <RegisterTable ds={ds} type={type} rows={rows} />
          </MemoryRouter>,
        );
        const actual = [...container.querySelectorAll('tbody tr.ant-table-row')].map((tr) => [...tr.querySelectorAll(':scope > td')].map((td) => norm(td.textContent ?? '')).slice(0, -1));
        expect(actual, `${registers[type]!.label} · ${p.code}`).toEqual(expected);
        const v8Heads = headsOf(new DOMParser().parseFromString((v8 as { value: string }).value, 'text/html'));
        expect(headsOf(container), `tiêu đề ${type}`).toEqual(v8Heads);
        compared += rows.length;
        cleanup();
      }
    expect(compared).toBeGreaterThan(300);
  });
});
