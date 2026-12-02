/** Unit test web (PLAN §10.1): nhập số kiểu Việt Nam, xuất Excel chặn công thức + đọc lại, gộp recordPatch, đọc CSV/XLSX nhập. */
import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { amountHint, liveNumberInput, parseNumberInput, formatNumberInput } from './lib/num';
import { buildWorkbook, cellOf, numFmtOf, safeCell } from './lib/export-xlsx';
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
  it('gợi ý đọc nhanh số tiền dưới ô nhập (T20): tỷ / triệu, chỉ ô tiền', () => {
    expect(amountHint(18_850_000_000, 'money')).toBe('≈ 18,85 tỷ');
    expect(amountHint(1_000_000_000, 'moneyOptional')).toBe('≈ 1 tỷ');
    expect(amountHint(850_000_000, 'money')).toBe('≈ 850 triệu');
    expect(amountHint(1_250_000, 'money')).toBe('≈ 1,25 triệu');
    expect(amountHint(999_999, 'money')).toBe('');
    expect(amountHint('', 'money')).toBe('');
    expect(amountHint('abc', 'money')).toBe('');
    expect(amountHint(-350_000_000, 'signed')).toBe('');
    expect(amountHint(5_000_000_000, 'quantity')).toBe('');
  });
  it('đọc chuỗi dán: hai loại dấu, nhóm nghìn kiểu Anh; không làm tròn khi hiển thị', () => {
    expect(parseNumberInput('1,234.5', 'quantity')).toBe(1234.5);
    expect(parseNumberInput('1,234,567', 'quantity')).toBe(1234567);
    expect(parseNumberInput('1.234.567,89', 'quantity')).toBe(1234567.89);
    expect(parseNumberInput('1,000', 'money')).toBe(1000);
    expect(parseNumberInput('1,000', 'quantity')).toBe(1);
    expect(parseNumberInput('1.000', 'quantity')).toBe(1000);
    expect(parseNumberInput('12,', 'quantity')).toBe(12);
    expect(parseNumberInput(',5', 'quantity')).toBe(0.5);
    expect(parseNumberInput('1.2.3', 'money')).toBe('1.2.3');
    expect(parseNumberInput('12.34,5', 'quantity')).toBe('12.34,5');
    expect(formatNumberInput(12.5, 'money')).toBe('12,5');
    expect(formatNumberInput(0.20833333333333334, 'quantity')).toBe('0,20833333333333334');
    expect(formatNumberInput(-350000000, 'signed')).toBe('-350.000.000');
  });
});

/**
 * Mô phỏng gõ phím vào ô số (T21). `|` là con trỏ. Phím: một ký tự; "⌫" Backspace; "⌦" Delete; "·" phím "." của bàn phím số;
 * chuỗi nhiều ký tự = dán.
 */
function typing(type: string, keys: string | string[], start = '|') {
  let text = start.replace('|', '');
  let caret = start.indexOf('|');
  let value: unknown = '';
  for (const k of typeof keys === 'string' ? [...keys] : keys) {
    let raw = text;
    let at = caret;
    const opts = { forward: k === '⌦', dotIsDecimal: k === '·', inserted: k === '⌫' || k === '⌦' ? undefined : k === '·' ? '.' : k };
    if (k === '⌫') {
      if (at > 0) raw = text.slice(0, --at) + text.slice(at + 1);
    } else if (k === '⌦') raw = text.slice(0, at) + text.slice(at + 1);
    else {
      const ins = k === '·' ? '.' : k;
      raw = text.slice(0, at) + ins + text.slice(at);
      at += ins.length;
    }
    const r = liveNumberInput(text, raw, at, type, opts);
    text = r.text;
    caret = r.caret;
    value = r.value;
  }
  return [text.slice(0, caret) + '|' + text.slice(caret), value];
}

