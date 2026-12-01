/** Unit test web (PLAN §10.1): nhập số kiểu Việt Nam, xuất Excel chặn công thức + đọc lại, gộp recordPatch, đọc CSV/XLSX nhập. */
import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { parseNumberInput, formatNumberInput } from './lib/num';
import { buildWorkbook, cellOf, safeCell } from './lib/export-xlsx';
import { xlsxRows } from './lib/import-xlsx';
import { useStore } from './store';

describe('nhập số (PLAN §8.7)', () => {
  it('tiền: "1.000.000" và "1000000" → 1000000; khối lượng: "12,5" → 12.5', () => {
    expect(parseNumberInput('1.000.000', 'money')).toBe(1000000);
    expect(parseNumberInput('1000000', 'money')).toBe(1000000);
    expect(parseNumberInput('-350.000.000', 'signed')).toBe(-350000000);
    expect(parseNumberInput('12,5', 'quantity')).toBe(12.5);
    expect(parseNumberInput('1.234,5', 'quantity')).toBe(1234.5);
    expect(parseNumberInput('0.3', 'quantity')).toBe(0.3);
    expect(parseNumberInput('', 'money')).toBe('');
    expect(parseNumberInput('abc', 'money')).toBe('abc');
    expect(formatNumberInput(1000000, 'money')).toBe('1.000.000');
    expect(formatNumberInput(12.5, 'quantity')).toBe('12,5');
  });
});

describe('xuất Excel (PLAN §7.10)', () => {
  it('chặn công thức; số là số, ngày là ngày; đọc lại được', async () => {
    expect(safeCell('=1+1')).toBe("'=1+1");
    expect(safeCell('+84')).toBe("'+84");
    expect(safeCell('@SUM')).toBe("'@SUM");
    expect(safeCell('-x')).toBe("'-x");
    expect(safeCell('Bình thường')).toBe('Bình thường');
    expect(cellOf('2026-12-01', 'date')).toEqual(new Date('2026-12-01T00:00:00Z'));
    expect(cellOf(12.5, 'quantity')).toBe(12.5);
    const wb = await buildWorkbook('Pháp lý & hồ sơ', [{ header: 'Nội dung', key: 'title' }, { header: 'Hạn', key: 'due', type: 'date' }, { header: 'Giá trị', key: 'amount', type: 'money' }], [
      { title: '=HYPERLINK("x")', due: '2026-12-01', amount: 1000 },
    ]);
    const buf = await wb.xlsx.writeBuffer();
    const back = new ExcelJS.Workbook();
    await back.xlsx.load(buf);
    const ws = back.worksheets[0]!;
    expect(ws.getCell('A2').value).toBe('\'=HYPERLINK("x")');
    expect(ws.getCell('B2').value).toBeInstanceOf(Date);
    expect(ws.getCell('C2').value).toBe(1000);
    const rows = await xlsxRows(buf as ArrayBuffer);
    expect(rows[0]).toEqual(['Nội dung', 'Hạn', 'Giá trị']);
  });
});

describe('store: gộp recordPatch', () => {
  it('upsert chuyển bản ghi xuống cuối như v8; removeIds; digest; dataVersion', () => {
    useStore.setState({
      projects: [{ id: 'p', type: 'project', title: 'P', stage: 0 }],
      bundles: { p: { projectId: 'p', dataVersion: 1, rows: [{ id: 'a', type: 'docs', project: 'p', title: 'A' }, { id: 'b', type: 'docs', project: 'p', title: 'B' }], lookups: [] } },
      dataVersions: { p: 1 },
      digests: {},
    });
    useStore.getState().applyPatch({
      rows: { docs: { upsert: [{ id: 'a', type: 'docs', project: 'p', title: 'A2' }], removeIds: [] } },
      dataVersions: { p: 2 },
      digests: { p: { projectId: 'p', today: '2026-12-01', dataVersion: 2, progress: null, execution: null, legal: null, financial: null, alerts: [], gates: null } },
    });
    let b = useStore.getState().bundles.p!;
    expect(b.rows.map((r) => r.title)).toEqual(['B', 'A2']);
    expect(b.dataVersion).toBe(2);
    expect(useStore.getState().digests.p!.dataVersion).toBe(2);
    useStore.getState().applyPatch({ rows: { docs: { upsert: [], removeIds: ['b'] } } });
    b = useStore.getState().bundles.p!;
    expect(b.rows.map((r) => r.id)).toEqual(['a']);
    useStore.getState().applyPatch({ projects: { upsert: [], removeIds: ['p'] } });
    expect(useStore.getState().projects).toEqual([]);
    expect(useStore.getState().bundles.p).toBeUndefined();
  });
});
