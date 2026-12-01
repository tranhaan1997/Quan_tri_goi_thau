/** Port nguyên văn pháp lý đấu thầu v8 (workflow.js): điều chỉnh số ngày, cột ngày, dự báo phê duyệt, tình trạng pháp lý. PLAN §1.4.6. */
import type { Dataset } from './dataset';
import { bidTimeline, C, type Row } from './registry';
import { fail } from './text';
import { shiftDay } from './datetime';

export { bidTimeline };
export const bidSteps = C.bidSteps;

export function stepOverrides(raw: string = ''): Map<number, number> {
  const overrides = new Map<number, number>();
  for (const line of String(raw ?? '')
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean)) {
    const match = /^(\d+)\s*=\s*(\d+)$/.exec(line);
    if (!match || !bidSteps.includes(match[1]!) || Number(match[2]) > 3650 || overrides.has(Number(match[1])))
      fail('Các dòng điều chỉnh phải có dạng số bước=số ngày. Mỗi bước chỉ nhập một lần.');
    overrides.set(Number(match![1]), Number(match![2]));
  }
  return overrides;
}

export function bidDayColumn(doc: Row): number | null {
  const form =
    doc.bidMethod === 'Chỉ định'
      ? doc.directMode === 'Rút gọn'
        ? 4
        : 3
      : ({ 'Chào hàng cạnh tranh': 2, 'Đấu thầu hạn chế': 1, 'Đấu thầu rộng rãi': 0 } as Record<string, number>)[doc.bidMethod];
  return form === undefined ? null : 2 * form + (doc.bidScenario === 'Nhanh' ? 0 : 1);
}

export interface Approval {
  date: string;
  actual: boolean;
  remaining?: number;
}

/** Dự báo / thực tế phê duyệt kết quả lựa chọn nhà thầu. `today` = ngày máy chủ. */
export function approval(doc: Row, today: string): Approval | null {
  if (doc.approvalDate) return { date: doc.approvalDate, actual: true };
  const step = Number(doc.bidStep),
    col = bidDayColumn(doc);
  const base = doc.bidDate || today;
  if (step === 18 && doc.bidDateBasis !== 'Bắt đầu bước') return { date: base, actual: !!doc.bidDate };
  if (!step || step > 18 || col === null) return null;
  const overrides = stepOverrides(doc.bidOverrides);
  const first = step + (doc.bidDateBasis === 'Bắt đầu bước' ? 0 : 1);
  const remaining = bidTimeline
    .filter((x) => x.n >= first && x.n <= 18)
    .reduce((s, x) => s + (overrides.get(x.n) ?? x.days[col]!), 0);
  return { date: shiftDay(base, remaining), remaining, actual: false };
}

export function bidRecord(ds: Dataset, p: Row): Row | undefined {
  return ds
    .projectRows(p.id, 'docs')
    .filter((r) => r.kind === 'Hồ sơ thầu' && r.bidStep)
    .sort((a, b) => String(b.bidDate || '').localeCompare(a.bidDate || '') || Number(b.bidStep) - Number(a.bidStep))[0];
}

export function legalStatus(ds: Dataset, p: Row): [string, string] {
  const bid = bidRecord(ds, p);
  const signed =
    p.signedDate ||
    ds.projectRows(p.id, 'docs').some((r) => r.status === 'Đã ký' && ['Hồ sơ thầu', 'Hợp đồng / Phụ lục'].includes(r.kind)) ||
    (Number(bid?.bidStep) === 20 && bid!.bidDateBasis !== 'Bắt đầu bước');
  if (signed) return ['Đã ký Hợp đồng', 'green'];
  return bid && Number(bid.bidStep) >= 7 ? ['Đang đấu thầu', 'amber'] : ['Chưa đấu thầu', 'gray'];
}

export function stepLabel(value: string): string {
  const step = bidTimeline.find((row) => String(row.n) === value);
  return step ? step.n + '. ' + step.label : value;
}

/** Dòng dự báo hiển thị trực tiếp trong biểu mẫu hồ sơ thầu (`bindBidEditor`). */
export function forecastLine(values: Row, today: string): string {
  try {
    const forecast = approval({ ...values, bidDate: values.bidDate || today }, today);
    if (!forecast) return 'Bổ sung bước, hình thức và ngày phê duyệt thực tế nếu đã qua bước phê duyệt.';
    const d = forecast.date.split('-').reverse().join('/');
    return (
      'Phê duyệt kết quả lựa chọn nhà thầu · ' +
      d +
      (forecast.actual ? ' · Thực tế' : ' · Dự báo' + (forecast.remaining != null ? ' · ' + forecast.remaining + ' ngày lịch' : ''))
    );
  } catch (e) {
    return (e as Error).message;
  }
}
