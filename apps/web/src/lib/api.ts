/** Client API: cookie phiên + header chống CSRF; lỗi nghiệp vụ trả message tiếng Việt từ máy chủ (PLAN Phụ lục C). */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
  }
}

let onUnauthorized: ((message: string) => void) | null = null;
let onPermVersion: ((v: number) => void) | null = null;
export function setUnauthorizedHandler(fn: ((message: string) => void) | null) {
  onUnauthorized = fn;
}
/** Mọi phản hồi có x-perm-version → store so sánh để tải lại quyền (PLAN §6.8). */
export function setPermVersionHandler(fn: ((v: number) => void) | null) {
  onPermVersion = fn;
}
const AUTH_EXEMPT = /^\/auth\/(login|logout)\b/;

export async function api<T = any>(method: string, path: string, body?: unknown, opts: { blob?: boolean } = {}): Promise<T> {
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  const res = await fetch('/api' + path, {
    method,
    credentials: 'same-origin',
    headers: { 'x-goithau-csrf': '1', ...(body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}) },
    body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
  });
  const pv = res.headers.get('x-perm-version');
  if (pv) onPermVersion?.(Number(pv));
  const isJson = (res.headers.get('content-type') ?? '').includes('application/json');
  if (res.ok && (opts.blob || !isJson)) return (await res.blob()) as unknown as T;
  const json = isJson ? await res.json().catch(() => null) : null;
  if (res.ok && json && json.success !== false) return json as T;
  const message = json?.message ?? (isJson ? 'Yêu cầu không thành công.' : 'Hệ thống gặp lỗi. Vui lòng thử lại sau.');
  if (res.status === 401 && !AUTH_EXEMPT.test(path)) onUnauthorized?.(message);
  throw new ApiError(message, res.status, json?.code);
}
export const get = <T = any>(p: string) => api<T>('GET', p);
export const post = <T = any>(p: string, b?: unknown) => api<T>('POST', p, b ?? {});
export const put = <T = any>(p: string, b?: unknown) => api<T>('PUT', p, b ?? {});
export const patch = <T = any>(p: string, b?: unknown) => api<T>('PATCH', p, b ?? {});
export const del = <T = any>(p: string, b?: unknown) => api<T>('DELETE', p, b ?? {});
export const getBlob = (p: string) => api<Blob>('GET', p, undefined, { blob: true });
export const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now());

/** Tải một Blob về máy với tên tệp. */
export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
