/** Định dạng số tiếng Việt như v8. */
const vndFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 3 });
const tvndFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

/** vi-VN, tối đa 3 số lẻ. */
export const vnd = (n: number) => vndFormat.format(n);
/** Tỷ đồng, 2 số lẻ, hậu tố " tỷ". */
export const tvnd = (n: number) => tvndFormat.format(n / 1e9) + ' tỷ';