describe('định dạng ô số khi đang gõ (T21)', () => {
  it('tiền: tự chèn dấu chấm hàng nghìn; gõ tay dấu chấm/phẩy không đổi số', () => {
    expect(typing('money', '12229999999')).toEqual(['12.229.999.999|', 12229999999]);
    expect(typing('money', '1.000.000')).toEqual(['1.000.000|', 1000000]);
    expect(typing('moneyOptional', '1,000,000')).toEqual(['1.000.000|', 1000000]);
    expect(typing('money', 'a1b2-')).toEqual(['12|', 12]);
    expect(typing('money', '-5')).toEqual(['5|', 5]);
    expect(typing('signed', '-350000000')).toEqual(['-350.000.000|', -350000000]);
    expect(typing('signed', '-')).toEqual(['-|', '-']);
    expect(typing('money', '1', '1.111|')).toEqual(['11.111|', 11111]);
  });
  it('khối lượng / %: dấu phẩy thập phân; phím "." hàng chính là phân cách nghìn, "." bàn phím số là thập phân', () => {
    expect(typing('quantity', '1234,5')).toEqual(['1.234,5|', 1234.5]);
    expect(typing('quantity', '1.000,5')).toEqual(['1.000,5|', 1000.5]);
    expect(typing('quantity', ['1', '2', '·', '5'])).toEqual(['12,5|', 12.5]);
    expect(typing('quantity', ',5')).toEqual(['0,5|', 0.5]);
    expect(typing('quantity', '12,5,3')).toEqual(['12,53|', 12.53]);
    expect(typing('percent', '12,75')).toEqual(['12,75|', 12.75]);
    expect(typing('quantity', '12,')).toEqual(['12,|', 12]);
    expect(typing('quantity', ',', '12|,5')).toEqual(['12,|5', 12.5]);
    expect(typing('money', ['·'], '12|')).toEqual(['12|', 12]);
  });
  it('sửa giữa chuỗi: con trỏ giữ sau chữ số vừa gõ; xóa đúng dấu chấm hàng nghìn xóa luôn chữ số liền kề', () => {
    expect(typing('money', '9', '12|.345')).toEqual(['129|.345', 129345]);
    expect(typing('money', '1', '|234')).toEqual(['1|.234', 1234]);
    expect(typing('money', ['⌫'], '1.|234')).toEqual(['|234', 234]);
    expect(typing('money', ['⌦'], '1|.234')).toEqual(['1|34', 134]);
    expect(typing('money', ['⌫', '2'], '1|.000.000')).toEqual(['2|.000.000', 2000000]);
    expect(typing('money', ['⌫'], '5|')).toEqual(['|', '']);
    expect(typing('money', '007')).toEqual(['007|', 7]);
    expect(formatNumberInput(7, 'money')).toBe('7');
  });
  it('dán / điền sẵn: đọc cả đoạn', () => {
    expect(typing('quantity', ['1.234,5'])).toEqual(['1.234,5|', 1234.5]);
    expect(typing('quantity', ['1,234.5'])).toEqual(['1.234,5|', 1234.5]);
    expect(typing('quantity', ['12.5'])).toEqual(['12,5|', 12.5]);
    expect(typing('money', ['1.000.000 đ'])).toEqual(['1.000.000|', 1000000]);
    expect(typing('money', ['850.000.000'])).toEqual(['850.000.000|', 850000000]);
    expect(typing('money', ['18850000000'])).toEqual(['18.850.000.000|', 18850000000]);
    // ô tiền dán số lẻ: giữ nguyên để kiểm tra hợp lệ báo lỗi, không tự đổi thành 125
    expect(typing('money', ['12,5'])).toEqual(['12,5|', 12.5]);
    expect(typing('money', ['000'], '1|')).toEqual(['1.000|', 1000]);
    // dán/điền đè lên cả ô (chọn hết rồi dán): ký tự đầu trùng nhau vẫn đọc đúng cả đoạn
    expect(liveNumberInput('12,5', '1,234.50', 8, 'quantity', { inserted: '1,234.50' })).toEqual({ text: '1.234,50', caret: 8, value: 1234.5 });
    expect(liveNumberInput('1.000', '1.500.000', 9, 'money', { inserted: '1.500.000' })).toEqual({ text: '1.500.000', caret: 9, value: 1500000 });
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
    const wb = await buildWorkbook(
      'Pháp lý & hồ sơ',
      [
        { header: 'Nội dung', key: 'title' },
        { header: 'Hạn', key: 'due', type: 'date' },
        { header: 'Giá trị', key: 'amount', type: 'money' },
        { header: 'Khối lượng', key: 'qty', type: 'quantity' },
        { header: 'Trạng thái', key: 'status' },
      ],
      [
        { title: '=HYPERLINK("x")', due: '2026-12-01', amount: 1000, qty: 3, status: 'Hoàn tất' },
        { title: 'Hồ sơ B', due: '2026-11-01', amount: -2500, qty: 12.5, status: 'Đang xử lý' },
      ],
      { info: 'Phạm vi: Tất cả gói thầu · Tìm: =cmd', author: 'Nguyễn Văn A', at: new Date('2026-12-02T07:35:00Z'), tones: [{ status: 'green' }, { status: 'amber', due: 'late' }] },
    );
    const buf = await wb.xlsx.writeBuffer();
    const back = new ExcelJS.Workbook();
    await back.xlsx.load(buf);
    const ws = back.worksheets[0]!;
    // khối tiêu đề (T22)
    expect(ws.getCell('A1').value).toBe('Pháp lý & hồ sơ');
    expect(ws.getCell('A2').value).toBe('Phạm vi: Tất cả gói thầu · Tìm: =cmd');
    expect(ws.getCell('A3').value).toBe('Ngày lập 02/12/2026 14:35 · Người lập Nguyễn Văn A · 2 dòng');
    // tiêu đề cột ở dòng 5: nền màu, cố định, có bộ lọc
    expect(ws.getCell('A5').value).toBe('Nội dung');
    expect(ws.getCell('A5').fill).toMatchObject({ type: 'pattern', fgColor: { argb: 'FF205BEA' } });
    expect(ws.views[0]).toMatchObject({ state: 'frozen', ySplit: 5 });
    expect(ws.autoFilter).toBeTruthy();
    // dữ liệu từ dòng 6: chặn công thức, ngày là ngày, số là số với định dạng không để lại dấu thập phân thừa
    expect(ws.getCell('A6').value).toBe('\'=HYPERLINK("x")');
    expect(ws.getCell('B6').value).toBeInstanceOf(Date);
    expect(ws.getCell('B6').numFmt).toBe('dd/mm/yyyy');
    expect(ws.getCell('C6').value).toBe(1000);
    expect(ws.getCell('C6').numFmt).toBe('#,##0;[Red]-#,##0');
    expect(ws.getCell('D6').numFmt).toBe('#,##0;[Red]-#,##0');
    expect(ws.getCell('D7').numFmt).toBe('#,##0.###;[Red]-#,##0.###');
    // màu như trên màn hình
    expect(ws.getCell('E6').font?.color?.argb).toBe('FF389E0D');
    expect(ws.getCell('E6').fill).toMatchObject({ fgColor: { argb: 'FFF6FFED' } });
    expect(ws.getCell('E7').font?.color?.argb).toBe('FFD46B08');
    expect(ws.getCell('B7').font?.color?.argb).toBe('FFCF1322');
    expect(ws.getColumn(1).width).toBeGreaterThanOrEqual('=HYPERLINK("x")'.length);
    const rows = await xlsxRows(buf as ArrayBuffer);
    expect(rows[4]).toEqual(['Nội dung', 'Hạn', 'Giá trị', 'Khối lượng', 'Trạng thái']);
    expect(numFmtOf(3, 'quantity')).toBe('#,##0;[Red]-#,##0');
    expect(numFmtOf(3.0001, 'quantity')).toBe('#,##0;[Red]-#,##0');
    expect(numFmtOf(0.25, 'quantity')).toBe('#,##0.###;[Red]-#,##0.###');
    expect(numFmtOf(0.25, 'money')).toBe('#,##0;[Red]-#,##0');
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
