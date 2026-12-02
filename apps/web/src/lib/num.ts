/**
 * Nhập số kiểu Việt Nam (PLAN §8.7, T21): dấu chấm phân cách hàng nghìn, dấu phẩy thập phân ("1.234.567,5"); ô tiền là số
 * nguyên. Ô nhập định dạng ngay khi gõ (`liveNumberInput`). Giá trị gửi API là số JS hoặc chuỗi (rỗng / chưa thành số như
 * "-") — validatedFields của shared quyết định hợp lệ.
 */
import { monetary, tvnd } from '@goithau/shared';

const isDigit = (c: string | undefined) => c !== undefined && c >= '0' && c <= '9';

/**
 * Vị trí dấu thập phân trong chuỗi chỉ gồm chữ số, "." và "," (−1: không có; `null`: các dấu không đọc được thành số).
 * Có cả hai loại dấu → dấu đứng sau cùng là thập phân ("1.234,5", "1,234.5"). Một loại, nhiều dấu → phân cách nghìn, phải
 * đúng nhóm 3 chữ số ("1.000.000", "1,000,000"). Đúng một dấu: "1.000" là một nghìn (cách viết Việt Nam); "1,000" là một nghìn
 * ở ô tiền (số nguyên) nhưng là 1 ở ô khối lượng/%; còn lại là thập phân ("12,5", "12.5").
 */
function decimalAt(body: string, integer: boolean): number | null {
  const dot = body.lastIndexOf('.');
  const comma = body.lastIndexOf(',');
  if (dot >= 0 && comma >= 0) {
    const at = Math.max(dot, comma);
    return (at === dot ? /^\d{1,3}(,\d{3})*$/ : /^\d{1,3}(\.\d{3})*$/).test(body.slice(0, at)) ? at : null;
  }
  const sep = dot >= 0 ? '.' : comma >= 0 ? ',' : '';
  if (!sep) return -1;
  const parts = body.split(sep);
  const grouped = /^\d{1,3}$/.test(parts[0]) && parts.slice(1).every((p) => /^\d{3}$/.test(p));
  if (parts.length > 2) return grouped ? -1 : null;
  return grouped && (sep === '.' || integer) ? -1 : body.indexOf(sep);
}

/** Tách dấu, phần nguyên và phần lẻ (`null`: không có dấu thập phân) của chuỗi số đã bỏ khoảng trắng. */
function numberParts(s: string, type: string): { sign: string; int: string; frac: string | null } | null {
  const m = /^(-?)([\d.,]+)$/.exec(s);
  const at = m ? decimalAt(m[2], monetary.has(type)) : null;
  if (!m || at === null) return null;
  return { sign: m[1], int: (at < 0 ? m[2] : m[2].slice(0, at)).replace(/[.,]/g, ''), frac: at < 0 ? null : m[2].slice(at + 1) };
}

/** Đọc chuỗi số người dùng gõ/dán: "1.000.000", "1000000", "1.234,5", "12,5", "12.5", "1,234.5"; không đọc được → trả lại chuỗi. */
export function parseNumberInput(raw: string, type: string): string | number {
  const s = String(raw ?? '').trim().replace(/\s+/g, '');
  if (!s) return '';
  const p = numberParts(s, type);
  if (!p || (!p.int && !p.frac)) return s;
  return Number(p.sign + (p.int || '0') + '.' + (p.frac || '0'));
}

/** Hiển thị số trong ô nhập (vi-VN). Không làm tròn: ô tiền lỡ có số lẻ vẫn hiện đúng để kiểm tra hợp lệ báo lỗi. */
export function formatNumberInput(v: unknown, _type?: string): string {
  if (v === '' || v === null || v === undefined) return '';
  if (typeof v !== 'number') return String(v);
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 20, useGrouping: true }).format(v);
}

/** Kết quả định dạng ô số sau một lần gõ (T21). */
export interface LiveNumber {
  /** Chuỗi hiển thị: dấu chấm phân cách hàng nghìn, dấu phẩy thập phân. */
  text: string;
  /** Vị trí con trỏ trong `text`. */
  caret: number;
  /** Giá trị gửi API: số JS; '' khi trống; chuỗi khi chưa thành số ("-"). */
  value: number | string;
}

