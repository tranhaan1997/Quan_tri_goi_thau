/** Port nguyên văn `validatedFields` (v8 app.js) — thứ tự trường và thông điệp giữ nguyên. PLAN §1.4.7(1). */
import type { FieldDef, Row } from './registry';
import { fail } from './text';
import { dateValid } from './datetime';

export const monetary = new Set(['money', 'moneyOptional', 'signed']);
export const numeric = new Set([...monetary, 'quantity', 'percent']);

export const validLink = (str: unknown) => {
  try {
    return ['http:', 'https:'].includes(new URL(String(str)).protocol);
  } catch {
    return false;
  }
};

export function validatedFields(data: Record<string, any>, fields: FieldDef[]): Row {
  const result: Record<string, any> = {};
  for (const field of fields) {
    const { key, label, type, options, required } = field;
    const value = data[key];
    if (value === '' || value === null || value === undefined) {
      if (required) fail('Vui lòng nhập ' + label.toLocaleLowerCase('vi') + '.');
      if (numeric.has(type) && type !== 'moneyOptional') result[key] = 0;
      if (type === 'moneyOptional') result[key] = null;
      continue;
    }
    if (numeric.has(type)) {
      const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
      if (
        !Number.isFinite(n) ||
        Math.abs(n) > 1e15 ||
        (type !== 'signed' && n < 0) ||
        (type === 'percent' && n > 100) ||
        (monetary.has(type) && !Number.isInteger(n))
      )
        fail(label + ' có giá trị không hợp lệ.');
      result[key] = n;
      continue;
    }
    if (
      typeof value !== 'string' ||
      (required && !value.trim()) ||
      value.length > (type === 'textarea' ? 8000 : 1000) ||
      (type === 'date' && !dateValid(value)) ||
      (type === 'url' && !validLink(value)) ||
      (type === 'select' && !options!.includes(value))
    )
      fail(label + ' có giá trị không hợp lệ.');
    result[key] = value.trim();
  }
  if (result.start && result.due && result.start > result.due) fail('Hạn hoàn thành phải từ ngày bắt đầu trở đi.');
  if (result.done && result.start && result.done < result.start) fail('Ngày hoàn thành thực tế phải từ ngày bắt đầu trở đi.');
  return result as Row;
}
