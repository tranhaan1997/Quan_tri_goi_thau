/** Chuẩn hóa để so sánh: sắp khóa đối tượng, bỏ undefined. */
export function canon(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canon);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as object).sort()) {
      const v = (value as Record<string, unknown>)[key];
      if (v !== undefined) out[key] = canon(v);
    }
    return out;
  }
  return value;
}
export const canonJson = (v: unknown) => JSON.stringify(canon(v));