/**
 * Định dạng ô số ngay khi gõ (T21): tự chèn dấu chấm hàng nghìn, dấu phẩy là dấu thập phân, giữ con trỏ đúng sau chữ số vừa gõ.
 * - Ô tiền (`money`, `moneyOptional`, `signed`) là số nguyên: gõ "." hoặc "," bị bỏ qua (dấu chấm tự chèn), nên gõ tay
 *   "1.000.000" vẫn đúng. Chỉ `signed` nhận dấu "-" ở đầu.
 * - Ô khối lượng/%: "," là dấu thập phân (chỉ một dấu; dấu thứ hai bị bỏ qua). Phím "." trên hàng chữ số chính là phân cách
 *   hàng nghìn nên bị bỏ qua như chuẩn Việt Nam; phím "." của bàn phím số (Numpad) và bàn phím ảo điện thoại nhập dấu thập phân
 *   (`dotIsDecimal`) — như Excel khi máy đặt vùng Việt Nam.
 * - Dán / điền sẵn nhiều ký tự: đọc cả đoạn theo cùng quy tắc `parseNumberInput` ("1.234,5", "1,234.5", "1.000.000 đ", "12.5").
 * - Backspace/Delete đúng dấu chấm hàng nghìn xóa luôn chữ số liền kề (nếu không dấu chấm hiện lại, con trỏ như bị kẹt).
 * - Không bỏ số 0 ở đầu khi đang gõ (sửa "1.000.000" thành "2.000.000" bằng cách xóa số 1 rồi gõ 2 vẫn đúng); khi rời ô,
 *   `formatNumberInput` chuẩn hoá lại.
 * @param prev chuỗi ô đang hiển thị trước lần gõ (do hàm này hoặc `formatNumberInput` sinh)
 * @param raw giá trị ô ngay sau lần gõ; `caret` là vị trí con trỏ lúc đó
 * @param opts.inserted đúng đoạn vừa chèn (`InputEvent.data` hoặc nội dung dán) nếu biết — cần khi dán/điền đè lên phần đang
 *   chọn: so sánh chuỗi cũ–mới có thể cắt nhầm đoạn dán khi ký tự đầu trùng nhau ("12,5" → dán "1,234.50").
 * @param opts.forward phím Delete (xóa về phía sau con trỏ)
 * @param opts.dotIsDecimal phím "." vừa bấm là dấu thập phân (bàn phím số, bàn phím ảo)
 */
export function liveNumberInput(
  prev: string,
  raw: string,
  caret: number,
  type: string,
  opts: { inserted?: string; forward?: boolean; dotIsDecimal?: boolean } = {},
): LiveNumber {
  const integer = monetary.has(type);
  // 1. Đoạn vừa đổi so với chuỗi đang hiển thị: [from, to) trong raw; `removed` là phần bị xóa của prev.
  const max = Math.min(prev.length, raw.length);
  let from = 0;
  while (from < max && prev[from] === raw[from]) from++;
  let tail = 0;
  while (tail < max - from && prev[prev.length - 1 - tail] === raw[raw.length - 1 - tail]) tail++;
  let to = raw.length - tail;
  const removed = prev.slice(from, prev.length - tail);
  // đoạn chèn đã biết, hoặc gõ một ký tự: vị trí chính xác là ngay trước con trỏ (chuỗi lặp như "1.111" làm so sánh lệch chỗ)
  const ins = opts.inserted;
  if (ins && caret >= ins.length && raw.slice(caret - ins.length, caret) === ins) [from, to] = [caret - ins.length, caret];
  else if (to - from === 1 && !removed && caret > 0 && raw[caret - 1] === raw[from]) [from, to] = [caret - 1, caret];
  if (from === to && removed === '.') {
    const i = opts.forward ? from : from - 1;
    if (isDigit(raw[i])) {
      raw = raw.slice(0, i) + raw.slice(i + 1);
      caret = from = to = i;
    }
  }

  // 2. Ký tự có nghĩa kèm vị trí gốc `src` trong raw (để đặt lại con trỏ). Dấu thập phân chỉ giữ một:
  //    đoạn dán (2) > dấu đang có (1) > dấu vừa gõ (0).
  type Tok = { c: string; src: number; rank?: number };
  const toks: Tok[] = [];
  const add = (c: string, src: number, rank = 1) => {
    if (isDigit(c)) toks.push({ c, src });
    else if (c === '-') {
      if (type === 'signed' && !toks.length) toks.push({ c, src });
    } else if (c === ',') toks.push({ c, src, rank });
  };
  let typedMark = -1;
  for (let i = 0; i < raw.length; i++) {
    if (i === from && to > from) {
      const piece = raw.slice(from, to);
      if (piece.length > 1) {
        // giữ nguyên từng chữ số (không qua Number): dán "000" vào giữa vẫn là ba chữ số 0
        const p = numberParts(piece.replace(/[^\d.,-]/g, ''), type);
        const canon = p ? p.sign + p.int + (p.frac === null ? '' : ',' + p.frac) : piece.replace(/[.,]/g, '');
        for (const c of canon) add(c, to - 1, 2);
      } else if (piece === ',' || (piece === '.' && opts.dotIsDecimal)) {
        if (!integer) {
          add(',', i, 0);
          typedMark = i;
        }
      } else add(piece, i);
      i = to - 1;
      continue;
    }
    if (raw[i] !== '.') add(raw[i], i); // phần đã hiển thị: "." chỉ là phân cách hàng nghìn
  }
  let mark: Tok | null = null;
  for (const t of toks) if (t.c === ',' && (!mark || t.rank! > mark.rank!)) mark = t;
  const kept = toks.filter((t) => t.c !== ',' || t === mark);
  // gõ "," ngay trước dấu phẩy đang có → con trỏ nhảy qua dấu phẩy đó
  if (typedMark >= 0 && mark && mark.src === typedMark + 1) caret = mark.src + 1;

  // 3. Dựng chuỗi hiển thị: dấu "-", phần nguyên chia nhóm 3 bằng ".", rồi "," và phần lẻ.
  const sign = kept[0]?.c === '-' ? kept.shift()! : null;
  const at = kept.findIndex((t) => t.c === ',');
  const int = at < 0 ? kept : kept.slice(0, at);
  const out: Tok[] = sign ? [sign] : [];
  if (at >= 0 && !int.length) out.push({ c: '0', src: -1 }); // gõ "," trước → "0,"
  int.forEach((t, k) => {
    if (k && (int.length - k) % 3 === 0) out.push({ c: '.', src: -1 });
    out.push(t);
  });
  if (at >= 0) out.push(...kept.slice(at));
  const text = out.map((t) => t.c).join('');
  let pos = 0;
  out.forEach((t, j) => {
    if (t.src >= 0 && t.src < caret) pos = j + 1;
  });
  const n = Number(text.replace(/\./g, '').replace(',', '.'));
  return { text, caret: pos, value: !text ? '' : /\d/.test(text) && Number.isFinite(n) ? n : text };
}

const millions = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
/**
 * Gợi ý đọc nhanh số tiền dưới ô nhập (T20): "≈ 18,85 tỷ" (cùng định dạng `tvnd` của cột bảng) hoặc "≈ 850 triệu" — giúp
 * phát hiện gõ thiếu/thừa chữ số 0. Chỉ cho ô tiền (`money`, `moneyOptional`), không cho độ dời nhãn sơ đồ (`signed`).
 */
export function amountHint(v: unknown, type: string): string {
  if ((type !== 'money' && type !== 'moneyOptional') || typeof v !== 'number' || !Number.isFinite(v)) return '';
  const a = Math.abs(v);
  if (a >= 1e9) return '≈ ' + tvnd(v);
  if (a >= 1e6) return '≈ ' + millions.format(v / 1e6) + ' triệu';
  return '';
}
